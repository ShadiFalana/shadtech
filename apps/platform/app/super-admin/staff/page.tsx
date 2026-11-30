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
import { translateKey } from "@/lib/dictionaries";
import { formatDate } from "@/lib/format";
import { staffRoles } from "@/lib/permissions";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";
import { firstParam, hasDemoRows, hubHref, normalizePage } from "@/lib/super-admin/data";

const staffSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  twoFactorEnabled: true,
  createdAt: true,
  employeeProfile: { select: { title: true, department: true, phone: true } },
} satisfies Prisma.UserSelect;

type StaffRow = Prisma.UserGetPayload<{ select: typeof staffSelect }>;

export default async function SuperAdminStaffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireControlCenterPermission("users.manage");
  const query = await searchParams;
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);

  const q = (firstParam(query.q) ?? "").trim().slice(0, 120);
  const statusParam = firstParam(query.status) ?? "";
  const status = statusParam === "ACTIVE" || statusParam === "SUSPENDED" ? statusParam : undefined;
  const page = normalizePage(firstParam(query.page));
  const takeParam = Number.parseInt(firstParam(query.take) ?? "12", 10);
  const take = Math.min(24, Math.max(1, Number.isFinite(takeParam) ? takeParam : 12));

  const where: Prisma.UserWhereInput = { role: { in: [...staffRoles] } };
  if (status) where.status = status;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { employeeProfile: { title: { contains: q, mode: "insensitive" } } },
      { employeeProfile: { department: { contains: q, mode: "insensitive" } } },
      { employeeProfile: { phone: { contains: q, mode: "insensitive" } } },
    ];
  }

  const total = await prisma.user.count({ where });
  const pageCount = Math.max(1, Math.ceil(total / take));
  const currentPage = Math.min(page, pageCount);

  const [rows, activeCount, twoFactorCount] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (currentPage - 1) * take,
      take,
      select: staffSelect,
    }),
    prisma.user.count({ where: { ...where, status: "ACTIVE" } }),
    prisma.user.count({ where: { ...where, twoFactorEnabled: true } }),
  ]);

  const columns: Column<StaffRow>[] = [
    {
      key: "name",
      headerKey: "forms.name",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/super-admin/staff/${row.id}`}
              className="font-medium text-[#a95610] underline-offset-4 hover:underline"
            >
              {row.name ?? "—"}
            </Link>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          <p dir="ltr" className="text-xs text-muted-foreground">
            {row.email}
          </p>
        </div>
      ),
      searchValue: (row) => `${row.name ?? ""} ${row.email}`,
    },
    {
      key: "role",
      headerKey: "forms.role",
      cell: (row) => (
        <Badge variant="secondary">{translateKey(t, `roles.${row.role}`) ?? row.role}</Badge>
      ),
    },
    {
      key: "status",
      headerKey: "common.status",
      cell: (row) => (
        <Badge variant={row.status === "ACTIVE" ? "default" : "outline"}>
          {row.status === "ACTIVE" ? t.admin.active : t.admin.suspended}
        </Badge>
      ),
    },
    {
      key: "twoFactorEnabled",
      headerKey: "auth.twoFactorTitle",
      cell: (row) => (
        <Badge variant={row.twoFactorEnabled ? "default" : "outline"}>
          {row.twoFactorEnabled ? t.common.yes : t.common.no}
        </Badge>
      ),
      sortValue: (row) => row.twoFactorEnabled,
    },
    {
      key: "employeeProfile",
      headerKey: "sections.details",
      cell: (row) => (
        <div className="space-y-1">
          <p className="text-sm">{row.employeeProfile?.title ?? "—"}</p>
          <p className="text-xs text-muted-foreground">
            {[row.employeeProfile?.department, row.employeeProfile?.phone]
              .filter(Boolean)
              .join(" · ") || "—"}
          </p>
        </div>
      ),
      searchValue: (row) =>
        [row.employeeProfile?.title, row.employeeProfile?.department, row.employeeProfile?.phone]
          .filter(Boolean)
          .join(" "),
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
  ];

  const pageHref = (target: number) =>
    hubHref("/super-admin/staff", target, {
      q: q || undefined,
      status,
      take: String(take),
    });

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.staff" />

      {hasDemoRows(rows) && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "superAdmin.totalStaff", value: total },
          { labelKey: "superAdmin.activeUsers", value: activeCount, hint: t.common.active },
          { labelKey: "auth.twoFactorTitle", value: twoFactorCount, hint: t.common.enabled },
        ]}
      />

      <SectionCard titleKey="superAdmin.advancedSearch" descriptionKey="superAdmin.staff">
        <form
          method="get"
          aria-label={t.superAdmin.advancedSearch}
          className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4"
        >
          <div className="min-w-56 flex-1">
            <label
              htmlFor="super-admin-staff-q"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {t.common.search}
            </label>
            <Input id="super-admin-staff-q" name="q" defaultValue={q} placeholder={t.common.search} />
          </div>
          <div>
            <label
              htmlFor="super-admin-staff-status"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {t.common.status}
            </label>
            <select
              id="super-admin-staff-status"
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
              htmlFor="super-admin-staff-take"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {t.sections.results}
            </label>
            <select
              id="super-admin-staff-take"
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
            render={<Link href="/super-admin/staff" />}
            variant="outline"
          >
            {t.superAdmin.clearFilters}
          </Button>
        </form>
      </SectionCard>

      <SectionCard titleKey="sections.records" descriptionKey="superAdmin.staff">
        <DataTable rows={rows} columns={columns} emptyKey="common.noData" pageSize={take} />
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
