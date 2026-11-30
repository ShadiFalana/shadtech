import { TicketPriority, TicketStatus, type Prisma } from "@prisma/client";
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
import { formatDate } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireRole } from "@/lib/session";
import {
  firstParam,
  getOverdueCutoff,
  OPEN_TICKET_STATUSES,
  parseTicketStatus,
} from "@/lib/support-queue";

const filterStatuses: TicketStatus[] = [
  TicketStatus.OPEN,
  TicketStatus.IN_PROGRESS,
  TicketStatus.WAITING_FOR_CUSTOMER,
];

export default async function UnassignedTicketsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole(["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"], "staff");
  const t = await getServerDictionary();
  const locale = await getServerLocale();
  const query = await searchParams;

  const status = parseTicketStatus(firstParam(query.status));
  const q = firstParam(query.q)?.trim() ?? "";

  const where: Prisma.SupportTicketWhereInput = {
    assignedToId: null,
    status: status ?? { in: OPEN_TICKET_STATUSES },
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

  const [tickets, totalCount, criticalCount, waitingCount, overdueCount, oldest, demoTickets] =
    await Promise.all([
      prisma.supportTicket.findMany({
        where,
        include: { customer: { include: { user: true } }, assignedTo: true },
        orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
        take: 200,
      }),
      prisma.supportTicket.count({
        where: { assignedToId: null, status: { in: OPEN_TICKET_STATUSES } },
      }),
      prisma.supportTicket.count({
        where: {
          assignedToId: null,
          status: { in: OPEN_TICKET_STATUSES },
          priority: TicketPriority.CRITICAL,
        },
      }),
      prisma.supportTicket.count({
        where: {
          assignedToId: null,
          status: TicketStatus.WAITING_FOR_CUSTOMER,
        },
      }),
      overdueCutoff
        ? prisma.supportTicket.count({
            where: {
              assignedToId: null,
              status: { in: OPEN_TICKET_STATUSES },
              createdAt: { lt: overdueCutoff },
            },
          })
        : Promise.resolve(0),
      prisma.supportTicket.findFirst({
        where: { assignedToId: null, status: { in: OPEN_TICKET_STATUSES } },
        orderBy: { createdAt: "asc" },
        select: { createdAt: true },
      }),
      prisma.supportTicket.count({ where: { id: { startsWith: "demo_" } } }),
    ]);

  function tabHref(nextStatus?: TicketStatus) {
    const params = new URLSearchParams();
    if (nextStatus) params.set("status", nextStatus);
    if (q) params.set("q", q);
    const suffix = params.toString();
    return `/support/unassigned${suffix ? `?${suffix}` : ""}`;
  }

  const tabs = [
    { key: "all", label: t.common.all, href: tabHref(), active: !status },
    ...filterStatuses.map((value) => ({
      key: value,
      label: translateKey(t, `statuses.${value}`) ?? value,
      href: tabHref(value),
      active: status === value,
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.unassignedTickets" descriptionKey="support.unassignedHelp">
        <Button nativeButton={false} render={<Link href="/support/tickets" />} variant="outline">
          {t.support.tickets}
        </Button>
      </PageHeader>

      {demoTickets > 0 && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "support.unassigned", value: totalCount },
          { labelKey: "priorities.CRITICAL", value: criticalCount },
          { labelKey: "support.overdue", value: overdueCount },
          { labelKey: "support.waiting", value: waitingCount },
          {
            labelKey: "support.oldest",
            value: oldest ? formatDate(oldest.createdAt, locale) : "—",
          },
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
        {status && <input type="hidden" name="status" value={status} />}
        <div className="min-w-56 flex-1">
          <label
            className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            htmlFor="unassigned-q"
          >
            {t.common.search}
          </label>
          <Input id="unassigned-q" name="q" defaultValue={q} placeholder={t.common.search} />
        </div>
        <Button type="submit">{t.common.search}</Button>
        <Button nativeButton={false} render={<Link href="/support/unassigned" />} variant="outline">
          {t.common.refresh}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">
        {t.sections.results}: {tickets.length}
      </p>

      <TicketCards
        tickets={tickets.map(toTicketCard)}
        emptyKey="empty.unassigned"
        ariaLabel={t.navItems.unassignedTickets}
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
