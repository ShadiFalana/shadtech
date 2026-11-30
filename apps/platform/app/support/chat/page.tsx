import { listSupportChatSessions } from "@/actions/live-chat";
import { LiveChatSupport } from "@/components/support/live-chat-support";
import { PageHeader } from "@/components/workspace/page-header";
import { requirePermission } from "@/lib/session";

export default async function SupportChatPage() {
  await requirePermission("support.access", "staff");

  const result = await listSupportChatSessions();
  const sessions = result.ok ? result.sessions : [];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="portal.liveChat" descriptionKey="portal.liveChatHelp" />
      <LiveChatSupport sessions={sessions} />
    </div>
  );
}
