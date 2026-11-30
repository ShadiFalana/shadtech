import { TicketPriority, TicketStatus, type Prisma } from "@prisma/client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TriageBoard, type TriageColumn } from "@/components/support/triage-board";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { prisma } from "@/lib/db";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireRole } from "@/lib/session";
import { firstParam } from "@/lib/support-queue";
import { toTicketCard } from "@/lib/ticket-card";

const boardStatuses: TicketStatus[] = [
  TicketStatus.OPEN,
  TicketStatus.IN_PROGRESS,
  TicketStatus.WAITING_FOR_CUSTOMER,
  TicketStatus.RESOLVED,
];

function parsePriority(value: string | undefined): TicketPriority | undefined {
  if (!value) return undefined;
  return (Object.values(TicketPriority) as string[]).includes(value)
    ? (value as TicketPriority)
    : undefined;
}

export default async function SupportTriagePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireRole(["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"], "staff");
  const t = await getServerDictionary();
  const query = await searchParams;

  const q = firstParam(query.q)?.trim() ?? "";
  const priority = parsePriority(firstParam(query.priority));
  const priorityLabels = t.priorities as Record<string, string>;

  const where: Prisma.SupportTicketWhereInput = { status: { in: boardStatuses } };
  if (priority) where.priority = priority;
  if (q) {
    where.OR = [
      { subject: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { ticketNumber: { contains: q, mode: "insensitive" } },
      { customer: { user: { name: { contains: q, mode: "insensitive" } } } },
      { customer: { user: { email: { contains: q, mode: "insensitive" } } } },
    ];
  }

  const [tickets, demoTickets] = await Promise.all([
    prisma.supportTicket.findMany({
      where,
      include: { customer: { include: { user: true } }, assignedTo: true },
      orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
      take: 400,
    }),
    prisma.supportTicket.count({ where: { id: { startsWith: "demo_" } } }),
  ]);

  const columns: TriageColumn[] = boardStatuses.map((status) => ({
    status,
    tickets: tickets.filter((ticket) => ticket.status === status).map(toTicketCard),
  }));

  return (
    <div className="space-y-6">
      <PageHeader titleKey="support.queues">
        <Button nativeButton={false} render={<Link href="/support/tickets" />} variant="outline">
          {t.support.tickets}
        </Button>
      </PageHeader>

      {demoTickets > 0 && <DemoNotice />}

      <form
        method="get"
        aria-label={t.common.filters}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4 dark:border-white/10 dark:bg-[#24272D]"
      >
        <div className="min-w-56 flex-1">
          <label
            className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            htmlFor="triage-q"
          >
            {t.common.search}
          </label>
          <Input id="triage-q" name="q" defaultValue={q} placeholder={t.common.search} />
        </div>
        <div>
          <label
            className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            htmlFor="triage-priority"
          >
            {t.common.priority}
          </label>
          <select
            id="triage-priority"
            name="priority"
            defaultValue={priority ?? ""}
            className="h-8 cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          >
            <option value="">{t.common.all} · {t.common.priority}</option>
            {Object.values(TicketPriority).map((value) => (
              <option key={value} value={value}>
                {priorityLabels[value] ?? value}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit">{t.common.search}</Button>
        <Button nativeButton={false} render={<Link href="/support/triage" />} variant="outline">
          {t.common.refresh}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">{t.sections.results}: {tickets.length}</p>
      <TriageBoard columns={columns} ariaLabel={t.support.tickets} />
    </div>
  );
}
