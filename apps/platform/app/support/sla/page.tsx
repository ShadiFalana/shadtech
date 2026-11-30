import { DataTable } from "@/components/workspace/data-table";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { formatDate, formatDateTime } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { getOverdueCutoff, getSlaDueAt, OPEN_TICKET_STATUSES } from "@/lib/support-queue";

export default async function SupportSlaPage() {
  await requirePermission("support.access", "staff");
  const [policies, tickets, locale, t] = await Promise.all([
    prisma.sLAPolicy.findMany({
      where: { isActive: true },
      orderBy: [{ responseMinutes: "asc" }, { name: "asc" }],
    }),
    prisma.supportTicket.findMany({
      where: { status: { in: OPEN_TICKET_STATUSES } },
      select: { id: true, ticketNumber: true, subject: true, status: true, priority: true, createdAt: true },
      orderBy: { createdAt: "asc" },
      take: 100,
    }),
    getServerLocale(),
    getServerDictionary(),
  ]);

  const target = policies[0];
  const overdueCutoff = target ? getOverdueCutoff(target.resolutionMinutes) : null;
  const statusLabels = t.statuses as Record<string, string>;
  const priorityLabels = t.priorities as Record<string, string>;

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.slaManagement" descriptionKey="sections.configuration" />

      <SectionCard titleKey="sections.configuration">
        <DataTable
          rows={policies}
          columns={[
            { key: "name", headerKey: "forms.name", cell: (row) => row.name },
            { key: "responseMinutes", headerKey: "support.slaTarget", cell: (row) => `${row.responseMinutes}` },
            {
              key: "resolutionMinutes",
              headerKey: "support.resolutionTarget",
              cell: (row) => `${row.resolutionMinutes}`,
            },
            { key: "status", headerKey: "common.status", cell: () => t.common.active },
            { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDate(row.createdAt, locale) },
          ]}
        />
      </SectionCard>

      <SectionCard titleKey="support.tickets" descriptionKey="support.timeTracking">
        <DataTable
          rows={tickets}
          columns={[
            { key: "subject", headerKey: "forms.subject", cell: (row) => row.subject },
            { key: "ticketNumber", headerKey: "common.number", cell: (row) => row.ticketNumber ?? "—" },
            { key: "status", headerKey: "common.status", cell: (row) => statusLabels[row.status] ?? row.status },
            { key: "priority", headerKey: "common.priority", cell: (row) => priorityLabels[row.priority] ?? row.priority },
            { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDateTime(row.createdAt, locale) },
            {
              key: "slaDue",
              headerKey: "support.slaDue",
              cell: (row) => {
                if (!target) return "—";
                const due = formatDateTime(getSlaDueAt(row.createdAt, target.resolutionMinutes), locale);
                return overdueCutoff && row.createdAt < overdueCutoff ? `${due} · ${t.support.overdue}` : due;
              },
            },
          ]}
        />
      </SectionCard>
    </div>
  );
}
