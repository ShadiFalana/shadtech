import { LiveChat } from "@/components/portal/live-chat";
import { PageHeader } from "@/components/workspace/page-header";
import { prisma } from "@/lib/db";
import { requireCustomerProfile } from "@/lib/session";

export default async function ChatPage() {
  const { profile } = await requireCustomerProfile();

  let session = await prisma.chatSession.findFirst({
    where: { customerId: profile.id, status: "OPEN" },
    orderBy: { createdAt: "desc" },
  });
  if (!session) {
    session = await prisma.chatSession.create({ data: { customerId: profile.id, status: "OPEN" } });
  }

  const messages = await prisma.chatMessage.findMany({
    where: { sessionId: session.id },
    orderBy: { createdAt: "asc" },
    include: { sender: { select: { name: true, role: true } } },
  });

  return (
    <div className="space-y-6">
      <PageHeader titleKey="portal.liveChat" descriptionKey="portal.liveChatHelp" />
      <LiveChat sessionId={session.id} initialMessages={messages} />
    </div>
  );
}
