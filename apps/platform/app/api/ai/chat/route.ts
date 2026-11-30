import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  getUserConversation,
  listUserConversations,
} from "@/lib/ai-history";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { resolveClientIp } from "@/lib/client-ip";
import { translateKey } from "@/lib/dictionaries";
import { getServerDictionary } from "@/lib/server-i18n";
import { getOrCreateRequestId, REQUEST_ID_HEADER } from "@/lib/request-id";

const RATE_LIMIT = 20;
const GUEST_RATE_LIMIT = 8;
const WINDOW_MS = 60_000;
const UPSTREAM_TIMEOUT_MS = 15_000;
/** 12 messages x 4000 UTF-8 characters plus metadata, with headroom. */
const MAX_BODY_BYTES = 256 * 1024;
/** Cached answers are reused for 30 days, then regenerated once. */
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const CACHE_MIN_LENGTH = 8;
const DEFAULT_MODEL = "openai/gpt-4o-mini";
const SAVED_MODEL_PATTERN = /^[A-Za-z0-9._:/-]{1,120}$/;

const SYSTEM_PROMPT =
  "You are ShadTech Assistant, a technical support guide for ShadTech IT services. " +
  "Help with basic computer, software, and network questions, explain ShadTech services, and suggest creating a support ticket for complex or unresolved issues. " +
  "Reply in the user's language (Arabic or English). Keep answers short and practical (under 180 words) unless the user asks for more detail. " +
  "Write plain text only: no Markdown, no asterisks for emphasis, and no headings. " +
  "Never claim you repaired a device, accessed a computer, or ran commands on a customer's machine. " +
  "Do not request passwords, payment card numbers, or remote-access credentials.";

const GUEST_PROMPT_ADDENDUM =
  "The visitor is not signed in: you cannot see any account, ticket, invoice, or internal record. " +
  "Never imply that you did. Invite them to sign in or open a support ticket when the request needs account-specific data.";

async function localMessage(errorKey: string, fallback: string): Promise<string> {
  try {
    return translateKey(await getServerDictionary(), errorKey) ?? fallback;
  } catch {
    return fallback;
  }
}

function requestIdHeaders(requestId: string): Record<string, string> {
  return { [REQUEST_ID_HEADER]: requestId };
}

async function jsonError(
  status: number,
  errorKey: string,
  requestId: string,
  fallback: string,
) {
  return NextResponse.json(
    { errorKey, error: await localMessage(errorKey, fallback) },
    { status, headers: requestIdHeaders(requestId) },
  );
}

/** Structured server logging: never include upstream bodies, raw errors, or secrets. */
function logServerError(
  level: "error" | "warn",
  event: string,
  requestId: string,
  error: unknown,
  details: Record<string, unknown> = {},
): void {
  const payload = {
    event,
    requestId,
    errorType: error instanceof Error ? error.name : typeof error,
    ...details,
  };
  if (level === "warn") console.warn(JSON.stringify(payload));
  else console.error(JSON.stringify(payload));
}

/**
 * Server environment still wins. The saved settings preference is a fallback for
 * deployments that do not set OPENROUTER_MODEL; it is never used to bypass the API key.
 */
async function resolveModel() {
  const fromEnv = process.env.OPENROUTER_MODEL?.trim();
  if (fromEnv) return fromEnv;
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "openrouter_model" },
      select: { value: true },
    });
    const saved = setting?.value.trim();
    if (saved && SAVED_MODEL_PATTERN.test(saved)) return saved;
  } catch {
    // A missing settings row (or an unavailable DB) falls back to the default model.
  }
  return DEFAULT_MODEL;
}

async function publicAssistantEnabled(requestId: string) {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: "public_ai_enabled" },
      select: { value: true },
    });
    return (setting?.value ?? "true").trim().toLowerCase() !== "false";
  } catch (error) {
    // A missing row is a valid default; an unavailable DB must fail closed.
    logServerError("error", "ai.public_toggle_lookup_failed", requestId, error);
    return false;
  }
}

function hashValue(value: string) {
  const salt = process.env.BETTER_AUTH_SECRET ?? "shadtech-ai";
  return createHash("sha256").update(`${salt}:${value}`).digest("hex");
}

function guestIdentity(req: Request) {
  // Resolve a trustworthy client IP; fall back to a shared unknown bucket
  // when no trusted IP can be established (never trust client headers).
  const ip = resolveClientIp(req.headers) ?? "unknown";
  return hashValue(`guest:${ip}`);
}

/** Fixed-window counter shared across server instances. */
async function takeGuestSlot(identity: string) {
  const now = Date.now();
  const bucket = Math.floor(now / WINDOW_MS);
  const id = `${identity}:${bucket}`;
  const row = await prisma.aIRateLimit.upsert({
    where: { id },
    update: { count: { increment: 1 } },
    create: { id, count: 1, expiresAt: new Date((bucket + 2) * WINDOW_MS) },
    select: { count: true },
  });
  if (Math.random() < 0.02) {
    void prisma.aIRateLimit
      .deleteMany({ where: { expiresAt: { lt: new Date(now) } } })
      .catch(() => undefined);
  }
  return row.count <= GUEST_RATE_LIMIT;
}

/** The chat widget renders plain text, so emphasis markers are removed server-side. */
function toPlainText(reply: string) {
  return reply
    .replace(/\*\*/g, "")
    .replace(/__/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Loose normalisation so equivalent phrasings share one saved answer. */
function normaliseQuestion(question: string) {
  return question
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/\u0640/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Questions that carry personal or volatile identifiers are never persisted. */
function carriesSensitiveData(question: string) {
  return (
    /[\w.+-]+@[\w-]+\.[\w.]+/.test(question) ||
    /https?:\/\//i.test(question) ||
    /\d{7,}/.test(question)
  );
}

function buildCacheKey(question: string) {
  if (carriesSensitiveData(question)) return null;
  const normalised = normaliseQuestion(question);
  if (normalised.length < CACHE_MIN_LENGTH) return null;
  return hashValue(`cache:${normalised}`);
}

async function readCachedAnswer(questionKey: string) {
  try {
    const cached = await prisma.aICachedAnswer.findUnique({ where: { questionKey } });
    if (!cached) return null;
    if (Date.now() - cached.createdAt.getTime() > CACHE_TTL_MS) return null;
    await prisma.aICachedAnswer.update({
      where: { id: cached.id },
      data: { hitCount: { increment: 1 } },
    });
    return cached.answer;
  } catch {
    return null;
  }
}

async function saveCachedAnswer(
  questionKey: string,
  question: string,
  answer: string,
  model: string,
  requestId: string,
) {
  try {
    await prisma.aICachedAnswer.upsert({
      where: { questionKey },
      update: { question, answer, model, createdAt: new Date() },
      create: { questionKey, question, answer, model },
    });
  } catch (error) {
    // A cache write must never fail the user's request, but it must be visible.
    logServerError("error", "ai.cache.write_failed", requestId, error);
  }
}

/** Stores the exchange for signed-in users; guests are never given a conversation row. */
async function saveExchange(userId: string, conversationId: string | undefined, question: string, reply: string) {
  let convId = conversationId;
  if (!convId) {
    const conv = await prisma.aIConversation.create({
      data: { userId, title: question.slice(0, 60) || "New chat" },
    });
    convId = conv.id;
  }
  await prisma.aIMessage.create({
    data: { conversationId: convId, role: "user", content: question },
  });
  await prisma.aIMessage.create({
    data: { conversationId: convId, role: "assistant", content: reply },
  });
  return convId;
}

/** Read-only history for the signed-in user. Guests never have stored conversations. */
export async function GET(req: Request) {
  const requestId = getOrCreateRequestId(req.headers);
  const session = await getSession();
  if (!session) {
    return jsonError(401, "errors.unauthorized", requestId, "Please sign in to continue.");
  }

  const requestedId = new URL(req.url).searchParams.get("conversationId");
  if (requestedId) {
    const conversation = await getUserConversation(
      session.user.id,
      requestedId,
    );
    if (!conversation) {
      return jsonError(404, "errors.notFound", requestId, "The requested record was not found.");
    }
    return NextResponse.json(
      {
        conversationId: conversation.id,
        messages: conversation.messages,
      },
      { headers: requestIdHeaders(requestId) },
    );
  }

  return NextResponse.json(
    {
      conversations: await listUserConversations(session.user.id),
    },
    { headers: requestIdHeaders(requestId) },
  );
}

export async function POST(req: Request) {
  const requestId = getOrCreateRequestId(req.headers);

  const contentLength = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonError(413, "forms.validationError", requestId, "Invalid request");
  }

  const rawBody = await req.text();
  if (Buffer.byteLength(rawBody, "utf8") > MAX_BODY_BYTES) {
    return jsonError(413, "forms.validationError", requestId, "Invalid request");
  }

  let parsedBody: unknown = null;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    parsedBody = null;
  }
  if (!parsedBody || typeof parsedBody !== "object") {
    return jsonError(400, "forms.validationError", requestId, "Invalid request");
  }
  const body = parsedBody as { messages?: unknown; conversationId?: unknown };

  const session = await getSession();
  const isGuest = !session;

  if (isGuest && !(await publicAssistantEnabled(requestId))) {
    return jsonError(403, "chat.publicDisabled", requestId, "The public assistant is disabled.");
  }

  if (isGuest) {
    // Anonymous traffic is limited by a salted IP hash, never by a stored address.
    const allowed = await takeGuestSlot(guestIdentity(req));
    if (!allowed) {
      return jsonError(429, "forms.rateLimitError", requestId, "Too many requests.");
    }
  } else {
    // DB-backed sliding window: shared across server instances, keyed by the signed-in user.
    const since = new Date(Date.now() - WINDOW_MS);
    const recentCount = await prisma.aIMessage.count({
      where: {
        role: "user",
        createdAt: { gte: since },
        conversation: { userId: session.user.id },
      },
    });
    if (recentCount >= RATE_LIMIT) {
      return jsonError(429, "forms.rateLimitError", requestId, "Too many requests.");
    }
  }

  const maxMessages = isGuest ? 6 : 12;
  const rawMessages = Array.isArray(body.messages) ? body.messages.slice(-maxMessages) : [];
  const messages = rawMessages
    .filter(
      (m: { role?: string; content?: string }) =>
        (m?.role === "user" || m?.role === "assistant") &&
        typeof m.content === "string" &&
        m.content.trim().length > 0 &&
        m.content.length <= 4000,
    )
    .map((m: { role: string; content: string }) => ({ role: m.role, content: m.content.trim() }));
  const lastUser = messages[messages.length - 1];
  if (!lastUser || lastUser.role !== "user") {
    return jsonError(400, "forms.validationError", requestId, "A message is required.");
  }

  const conversationId = typeof body.conversationId === "string" ? body.conversationId : undefined;

  // Verify conversation ownership before any billable call is made.
  if (!isGuest && conversationId) {
    const owned = await prisma.aIConversation.findFirst({
      where: { id: conversationId, userId: session.user.id },
      select: { id: true },
    });
    if (!owned) {
      return jsonError(404, "errors.notFound", requestId, "The requested record was not found.");
    }
  }

  // Only self-contained first questions are reusable; follow-ups depend on context.
  const cacheKey = messages.length === 1 ? buildCacheKey(lastUser.content) : null;
  if (cacheKey) {
    const cached = await readCachedAnswer(cacheKey);
    if (cached) {
      const savedConversationId = isGuest
        ? undefined
        : await saveExchange(session.user.id, conversationId, lastUser.content, cached);
      return NextResponse.json(
        { reply: cached, cached: true, conversationId: savedConversationId },
        { headers: requestIdHeaders(requestId) },
      );
    }
  }

  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    return jsonError(
      503,
      "errors.aiNotConfigured",
      requestId,
      "AI is not configured.",
    );
  }
  const model = await resolveModel();

  const systemPrompt = isGuest ? `${SYSTEM_PROMPT} ${GUEST_PROMPT_ADDENDUM}` : SYSTEM_PROMPT;
  const orMessages = [{ role: "system", content: systemPrompt }, ...messages];

  let reply: string;
  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
        "X-Title": "ShadTech",
      },
      body: JSON.stringify({ model, messages: orMessages, max_tokens: 800 }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    if (!res.ok) {
      logServerError("error", "ai.upstream_http_error", requestId, new Error("Upstream HTTP error"), {
        status: res.status,
        model,
      });
      return jsonError(
        502,
        "errors.aiUnavailable",
        requestId,
        "The AI service is temporarily unavailable.",
      );
    }

    const data = await res.json();
    const rawReply = data?.choices?.[0]?.message?.content ?? "";
    reply = rawReply.trim()
      ? toPlainText(String(rawReply))
      : await localMessage("chat.replyError", "Could not get a reply.");
  } catch (error) {
    logServerError("error", "ai.upstream_failed", requestId, error, { model });
    return jsonError(
      502,
      "errors.aiUnavailable",
      requestId,
      "The AI service is temporarily unavailable.",
    );
  }

  try {
    if (cacheKey) {
      await saveCachedAnswer(cacheKey, lastUser.content, reply, model, requestId);
    }

    const savedConversationId = isGuest
      ? undefined
      : await saveExchange(session.user.id, conversationId, lastUser.content, reply);

    return NextResponse.json(
      { reply, cached: false, conversationId: savedConversationId },
      { headers: requestIdHeaders(requestId) },
    );
  } catch (error) {
    logServerError("error", "ai.exchange_save_failed", requestId, error);
    return jsonError(500, "errors.generic", requestId, "Something went wrong. Please try again.");
  }
}
