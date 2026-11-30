/**
 * SEC-10 concurrent-session / lifecycle regression test.
 *
 * Run with: npm run test:concurrency
 *
 * Creates twelve synthetic users with two independent sessions each, exercises
 * session resolution, cross-account IDOR rejection, revocation, suspension,
 * sign-in rotation, serializable concurrent writes, and staged DB concurrency
 * (10/25/50/100). Every synthetic row is removed in `finally`; no demo or real
 * account is modified. Results are local-development observations only and are
 * NOT a production capacity claim.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { effectivePermissions, hasPermission } from "../../lib/permissions";
import { canReadTicket, ownsCustomerRecord } from "../../lib/tenant-access";
import { loadDatabaseEnv } from "./load-env";

loadDatabaseEnv();

const prisma = new PrismaClient();
const BASE = process.env.TEST_BASE_URL ?? "http://localhost:3000";
const COOKIE_NAME = "shadtech.session_token";
const PREFIX = `csess_${randomUUID().slice(0, 8)}`;
const PASSWORD = "SessionTest123!";

const userIds: string[] = [];
const conversationIds: string[] = [];
let counterKey: string | null = null;
const sessions: Array<{ userId: string; token: string; id: string; cookieValue: string }> = [];

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

async function checkAsync(name: string, fn: () => Promise<void>) {
  await fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

type TestSession = { userId: string; token: string; id: string; cookieValue: string };

function cookieFor(session: TestSession) {
  return session.cookieValue;
}

async function resolveSession(session: TestSession) {
  const response = await fetch(`${BASE}/api/auth/get-session`, {
    headers: { cookie: cookieFor(session) },
    redirect: "manual",
  });
  const text = await response.text();
  let body: {
    session?: { id?: string } | null;
    user?: { id?: string; role?: string } | null;
  };
  try {
    body = JSON.parse(text) as typeof body;
  } catch {
    throw new Error(`get-session returned ${response.status}: ${text.slice(0, 300)}`);
  }
  // Better Auth returns a literal `null` body when no valid session exists.
  const resolved = body && typeof body === "object" ? body : {};
  return { status: response.status, session: resolved.session ?? null, user: resolved.user ?? null };
}

/**
 * App-level authorization check. This route handler authorizes through
 * `lib/session.getSession()`, which re-reads the authoritative user row on
 * every request. Suspended accounts are rejected with 401 here even though
 * Better Auth's own `/get-session` endpoint only introspects provider state.
 */
async function appAuthStatus(session: TestSession) {
  const response = await fetch(`${BASE}/api/profile/avatar`, {
    headers: { cookie: cookieFor(session) },
    redirect: "manual",
  });
  await response.arrayBuffer();
  return response.status;
}

async function postAuth(path: string, session: TestSession, body?: Record<string, unknown>) {
  return fetch(`${BASE}/api/auth/${path}`, {
    method: "POST",
    headers: {
      cookie: cookieFor(session),
      origin: BASE,
      "content-type": "application/json",
    },
    body: JSON.stringify(body ?? {}),
    redirect: "manual",
  });
}

function isSerializationFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  if (code === "P2034" || code === "P2031") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /serialization|deadlock|could not serialize|write conflict/i.test(message);
}

async function seed() {
  const { hashPassword } = await import("better-auth/crypto");
  const { serializeSignedCookie } = await import("better-call");
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("BETTER_AUTH_SECRET is required to sign test cookies");
  const password = await hashPassword(PASSWORD);
  const roles = [
    "ADMIN",
    "ADMIN",
    "SUPPORT_AGENT",
    "SUPPORT_AGENT",
    "CONTENT_MANAGER",
    "CONTENT_MANAGER",
    "CUSTOMER",
    "CUSTOMER",
    "CUSTOMER",
    "CUSTOMER",
    "CUSTOMER",
    "CUSTOMER",
  ] as const;

  for (let index = 0; index < roles.length; index += 1) {
    const id = `${PREFIX}_${index}`;
    userIds.push(id);
    await prisma.user.create({
      data: {
        id,
        email: `${id}@example.test`,
        name: `Session Test ${index}`,
        role: roles[index],
        customerProfile: { create: {} },
        ...(index === 6
          ? {
              accounts: {
                create: {
                  id: randomUUID(),
                  accountId: id,
                  providerId: "credential",
                  password,
                },
              },
            }
          : {}),
      },
    });

    for (let device = 0; device < 2; device += 1) {
      const sessionId = randomUUID();
      const token = randomUUID();
      const signed = await serializeSignedCookie(COOKIE_NAME, token, secret);
      const cookieValue = signed.split(";")[0];
      sessions.push({ userId: id, token, id: sessionId, cookieValue });
      await prisma.session.create({
        data: {
          id: sessionId,
          userId: id,
          token,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000),
          ipAddress: "127.0.0.1",
          userAgent: `concurrency-test/${device}`,
        },
      });
    }
  }

  for (const index of [0, 1, 6]) {
    const conversation = await prisma.aIConversation.create({
      data: { userId: userIds[index], title: `test-${index}` },
    });
    conversationIds.push(conversation.id);
  }

  counterKey = `${PREFIX}_counter`;
  await prisma.systemSetting.create({ data: { key: counterKey, value: "0" } });
}

async function cleanup() {
  if (conversationIds.length) {
    await prisma.aIMessage.deleteMany({ where: { conversationId: { in: conversationIds } } });
    await prisma.aIConversation.deleteMany({ where: { id: { in: conversationIds } } });
  }
  if (counterKey) await prisma.systemSetting.deleteMany({ where: { key: counterKey } });
  if (userIds.length) {
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }
  await prisma.$disconnect();
}

async function main() {
  console.log("SEC-10 concurrent session / lifecycle regression test");
  await seed();

  check("twelve users have twenty-four distinct session tokens", () => {
    assert.equal(userIds.length, 12);
    assert.equal(sessions.length, 24);
    assert.equal(new Set(sessions.map((s) => s.token)).size, 24);
    assert.equal(new Set(sessions.map((s) => s.id)).size, 24);
  });

  await checkAsync("each cookie resolves only to its own account", async () => {
    await Promise.all(
      sessions.filter((_, index) => index % 2 === 0).map(async (session) => {
        const resolved = await resolveSession(session);
        assert.equal(resolved.status, 200);
        assert.equal(resolved.session?.id, session.id);
        assert.equal(resolved.user?.id, session.userId);
      }),
    );
  });

  await checkAsync("no cookie can assume another account's identity", async () => {
    const first = sessions[0];
    const foreign = sessions.find((s) => s.userId === userIds[1])!;
    const resolved = await resolveSession(foreign);
    assert.equal(resolved.user?.id, foreign.userId);
    assert.notEqual(resolved.user?.id, first.userId);
  });

  await checkAsync("a foreign conversation id is rejected before any model call", async () => {
    const attacker = sessions[12]; // user 6
    const victimConversation = conversationIds[1]; // user 1
    const response = await fetch(`${BASE}/api/ai/chat`, {
      method: "POST",
      headers: { cookie: attacker.cookieValue, origin: BASE, "content-type": "application/json" },
      body: JSON.stringify({
        conversationId: victimConversation,
        messages: [{ role: "user", content: "what is a service ticket" }],
      }),
    });
    assert.equal(response.status, 404, "cross-account conversation must not be readable");

    const ownResponse = await fetch(`${BASE}/api/ai/chat`, {
      method: "POST",
      headers: { cookie: attacker.cookieValue, origin: BASE, "content-type": "application/json" },
      body: JSON.stringify({
        conversationId: conversationIds[2],
        messages: [{ role: "user", content: "what is a service ticket" }],
      }),
    });
    assert.notEqual(ownResponse.status, 404, "the owner must pass the conversation check");
  });

  await checkAsync("sign-out revokes only the presented session", async () => {
    const [first, second] = sessions.filter((s) => s.userId === userIds[2]);
    const response = await postAuth("sign-out", first);
    assert.equal(response.status, 200);
    assert.equal((await resolveSession(first)).session, null);
    const survivor = await resolveSession(second);
    assert.equal(survivor.session?.id, second.id);
  });

  await checkAsync("revoke-other-sessions keeps the current device", async () => {
    const [first, second] = sessions.filter((s) => s.userId === userIds[3]);
    const response = await postAuth("revoke-other-sessions", first);
    assert.equal(response.status, 200);
    assert.equal((await resolveSession(first)).session?.id, first.id);
    assert.equal((await resolveSession(second)).session, null);
  });

  await checkAsync("revoke-sessions invalidates every device for that user", async () => {
    const [first, second] = sessions.filter((s) => s.userId === userIds[4]);
    const response = await postAuth("revoke-sessions", first);
    assert.equal(response.status, 200);
    assert.equal((await resolveSession(first)).session, null);
    assert.equal((await resolveSession(second)).session, null);
    const otherUser = await resolveSession(sessions[0]);
    assert.notEqual(otherUser.session, null, "another user must stay signed in");
  });

  await checkAsync("suspension blocks an existing token immediately", async () => {
    const suspended = sessions.find((s) => s.userId === userIds[5])!;
    assert.notEqual(await appAuthStatus(suspended), 401, "active account must pass app auth");

    await prisma.user.update({ where: { id: userIds[5] }, data: { status: "SUSPENDED" } });
    assert.equal(
      await appAuthStatus(suspended),
      401,
      "suspended account must be rejected by the app immediately",
    );

    await prisma.user.update({ where: { id: userIds[5] }, data: { status: "ACTIVE" } });
    assert.notEqual(await appAuthStatus(suspended), 401, "restored account must regain app access");
    assert.equal((await resolveSession(suspended)).session?.id, suspended.id);
  });

  await checkAsync("sign-in rotates the session token instead of reusing it", async () => {
    const email = `${userIds[6]}@example.test`;
    async function signIn() {
      const response = await fetch(`${BASE}/api/auth/sign-in/email`, {
        method: "POST",
        headers: { origin: BASE, "content-type": "application/json" },
        body: JSON.stringify({ email, password: PASSWORD }),
        redirect: "manual",
      });
      assert.equal(response.status, 200);
      const setCookie = response.headers.get("set-cookie") ?? "";
      const match = setCookie.match(/shadtech\.session_token=([^;]+)/);
      assert.ok(match, "sign-in must issue a session cookie");
      return `shadtech.session_token=${match![1]}`;
    }
    const cookieA = await signIn();
    const cookieB = await signIn();
    assert.notEqual(cookieA, cookieB, "each sign-in must create a distinct session cookie");
    const sessionA: TestSession = {
      userId: userIds[6],
      token: cookieA,
      id: cookieA,
      cookieValue: cookieA,
    };
    const sessionB: TestSession = {
      userId: userIds[6],
      token: cookieB,
      id: cookieB,
      cookieValue: cookieB,
    };
    assert.equal((await resolveSession(sessionA)).user?.id, userIds[6]);
    assert.equal((await resolveSession(sessionB)).user?.id, userIds[6]);
  });

  check("role baselines and per-user overrides stay inside their boundary", () => {
    assert.deepEqual(effectivePermissions({ role: "CUSTOMER" }), ["portal.access", "tickets.view"]);
    assert.equal(hasPermission({ role: "CUSTOMER" }, "portal.access"), true);
    assert.equal(hasPermission({ role: "CUSTOMER" }, "users.manage"), false);
    assert.equal(hasPermission({ role: "ADMIN" }, "users.manage"), true);
    assert.equal(hasPermission({ role: "ADMIN" }, "superAdmin.access"), false);

    // Per-user overrides may add or subtract ordinary permissions.
    assert.equal(hasPermission({ role: "CUSTOMER", grantedPermissions: ["reports.view"] }, "reports.view"), true);
    assert.equal(hasPermission({ role: "ADMIN", revokedPermissions: ["reports.view"] }, "reports.view"), false);

    // Role-bound platform permissions can never be escalated through overrides.
    const escalated = {
      role: "CUSTOMER",
      grantedPermissions: ["users.manage", "superAdmin.access", "tenants.manage"],
    };
    assert.equal(hasPermission(escalated, "users.manage"), false);
    assert.equal(hasPermission(escalated, "superAdmin.access"), false);
    assert.equal(hasPermission(escalated, "tenants.manage"), false);
  });

  check("tenant ownership predicates reject foreign profile ids", () => {
    assert.equal(ownsCustomerRecord("profile-a", "profile-a"), true);
    assert.equal(ownsCustomerRecord("profile-a", "profile-b"), false);
    assert.equal(
      canReadTicket({ role: "CUSTOMER", customerProfileId: "profile-a", ticket: { customerId: "profile-b" } }),
      false,
    );
    assert.equal(
      canReadTicket({ role: "SUPPORT_AGENT", customerProfileId: null, ticket: { customerId: "profile-b" } }),
      true,
    );
  });

  await checkAsync("serializable retries prevent lost concurrent updates", async () => {
    const key = counterKey!;
    async function increment() {
      for (let attempt = 0; attempt < 5; attempt += 1) {
        try {
          await prisma.$transaction(
            async (tx) => {
              const row = await tx.systemSetting.findUniqueOrThrow({ where: { key } });
              await tx.systemSetting.update({
                where: { key },
                data: { value: String(Number(row.value) + 1) },
              });
            },
            { isolationLevel: "Serializable", timeout: 15_000 },
          );
          return;
        } catch (error) {
          if (!isSerializationFailure(error)) throw error;
        }
      }
      throw new Error("serializable retry limit exceeded");
    }
    await Promise.all([increment(), increment()]);
    const row = await prisma.systemSetting.findUniqueOrThrow({ where: { key } });
    assert.equal(row.value, "2", "both increments must be reflected");
  });

  await checkAsync("staged local DB concurrency 10/25/50/100 completes without errors", async () => {
    for (const size of [10, 25, 50, 100]) {
      const started = Date.now();
      const results = await Promise.all(
        Array.from({ length: size }, (_, index) =>
          prisma.user.findUnique({
            where: { id: userIds[index % userIds.length] },
            select: { id: true },
          }),
        ),
      );
      const elapsed = Date.now() - started;
      assert.equal(results.length, size);
      assert.equal(results.every((row) => row !== null), true);
      console.log(`      ${size} parallel reads OK in ${elapsed}ms (local only)`);
    }
  });

  await checkAsync("ten parallel HTTP session resolutions stay correct", async () => {
    // Users 2, 3 and 4 had sessions revoked by the lifecycle checks above.
    const liveSessions = sessions.filter(
      (s) => s.userId !== userIds[2] && s.userId !== userIds[3] && s.userId !== userIds[4],
    );
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, index) => resolveSession(liveSessions[index])),
    );
    assert.equal(results.every((r) => r.status === 200), true);
    results.forEach((r, index) => assert.equal(r.user?.id, liveSessions[index].userId));
  });

  console.log(`\n${passed} test groups passed (local development only; no capacity claim)`);
}

main()
  .catch((error) => {
    console.error("\nFAIL", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await cleanup();
    } catch (error) {
      console.error("CLEANUP FAIL", error);
      process.exitCode = 1;
    }
  });
