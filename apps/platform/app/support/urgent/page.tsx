import { TicketPriority, type Prisma } from "@prisma/client";
import Link from "next/link";
import { TicketCards } from "@/components/tickets/ticket-cards";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { toTicketCard } from "@/lib/ticket-card";
import { translateKey } from "@/lib/dictionaries";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireRole } from "@/lib/session";
import { firstParam, getOverdueCutoff, OPEN_TICKET_STATUSES } from "@/lib/support-queue";

const urgentPriorities: TicketPriority[] = [TicketPriority.CRITICAL, TicketPriority.HIGH];

function parseUrgentPriority(value: string | undefined): TicketPriority | undefined {
  return urgentPriorities.includes(value as TicketPriority)
    ? (value as TicketPriority)
    : undefined;
}

export default async function UrgentTicketsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole(["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"], "staff");
  const t = await getServerDictionary();
  const query = await searchParams;

  const priority = parseUrgentPriority(firstParam(query.priority));
  const q = firstParam(query.q)?.trim() ?? "";

  const where: Prisma.SupportTicketWhereInput = {
    status: { in: OPEN_TICKET_STATUSES },
    priority: priority ?? { in: urgentPriorities },
  };
  if (q) {
    where.OR = [
      { subject: { contains: q, mode: "insensitive" } },
      { ticketNumber: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { customer: { user: { name: { contains: q, mode: "insensitive" } } } },
      { customer: { user: { email: { contains: q, mode: "insensitive" } } } },
    ];
  }

  const slaPolicy = await prisma.sLAPolicy.findFirst({
    where: { isActive: true },
    orderBy: { resolutionMinutes: "asc" },
  });
  const overdueCutoff = slaPolicy ? getOverdueCutoff(slaPolicy.resolutionMinutes) : null;

  const [tickets, criticalCount, highCount, unassignedCount, overdueCount, demoTickets] =
    await Promise.all([
      prisma.supportTicket.findMany({
        where,
        include: { customer: { include: { user: true } }, assignedTo: true },
        orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
        take: 200,
      }),
      prisma.supportTicket.count({
        where: {
          status: { in: OPEN_TICKET_STATUSES },
          priority: TicketPriority.CRITICAL,
        },
      }),
      prisma.supportTicket.count({
        where: { status: { in: OPEN_TICKET_STATUSES }, priority: TicketPriority.HIGH },
      }),
      prisma.supportTicket.count({
        where: {
          status: { in: OPEN_TICKET_STATUSES },
          priority: { in: urgentPriorities },
          assignedToId: null,
        },
      }),
      overdueCutoff
        ? prisma.supportTicket.count({
            where: {
              status: { in: OPEN_TICKET_STATUSES },
              priority: { in: urgentPriorities },
              createdAt: { lt: overdueCutoff },
            },
          })
        : Promise.resolve(0),
      prisma.supportTicket.count({ where: { id: { startsWith: "demo_" } } }),
    ]);

  function tabHref(nextPriority?: TicketPriority) {
    const params = new URLSearchParams();
    if (nextPriority) params.set("priority", nextPriority);
    if (q) params.set("q", q);
    const suffix = params.toString();
    return `/support/urgent${suffix ? `?${suffix}` : ""}`;
  }

  const tabs = [
    { key: "all", label: t.common.all, href: tabHref(), active: !priority },
    ...urgentPriorities.map((value) => ({
      key: value,
      label: translateKey(t, `priorities.${value}`) ?? value,
      href: tabHref(value),
      active: priority === value,
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.urgentTickets" descriptionKey="support.urgentHelp">
        <Button nativeButton={false} render={<Link href="/support/tickets" />} variant="outline">
          {t.support.tickets}
        </Button>
      </PageHeader>

      {demoTickets > 0 && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "priorities.CRITICAL", value: criticalCount },
          { labelKey: "priorities.HIGH", value: highCount },
          { labelKey: "support.unassigned", value: unassignedCount },
          { labelKey: "support.overdue", value: overdueCount },
        ]}
      />

      <nav aria-label={t.common.filters}>
        <ul className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <li key={tab.key}>
              <Button
                nativeButton={false}
                render={<Link href={tab.href} aria-current={tab.active ? "page" : undefined} />}
                variant={tab.active ? "default" : "outline"}
                size="sm"
              >
                {tab.label}
              </Button>
            </li>
          ))}
        </ul>
      </nav>

      <form
        method="get"
        aria-label={t.common.filters}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4 dark:border-white/10 dark:bg-[#24272D]"
      >
        {priority && <input type="hidden" name="priority" value={priority} />}
        <div className="min-w-56 flex-1">
          <label
            className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            htmlFor="urgent-q"
          >
            {t.common.search}
          </label>
          <Input id="urgent-q" name="q" defaultValue={q} placeholder={t.common.search} />
        </div>
        <Button type="submit">{t.common.search}</Button>
        <Button nativeButton={false} render={<Link href="/support/urgent" />} variant="outline">
          {t.common.refresh}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">
        {t.sections.results}: {tickets.length}
      </p>

      <TicketCards
        tickets={tickets.map(toTicketCard)}
        emptyKey="empty.urgent"
        ariaLabel={t.navItems.urgentTickets}
        pageSize={12}
        showCustomer
        showAssignee
        showSla
        slaMinutes={slaPolicy?.resolutionMinutes ?? null}
        now={new Date().getTime()}
        showClaim
        detailBase="/support/tickets"
      />
    </div>
  );
}
