import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireControlCenterAccess } from "@/lib/super-admin";

export default async function SuperAdminUsagePage() {
  await requireControlCenterAccess();

  const now = new Date();
  const since = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29));
  const recent = { createdAt: { gte: since } };

  const [
    tickets,
    recentTickets,
    demoTickets,
    assets,
    recentAssets,
    articles,
    recentArticles,
    invoices,
    recentInvoices,
    notifications,
    recentNotifications,
    aiConversations,
    recentAiConversations,
    attachments,
    recentAttachments,
    users,
    recentUsers,
    auditEvents,
    recentAuditEvents,
    t,
  ] = await Promise.all([
    prisma.supportTicket.count(),
    prisma.supportTicket.count({ where: recent }),
    prisma.supportTicket.count({ where: { id: { startsWith: "demo_" } } }),
    prisma.asset.count(),
    prisma.asset.count({ where: recent }),
    prisma.knowledgeArticle.count(),
    prisma.knowledgeArticle.count({ where: recent }),
    prisma.invoice.count(),
    prisma.invoice.count({ where: recent }),
    prisma.notification.count(),
    prisma.notification.count({ where: recent }),
    prisma.aIConversation.count(),
    prisma.aIConversation.count({ where: recent }),
    prisma.ticketAttachment.count(),
    prisma.ticketAttachment.count({ where: recent }),
    prisma.user.count(),
    prisma.user.count({ where: recent }),
    prisma.auditLog.count(),
    prisma.auditLog.count({ where: recent }),
    getServerDictionary(),
  ]);

  const hubs = [
    { href: "/super-admin/reports", label: t.superAdmin.reportsAnalytics },
    { href: "/super-admin/audit", label: t.superAdmin.auditLogs },
    { href: "/super-admin/customers", label: t.superAdmin.customers },
    { href: "/super-admin/staff", label: t.superAdmin.staff },
    { href: "/super-admin/system-health", label: t.superAdmin.systemHealth },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.usage" descriptionKey="sections.usage" />

      {demoTickets > 0 && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "admin.tickets", value: tickets, hint: `30d: ${recentTickets}` },
          { labelKey: "admin.assets", value: assets, hint: `30d: ${recentAssets}` },
          { labelKey: "admin.knowledgeBase", value: articles, hint: `30d: ${recentArticles}` },
          { labelKey: "admin.invoices", value: invoices, hint: `30d: ${recentInvoices}` },
          { labelKey: "common.notifications", value: notifications, hint: `30d: ${recentNotifications}` },
          { labelKey: "support.aiAssistant", value: aiConversations, hint: `30d: ${recentAiConversations}` },
          { labelKey: "common.attachments", value: attachments, hint: `30d: ${recentAttachments}` },
          { labelKey: "superAdmin.platformUsers", value: users, hint: `30d: ${recentUsers}` },
          { labelKey: "superAdmin.auditLogs", value: auditEvents, hint: `30d: ${recentAuditEvents}` },
        ]}
      />

      <SectionCard titleKey="sections.quickActions" descriptionKey="superAdmin.controlCenter">
        <div className="flex flex-wrap gap-2">
          {hubs.map((hub) => (
            <Button key={hub.href} nativeButton={false} variant="outline" render={<Link href={hub.href} />}>
              {hub.label}
            </Button>
          ))}
        </div>
      </SectionCard>
    </div>
  );
}
