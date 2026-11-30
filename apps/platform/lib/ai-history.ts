import "server-only";

import { prisma } from "@/lib/db";

export type AIConversationSummary = {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
};

export type AIHistoryMessage = {
  role: "user" | "assistant";
  content: string;
};

/** Every query is scoped by userId so one account can never read another's history. */
export async function listUserConversations(
  userId: string,
): Promise<AIConversationSummary[]> {
  const conversations = await prisma.aIConversation.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    take: 50,
    select: {
      id: true,
      title: true,
      updatedAt: true,
      _count: { select: { messages: true } },
    },
  });

  return conversations.map((conversation) => ({
    id: conversation.id,
    title: conversation.title ?? "",
    updatedAt: conversation.updatedAt.toISOString(),
    messageCount: conversation._count.messages,
  }));
}

/** Returns messages only when the conversation belongs to the given user. */
export async function getUserConversation(
  userId: string,
  conversationId: string,
): Promise<{ id: string; messages: AIHistoryMessage[] } | null> {
  const conversation = await prisma.aIConversation.findFirst({
    where: { id: conversationId, userId },
    select: {
      id: true,
      messages: {
        orderBy: { createdAt: "asc" },
        select: { role: true, content: true },
      },
    },
  });

  if (!conversation) return null;

  return {
    id: conversation.id,
    messages: conversation.messages
      .filter((message) => message.role === "user" || message.role === "assistant")
      .map((message) => ({
        role: message.role as AIHistoryMessage["role"],
        content: message.content,
      })),
  };
}
