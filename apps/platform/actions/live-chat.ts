"use server";

import { revalidatePath } from "next/cache";
import { normaliseRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";

const STAFF_ROLES = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"] as const;

type ChatMessageView = {
  id: string;
  body: string;
  createdAt: Date;
  senderId: string | null;
  sender: { name: string | null; role: string | null } | null;
};

function emptyMessages() {
  return { ok: false as const, messages: [] as ChatMessageView[] };
}

function isStaffRole(role: string): boolean {
  return (STAFF_ROLES as readonly string[]).includes(role);
}

async function getCustomerProfileId(userId: string) {
  const profile = await prisma.customerProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  return profile?.id ?? null;
}

export async function sendLiveChatMessage(sessionId: string, body: string) {
  const session = await getSession();
  if (!session) return { ok: false as const, errorKey: "errors.unauthorized" };

  const profileId = await getCustomerProfileId(session.user.id);
  if (!profileId) return { ok: false as const, errorKey: "errors.forbidden" };

  const chatSession = await prisma.chatSession.findFirst({
    where: { id: sessionId, customerId: profileId },
    select: { id: true },
  });
  if (!chatSession) return { ok: false as const, errorKey: "errors.forbidden" };

  const trimmed = body.trim();
  if (!trimmed || trimmed.length > 2000) {
    return { ok: false as const, errorKey: "forms.validationError" };
  }

  await prisma.chatMessage.create({
    data: { sessionId, senderId: session.user.id, body: trimmed },
  });
  revalidatePath("/dashboard/chat");
  revalidatePath("/support/chat");
  return { ok: true as const };
}

export async function listSupportChatSessions() {
  const session = await getSession();
  if (!session) return { ok: false as const, sessions: [] as unknown[] };
  const role = normaliseRole((session.user as { role?: string }).role);
  if (!isStaffRole(role)) {
    return { ok: false as const, sessions: [] as unknown[] };
  }

  const sessions = await prisma.chatSession.findMany({
    where: { status: "OPEN" },
    orderBy: { updatedAt: "desc" },
    include: {
      customer: { select: { id: true, user: { select: { name: true, email: true } } } },
      agent: { select: { id: true, name: true, email: true } },
      messages: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { sender: { select: { name: true, role: true } } },
      },
    },
  });
  return { ok: true as const, sessions };
}

export async function replyToSupportChat(sessionId: string, body: string) {
  const session = await getSession();
  if (!session) return { ok: false as const, errorKey: "errors.unauthorized" };
  const role = normaliseRole((session.user as { role?: string }).role);
  if (!isStaffRole(role)) {
    return { ok: false as const, errorKey: "errors.forbidden" };
  }

  const chatSession = await prisma.chatSession.findUnique({ where: { id: sessionId } });
  if (!chatSession) return { ok: false as const, errorKey: "errors.notFound" };

  const trimmed = body.trim();
  if (!trimmed || trimmed.length > 2000) {
    return { ok: false as const, errorKey: "forms.validationError" };
  }

  await prisma.chatMessage.create({
    data: { sessionId, senderId: session.user.id, body: trimmed },
  });
  await prisma.chatSession.update({
    where: { id: sessionId },
    data: { agentId: session.user.id, updatedAt: new Date() },
  });
  revalidatePath("/support/chat");
  revalidatePath("/dashboard/chat");
  return { ok: true as const };
}

/**
 * Staff members can read any conversation they support; customers can only
 * read their own. The previous implementation checked only for a customer
 * profile, which silently returned an empty conversation to agents.
 */
export async function fetchLiveChatMessages(sessionId: string) {
  const session = await getSession();
  if (!session) return emptyMessages();

  const role = normaliseRole((session.user as { role?: string }).role);
  if (isStaffRole(role)) {
    const exists = await prisma.chatSession.findUnique({
      where: { id: sessionId },
      select: { id: true },
    });
    if (!exists) return emptyMessages();
  } else {
    const profileId = await getCustomerProfileId(session.user.id);
    if (!profileId) return emptyMessages();

    const ownSession = await prisma.chatSession.findFirst({
      where: { id: sessionId, customerId: profileId },
      select: { id: true },
    });
    if (!ownSession) return emptyMessages();
  }

  const messages = await prisma.chatMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: "asc" },
    include: { sender: { select: { name: true, role: true } } },
  });
  return { ok: true as const, messages };
}
