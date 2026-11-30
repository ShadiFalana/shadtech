import { TicketPriority, TicketStatus } from "@prisma/client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { StatusBadge } from "@/components/workspace/status-badge";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";
import {
  firstParam,
  getTicketHub,
  hasDemoRows,
  hubHref,
  type TicketHubRow,
} from "@/lib/super-admin/data";
import { OPEN_TICKET_STATUSES } from "@/lib/support-queue";

export default async function SuperAdminTicketsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await requireControlCenterPermission("tickets.view");
  const query = await searchParams;
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);

  const status = firstParam(query.status) ?? "";
  const priority = firstParam(query.priority) ?? "";
  const assignedTo = firstParam(query.assignedTo) ?? firstParam(query.assignee) ?? "";
  const q = firstParam(query.q) ?? "";
  const page = firstParam(query.page);

  const [data, openCount, resolvedCount, pendingCount] = await Promise.all([
    getTicketHub({
      page,
      scope: {
        role: (session.user as { role?: string }).role,
        userId: session.user.id,
      },
      filters: { status, priority, assignee: assignedTo, q },
    }),
    prisma.supportTicket.count({ where: { status: { in: OPEN_TICKET_STATUSES } } }),
    prisma.supportTicket.count({ where: { status: TicketStatus.RESOLVED } }),
    prisma.supportTicket.count({ where: { status: TicketStatus.WAITING_FOR_CUSTOMER } }),
  ]);

  const statusLabels = t.statuses as Record<string, string>;
  const priorityLabels = t.priorities as Record<string, string>;

  const columns: Column<TicketHubRow>[] = [
    {
      key: "subject",
      headerKey: "common.subject",
      cell: (row) => (
        <div className="space-y-1">
          <Link
            href={`/super-admin/tickets/${row.id}`}
            className="font-medium text-primary hover:underline focus-visible:underline"
          >
            {row.subject}
          </Link>
          {row.ticketNumber ? (
            <p className="text-xs text-muted-foreground">{row.ticketNumber}</p>
          ) : null}
        </div>
      ),
      searchValue: (row) => `${row.subject} ${row.ticketNumber ?? ""}`,
    },
    {
      key: "status",
      headerKey: "common.status",
      cell: (row) => <StatusBadge value={row.status} />,
    },
    {
      key: "priority",
      headerKey: "common.priority",
      cell: (row) => <StatusBadge value={row.priority} kind="priority" />,
    },
    {
      key: "customer",
      headerKey: "common.customer",
      cell: (row) => (
        <div className="space-y-1">
          <p className="text-sm">{row.customer.user.name ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{row.customer.user.email}</p>
        </div>
      ),
      searchValue: (row) =>
        `${row.customer.user.name ?? ""} ${row.customer.user.email}`,
    },
    {
      key: "assignee",
      headerKey: "common.assignee",
      cell: (row) =>
        row.assignedTo ? (
          <div className="space-y-1">
            <p className="text-sm">{row.assignedTo.name ?? "—"}</p>
            <p className="text-xs text-muted-foreground">{row.assignedTo.email}</p>
          </div>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
      searchValue: (row) =>
        `${row.assignedTo?.name ?? ""} ${row.assignedTo?.email ?? ""}`,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDateTime(row.createdAt, locale),
    },
    {
      key: "actions",
      headerKey: "common.actions",
      sortable: false,
      filterable: false,
      searchable: false,
      cell: (row) => (
        <Button
          nativeButton={false}
          render={<Link href={`/super-admin/tickets/${row.id}`} />}
          variant="outline"
          size="sm"
        >
          {t.superAdmin.viewDetails}
        </Button>
      ),
    },
  ];

  const pageHref = (nextPage: number) =>
    hubHref("/super-admin/tickets", nextPage, {
      status: status || undefined,
      priority: priority || undefined,
      assignedTo: assignedTo || undefined,
      q: q || undefined,
    });

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.tickets" />

      {hasDemoRows(data.rows) ? <DemoNotice /> : null}

      <SectionCard titleKey="superAdmin.analytics" descriptionKey="superAdmin.tickets">
        <StatGrid
          items={[
            { labelKey: "superAdmin.tickets", value: data.total },
            { labelKey: "superAdmin.openTickets", value: openCount },
            { labelKey: "statuses.RESOLVED", value: resolvedCount },
            { labelKey: "statuses.WAITING_FOR_CUSTOMER", value: pendingCount },
          ]}
        />
      </SectionCard>

      <SectionCard titleKey="sections.filters" descriptionKey="superAdmin.tickets">
        <form
          method="get"
          aria-label={t.common.filters}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4"
        >
          <div className="min-w-56 flex-1">
            <label
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              htmlFor="super-admin-ticket-q"
            >
              {t.superAdmin.advancedSearch}
            </label>
            <Input
              id="super-admin-ticket-q"
              name="q"
              defaultValue={q}
              placeholder={t.common.search}
            />
          </div>
          <div>
            <label
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              htmlFor="super-admin-ticket-status"
            >
              {t.common.status}
            </label>
            <select
              id="super-admin-ticket-status"
              name="status"
              defaultValue={status}
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-ring"
            >
              <option value="">{t.common.all}</option>
              {Object.values(TicketStatus).map((value) => (
                <option key={value} value={value}>
                  {statusLabels[value] ?? translateKey(t, `statuses.${value}`) ?? value}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              htmlFor="super-admin-ticket-priority"
            >
              {t.superAdmin.priority}
            </label>
            <select
              id="super-admin-ticket-priority"
              name="priority"
              defaultValue={priority}
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-ring"
            >
              <option value="">{t.common.all}</option>
              {Object.values(TicketPriority).map((value) => (
                <option key={value} value={value}>
                  {priorityLabels[value] ?? translateKey(t, `priorities.${value}`) ?? value}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              htmlFor="super-admin-ticket-assignedTo"
            >
              {t.superAdmin.assignTo}
            </label>
            <select
              id="super-admin-ticket-assignedTo"
              name="assignedTo"
              defaultValue={assignedTo}
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-ring"
            >
              <option value="">{t.common.all}</option>
              <option value="me">{t.support.assigned}</option>
              <option value="unassigned">—</option>
              {assignedTo &&
                assignedTo !== "me" &&
                assignedTo !== "unassigned" && (
                  <option value={assignedTo}>{assignedTo}</option>
                )}
            </select>
          </div>
          <Button type="submit">{t.superAdmin.applyFilters}</Button>
          <Button
            nativeButton={false}
            render={<Link href="/super-admin/tickets" />}
            variant="outline"
          >
            {t.superAdmin.clearFilters}
          </Button>
        </form>
      </SectionCard>

      <SectionCard titleKey="sections.records" descriptionKey="superAdmin.tickets">
        <DataTable rows={data.rows} columns={columns} emptyKey="superAdmin.noTickets" pageSize={50} />
        <nav
          aria-label={t.common.pagination}
          className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm"
        >
          <span className="text-muted-foreground">
            {t.common.pagination}: {data.page} / {data.pageCount}
          </span>
          <div className="flex gap-2">
            {data.page > 1 ? (
              <Button
                nativeButton={false}
                render={<Link href={pageHref(data.page - 1)} />}
                variant="outline"
                size="sm"
              >
                {t.common.previous}
              </Button>
            ) : (
              <span className="rounded-lg border border-border px-2.5 py-1 text-sm opacity-50">
                {t.common.previous}
              </span>
            )}
            {data.page < data.pageCount ? (
              <Button
                nativeButton={false}
                render={<Link href={pageHref(data.page + 1)} />}
                variant="outline"
                size="sm"
              >
                {t.common.next}
              </Button>
            ) : (
              <span className="rounded-lg border border-border px-2.5 py-1 text-sm opacity-50">
                {t.common.next}
              </span>
            )}
          </div>
        </nav>
      </SectionCard>
    </div>
  );
}
