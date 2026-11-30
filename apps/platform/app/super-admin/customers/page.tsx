import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { DemoBadge } from "@/components/super-admin/badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";
import { firstParam, hasDemoRows, hubHref, normalizePage } from "@/lib/super-admin/data";

const customerSelect = {
  id: true,
  company: true,
  createdAt: true,
  user: { select: { id: true, name: true, email: true, status: true } },
  _count: { select: { tickets: true, serviceRequests: true } },
} satisfies Prisma.CustomerProfileSelect;

type CustomerRow = Prisma.CustomerProfileGetPayload<{ select: typeof customerSelect }>;

export default async function SuperAdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireControlCenterPermission("customers.view");
  const query = await searchParams;
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);

  const q = (firstParam(query.q) ?? "").trim().slice(0, 120);
  const statusParam = firstParam(query.status) ?? "";
  const status = statusParam === "ACTIVE" || statusParam === "SUSPENDED" ? statusParam : undefined;
  const page = normalizePage(firstParam(query.page));
  const takeParam = Number.parseInt(firstParam(query.take) ?? "12", 10);
  const take = Math.min(24, Math.max(1, Number.isFinite(takeParam) ? takeParam : 12));

  const userFilter: Prisma.UserWhereInput = status ? { status } : {};
  const where: Prisma.CustomerProfileWhereInput = { user: userFilter };
  if (q) {
    where.OR = [
      { user: { name: { contains: q, mode: "insensitive" } } },
      { user: { email: { contains: q, mode: "insensitive" } } },
      { company: { contains: q, mode: "insensitive" } },
      { city: { contains: q, mode: "insensitive" } },
      { country: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
    ];
  }

  const total = await prisma.customerProfile.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / take));
  const currentPage = Math.min(page, pageCount);

  const [rows, activeCount, ticketCount] = await Promise.all([
    prisma.customerProfile.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * take,
      take,
      select: customerSelect,
    }),
    prisma.customerProfile.count({
      where: { ...where, user: { ...userFilter, status: "ACTIVE" } },
    }),
    prisma.supportTicket.count(),
  ]);

  const columns: Column<CustomerRow>[] = [
    {
      key: "customer",
      headerKey: "common.customer",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/super-admin/customers/${row.id}`}
              className="font-medium text-[#a95610] underline-offset-4 hover:underline"
            >
              {row.user.name ?? "—"}
            </Link>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          <p dir="ltr" className="text-xs text-muted-foreground">
            {row.user.email}
          </p>
        </div>
      ),
      searchValue: (row) => `${row.user.name ?? ""} ${row.user.email}`,
    },
    {
      key: "company",
      headerKey: "forms.company",
      cell: (row) => row.company ?? "—",
    },
    {
      key: "status",
      headerKey: "common.status",
      cell: (row) => (
        <Badge variant={row.user.status === "ACTIVE" ? "default" : "outline"}>
          {row.user.status === "ACTIVE" ? t.admin.active : t.admin.suspended}
        </Badge>
      ),
    },
    {
      key: "tickets",
      headerKey: "admin.tickets",
      cell: (row) => <span className="tabular-nums">{row._count.tickets}</span>,
      sortValue: (row) => row._count.tickets,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
  ];

  const pageHref = (target: number) =>
    hubHref("/super-admin/customers", target, {
      q: q || undefined,
      status,
      take: String(take),
    });

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.customers" />

      {hasDemoRows(rows) && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "superAdmin.customers", value: total },
          { labelKey: "superAdmin.activeUsers", value: activeCount, hint: t.common.active },
          { labelKey: "admin.tickets", value: ticketCount },
        ]}
      />

      <SectionCard titleKey="superAdmin.advancedSearch" descriptionKey="superAdmin.customers">
        <form
          method="get"
          aria-label={t.superAdmin.advancedSearch}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4"
        >
          <div className="min-w-56 flex-1">
            <label
              htmlFor="super-admin-customer-q"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {t.common.search}
            </label>
            <Input id="super-admin-customer-q" name="q" defaultValue={q} placeholder={t.common.search} />
          </div>
          <div>
            <label
              htmlFor="super-admin-customer-status"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {t.common.status}
            </label>
            <select
              id="super-admin-customer-status"
              name="status"
              defaultValue={status ?? ""}
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-ring"
            >
              <option value="">{t.superAdmin.allStatuses}</option>
              <option value="ACTIVE">{t.admin.active}</option>
              <option value="SUSPENDED">{t.admin.suspended}</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="super-admin-customer-take"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {t.sections.results}
            </label>
            <select
              id="super-admin-customer-take"
              name="take"
              defaultValue={String(take)}
              className="h-9 rounded-lg border border-input bg-card px-3 text-sm text-foreground outline-none focus-visible:border-ring"
            >
              <option value="6">6</option>
              <option value="12">12</option>
              <option value="24">24</option>
            </select>
          </div>
          <Button type="submit">{t.superAdmin.applyFilters}</Button>
          <Button
            nativeButton={false}
            render={<Link href="/super-admin/customers" />}
            variant="outline"
          >
            {t.superAdmin.clearFilters}
          </Button>
        </form>
      </SectionCard>

      <SectionCard titleKey="sections.records" descriptionKey="superAdmin.customers">
        <DataTable rows={rows} columns={columns} emptyKey="superAdmin.noCustomers" pageSize={take} />
        <nav
          aria-label={t.common.pagination}
          className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm"
        >
          <span className="text-muted-foreground">
            {t.common.pagination}: {currentPage} / {pageCount}
          </span>
          <div className="flex gap-2">
            {currentPage > 1 ? (
              <Button
                nativeButton={false}
                render={<Link href={pageHref(currentPage - 1)} />}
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
            {currentPage < pageCount ? (
              <Button
                nativeButton={false}
                render={<Link href={pageHref(currentPage + 1)} />}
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
