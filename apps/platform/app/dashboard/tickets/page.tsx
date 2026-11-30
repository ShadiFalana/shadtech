import { TicketStatus } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { TicketCards } from "@/components/tickets/ticket-cards";
import { PageHeader } from "@/components/workspace/page-header";
import { prisma } from "@/lib/db";
import { toTicketCard } from "@/lib/ticket-card";
import { translateKey } from "@/lib/dictionaries";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireCustomerProfile } from "@/lib/session";
import Link from "next/link";

function isTicketStatus(value: string | undefined): value is TicketStatus {
  return Boolean(value && Object.values(TicketStatus).includes(value as TicketStatus));
}

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { profile } = await requireCustomerProfile();
  const [t, query] = await Promise.all([getServerDictionary(), searchParams]);
  const rawStatus = Array.isArray(query.status) ? query.status[0] : query.status;
  const status = isTicketStatus(rawStatus) ? rawStatus : undefined;

  const tickets = await prisma.supportTicket.findMany({
    where: { customerId: profile.id, ...(status ? { status } : {}) },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      ticketNumber: true,
      subject: true,
      priority: true,
      status: true,
      createdAt: true,
      category: true,
    },
  });

  const views = [
    { key: "all", label: t.common.all, href: "/dashboard/tickets", active: !status },
    ...(
      [
        ["OPEN", t.statuses.OPEN],
        ["IN_PROGRESS", t.portal.inProgress],
        ["WAITING_FOR_CUSTOMER", t.portal.awaitingResponse],
        ["RESOLVED", t.portal.resolvedTickets],
      ] as const
    ).map(([value, label]) => ({
      key: value,
      label,
      href: `/dashboard/tickets?status=${value}`,
      active: status === value,
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="portal.tickets">
        <Button nativeButton={false} render={<Link href="/dashboard/tickets/new" />}>
          {translateKey(t, "portal.newTicket") ?? "portal.newTicket"}
        </Button>
      </PageHeader>

      <nav aria-label={t.common.filters}>
        <ul className="flex flex-wrap gap-2">
          {views.map((view) => (
            <li key={view.key}>
              <Button
                nativeButton={false}
                render={<Link href={view.href} aria-current={view.active ? "page" : undefined} />}
                variant={view.active ? "default" : "outline"}
                size="sm"
              >
                {view.label}
              </Button>
            </li>
          ))}
        </ul>
      </nav>

      {tickets.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground dark:border-white/10">
          {translateKey(t, "empty.tickets") ?? "No tickets"}
        </div>
      ) : (
        <TicketCards
          tickets={tickets.map(toTicketCard)}
          emptyKey="empty.tickets"
          ariaLabel={t.portal.tickets}
          pageSize={9}
          detailBase="/dashboard/tickets"
        />
      )}
    </div>
  );
}
