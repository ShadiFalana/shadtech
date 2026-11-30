import { type Prisma } from "@prisma/client";
import Link from "next/link";
import { ServiceRequestActions } from "@/components/service-requests/service-request-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatusBadge } from "@/components/workspace/status-badge";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { firstParam } from "@/lib/super-admin/data";

type ServiceRequestStatus = "PENDING" | "IN_PROGRESS" | "COMPLETED" | "CLOSED";

const knownStatuses: readonly ServiceRequestStatus[] = [
  "PENDING",
  "IN_PROGRESS",
  "COMPLETED",
  "CLOSED",
];
const openStatuses: readonly ServiceRequestStatus[] = ["PENDING", "IN_PROGRESS"];

const select = {
  id: true,
  status: true,
  message: true,
  createdAt: true,
  customer: { select: { user: { select: { name: true, email: true } } } },
  service: { select: { name: true } },
} satisfies Prisma.ServiceRequestSelect;

type Row = Prisma.ServiceRequestGetPayload<{ select: typeof select }>;

export default async function AdminServiceRequestsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("tickets.view", "admin");

  const [query, t, locale] = await Promise.all([
    searchParams,
    getServerDictionary(),
    getServerLocale(),
  ]);

  const q = firstParam(query.q)?.trim() ?? "";
  const statusParam = firstParam(query.status);
  const status =
    statusParam && knownStatuses.includes(statusParam as ServiceRequestStatus)
      ? (statusParam as ServiceRequestStatus)
      : undefined;

  const where: Prisma.ServiceRequestWhereInput = {
    // Never render an unexpected String status as a raw badge value.
    status: status ? { equals: status } : { in: [...knownStatuses] },
  };
  if (q) {
    where.OR = [
      { message: { contains: q, mode: "insensitive" } },
      { customer: { user: { name: { contains: q, mode: "insensitive" } } } },
      { customer: { user: { email: { contains: q, mode: "insensitive" } } } },
      { service: { name: { contains: q, mode: "insensitive" } } },
    ];
  }

  const [rows, total, open, completed] = await Promise.all([
    prisma.serviceRequest.findMany({
      where,
      select,
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.serviceRequest.count({ where: { status: { in: [...knownStatuses] } } }),
    prisma.serviceRequest.count({ where: { status: { in: [...openStatuses] } } }),
    prisma.serviceRequest.count({ where: { status: "COMPLETED" } }),
  ]);

  const columns: Column<Row>[] = [
    {
      key: "customer",
      headerKey: "common.customer",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.customer.user.name ?? row.customer.user.email}</p>
          <p dir="ltr" className="text-xs text-muted-foreground">
            {row.customer.user.email}
          </p>
        </div>
      ),
      sortValue: (row) => row.customer.user.email,
      searchValue: (row) => `${row.customer.user.name ?? ""} ${row.customer.user.email}`,
    },
    {
      key: "service",
      headerKey: "forms.service",
      cell: (row) => row.service.name,
      sortValue: (row) => row.service.name,
      searchValue: (row) => row.service.name,
    },
    {
      key: "message",
      headerKey: "forms.message",
      cell: (row) => (
        <span className="line-clamp-2 text-xs text-muted-foreground">{row.message ?? "—"}</span>
      ),
    },
    {
      key: "status",
      headerKey: "common.status",
      cell: (row) => <StatusBadge value={row.status} />,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
    {
      key: "actions",
      headerKey: "common.actions",
      cell: (row) => <ServiceRequestActions requestId={row.id} status={row.status} />,
      sortable: false,
      filterable: false,
      searchable: false,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.serviceRequests" />

      <SectionCard titleKey="sections.summary">
        <ul
          aria-label={t.sections.summary}
          className="flex flex-wrap gap-x-8 gap-y-2 text-sm"
        >
          <li>
            <span className="text-muted-foreground">{t.serviceRequests.total}: </span>
            <span className="font-semibold">{total}</span>
          </li>
          <li>
            <span className="text-muted-foreground">{t.admin.openTickets}: </span>
            <span className="font-semibold">{open}</span>
          </li>
          <li>
            <span className="text-muted-foreground">
              {translateKey(t, "statuses.COMPLETED") ?? t.common.status}:{" "}
            </span>
            <span className="font-semibold">{completed}</span>
          </li>
        </ul>
      </SectionCard>

      <form
        method="get"
        aria-label={t.common.filters}
        className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4 dark:border-white/10 dark:bg-[#24272D]"
      >
        <div className="min-w-56 flex-1">
          <label
            className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            htmlFor="admin-service-request-q"
          >
            {t.common.search}
          </label>
          <Input
            id="admin-service-request-q"
            name="q"
            defaultValue={q}
            placeholder={t.common.search}
          />
        </div>
        <div>
          <label
            className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            htmlFor="admin-service-request-status"
          >
            {t.common.status}
          </label>
          <select
            id="admin-service-request-status"
            name="status"
            defaultValue={status ?? ""}
            className="h-8 cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
          >
            <option value="">{t.common.all} · {t.common.status}</option>
            {knownStatuses.map((value) => (
              <option key={value} value={value}>
                {translateKey(t, `statuses.${value}`) ?? t.common.status}
              </option>
            ))}
          </select>
        </div>
        <Button type="submit">{t.common.search}</Button>
        <Button
          nativeButton={false}
          render={<Link href="/admin/service-requests" />}
          variant="outline"
        >
          {t.common.refresh}
        </Button>
      </form>

      <SectionCard titleKey="sections.records">
        <DataTable
          rows={rows}
          columns={columns}
          emptyKey="empty.search"
          ariaLabel={t.navItems.serviceRequests}
        />
      </SectionCard>
    </div>
  );
}
