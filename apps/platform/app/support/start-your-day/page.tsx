import { TicketPriority } from "@prisma/client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { StatusBadge } from "@/components/workspace/status-badge";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireRole } from "@/lib/session";
import { getOverdueCutoff, OPEN_TICKET_STATUSES } from "@/lib/support-queue";

type TicketRow = {
  id: string;
  ticketNumber: string | null;
  subject: string;
  priority: TicketPriority;
  createdAt: Date;
  customer: { user: { name: string | null; email: string } };
};

export default async function StartYourDayPage() {
  const session = await requireRole(["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"], "staff");
  const t = await getServerDictionary();
  const locale = await getServerLocale();

  const slaPolicy = await prisma.sLAPolicy.findFirst({
    where: { isActive: true },
    orderBy: { resolutionMinutes: "asc" },
  });
  const overdueCutoff = slaPolicy ? getOverdueCutoff(slaPolicy.resolutionMinutes) : null;

  const [assignedOpenCount, unassignedCount, overdueCount, criticalCount, urgentTickets, unassignedTickets] =
    await Promise.all([
      prisma.supportTicket.count({
        where: { assignedToId: session.user.id, status: { in: OPEN_TICKET_STATUSES } },
      }),
      prisma.supportTicket.count({
        where: { assignedToId: null, status: { in: OPEN_TICKET_STATUSES } },
      }),
      overdueCutoff
        ? prisma.supportTicket.count({
            where: {
              status: { in: OPEN_TICKET_STATUSES },
              createdAt: { lt: overdueCutoff },
            },
          })
        : Promise.resolve(0),
      prisma.supportTicket.count({
        where: {
          status: { in: OPEN_TICKET_STATUSES },
          priority: TicketPriority.CRITICAL,
        },
      }),
      prisma.supportTicket.findMany({
        where: {
          status: { in: OPEN_TICKET_STATUSES },
          priority: { in: [TicketPriority.CRITICAL, TicketPriority.HIGH] },
        },
        include: { customer: { include: { user: true } } },
        orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
        take: 5,
      }),
      prisma.supportTicket.findMany({
        where: { assignedToId: null, status: { in: OPEN_TICKET_STATUSES } },
        include: { customer: { include: { user: true } } },
        orderBy: { createdAt: "asc" },
        take: 5,
      }),
    ]);

  function ticketList(tickets: TicketRow[], emptyKey: string) {
    if (tickets.length === 0) {
      return (
        <p role="status" className="text-sm text-muted-foreground">
          {translateKey(t, emptyKey) ?? t.common.noData}
        </p>
      );
    }
    return (
      <ul className="divide-y divide-border dark:divide-white/10">
        {tickets.map((ticket) => (
          <li key={ticket.id} className="py-2">
            <Link
              href={`/support/tickets/${ticket.id}`}
              className="block rounded-lg px-2 py-1 transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
            >
              <span className="block truncate text-sm font-medium">{ticket.subject}</span>
              {ticket.ticketNumber && (
                <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                  {ticket.ticketNumber}
                </span>
              )}
              <span className="mt-2 flex flex-wrap items-center gap-2">
                <StatusBadge value={ticket.priority} kind="priority" />
                <time dateTime={ticket.createdAt.toISOString()} className="text-xs text-muted-foreground">
                  {formatDateTime(ticket.createdAt, locale)}
                </time>
              </span>
              <span className="mt-1 block truncate text-xs text-muted-foreground">
                {ticket.customer.user.name ?? ticket.customer.user.email}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader titleKey="support.dashboard" descriptionKey="support.workload">
        <Button nativeButton={false} render={<Link href="/support/tickets" />} variant="outline">
          {t.support.tickets}
        </Button>
      </PageHeader>

      <StatGrid
        items={[
          { labelKey: "support.myOpen", value: assignedOpenCount },
          { labelKey: "support.unassigned", value: unassignedCount },
          { labelKey: "support.overdue", value: overdueCount, hint: slaPolicy ? `${t.support.sla}: ${slaPolicy.name}` : undefined },
          { labelKey: "priorities.CRITICAL", value: criticalCount },
        ]}
      />

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard titleKey="navItems.urgentTickets" descriptionKey="support.urgentHelp">
          {ticketList(urgentTickets, "empty.urgent")}
        </SectionCard>
        <SectionCard titleKey="navItems.unassignedTickets" descriptionKey="support.unassignedHelp">
          {ticketList(unassignedTickets, "empty.unassigned")}
        </SectionCard>
      </div>
    </div>
  );
}
