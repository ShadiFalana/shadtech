import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { ActiveBadge, DemoBadge } from "@/components/super-admin/badges";
import {
  CreateDepartmentForm,
  CreateLocationForm,
  CreateTenantForm,
  DepartmentActions,
  LocationActions,
  TenantActions,
} from "@/components/super-admin/organization-forms";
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
import {
  firstParam,
  hasDemoRows,
  hubHref,
  normalizePage,
  SUPER_ADMIN_PAGE_SIZE,
} from "@/lib/super-admin/data";

const organizationSelect = {
  id: true,
  name: true,
  slug: true,
  domain: true,
  isActive: true,
  createdAt: true,
  _count: {
    select: {
      memberships: true,
      departments: true,
      locations: true,
    },
  },
} satisfies Prisma.OrganizationSelect;

const departmentSelect = {
  id: true,
  name: true,
  organizationId: true,
  createdAt: true,
  organization: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.DepartmentSelect;

const locationSelect = {
  id: true,
  name: true,
  address: true,
  city: true,
  country: true,
  organizationId: true,
  createdAt: true,
  organization: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.LocationSelect;

type OrganizationRow = Prisma.OrganizationGetPayload<{ select: typeof organizationSelect }>;
type DepartmentRow = Prisma.DepartmentGetPayload<{ select: typeof departmentSelect }>;
type LocationRow = Prisma.LocationGetPayload<{ select: typeof locationSelect }>;

async function paged<T>(
  pageValue: string | undefined,
  count: () => Promise<number>,
  find: (args: { skip: number; take: number }) => Promise<T[]>,
) {
  const total = await count();
  const pageCount = Math.max(1, Math.ceil(total / SUPER_ADMIN_PAGE_SIZE));
  const page = Math.min(normalizePage(pageValue), pageCount);
  const rows = await find({ skip: (page - 1) * SUPER_ADMIN_PAGE_SIZE, take: SUPER_ADMIN_PAGE_SIZE });
  return { rows, total, page, pageCount };
}

function Pagination({
  basePath,
  page,
  pageCount,
  q,
  label,
  previousLabel,
  nextLabel,
}: {
  basePath: string;
  page: number;
  pageCount: number;
  q: string;
  label: string;
  previousLabel: string;
  nextLabel: string;
}) {
  const href = (target: number) => hubHref(basePath, target, { q: q || undefined });
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm">
      <span className="text-muted-foreground">
        {label}: {page} / {pageCount}
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Button nativeButton={false} render={<Link href={href(page - 1)} />} variant="outline" size="sm">
            {previousLabel}
          </Button>
        ) : (
          <span className="rounded-lg border border-border px-2.5 py-1 text-sm opacity-50">{previousLabel}</span>
        )}
        {page < pageCount ? (
          <Button nativeButton={false} render={<Link href={href(page + 1)} />} variant="outline" size="sm">
            {nextLabel}
          </Button>
        ) : (
          <span className="rounded-lg border border-border px-2.5 py-1 text-sm opacity-50">{nextLabel}</span>
        )}
      </div>
    </nav>
  );
}

export default async function SuperAdminOrganizationPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireControlCenterPermission("tenants.manage");
  const query = await searchParams;
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);
  const q = firstParam(query.q)?.trim() ?? "";
  const pageParam = firstParam(query.page);

  const organizationWhere: Prisma.OrganizationWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { slug: { contains: q, mode: "insensitive" } },
          { domain: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};
  const departmentWhere: Prisma.DepartmentWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { organization: { name: { contains: q, mode: "insensitive" } } },
          { organization: { slug: { contains: q, mode: "insensitive" } } },
        ],
      }
    : {};
  const locationWhere: Prisma.LocationWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { address: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
          { country: { contains: q, mode: "insensitive" } },
          { organization: { name: { contains: q, mode: "insensitive" } } },
        ],
      }
    : {};

  const [organizations, departments, locations, memberCount, organizationOptions] = await Promise.all([
    paged<OrganizationRow>(
      pageParam,
      () => prisma.organization.count({ where: organizationWhere }),
      ({ skip, take }) =>
        prisma.organization.findMany({
          where: organizationWhere,
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: organizationSelect,
        }),
    ),
    paged<DepartmentRow>(
      pageParam,
      () => prisma.department.count({ where: departmentWhere }),
      ({ skip, take }) =>
        prisma.department.findMany({
          where: departmentWhere,
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: departmentSelect,
        }),
    ),
    paged<LocationRow>(
      pageParam,
      () => prisma.location.count({ where: locationWhere }),
      ({ skip, take }) =>
        prisma.location.findMany({
          where: locationWhere,
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: locationSelect,
        }),
    ),
    prisma.organizationMembership.count(),
    prisma.organization.findMany({
      orderBy: { name: "asc" },
      take: 100,
      select: { id: true, name: true },
    }),
  ]);

  const organizationColumns: Column<OrganizationRow>[] = [
    {
      key: "name",
      headerKey: "forms.name",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.name}</span>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          {row.domain && <p className="text-xs text-muted-foreground">{row.domain}</p>}
        </div>
      ),
      searchValue: (row) => `${row.name} ${row.domain ?? ""}`,
    },
    {
      key: "slug",
      headerKey: "forms.code",
      cell: (row) => <code className="text-xs text-muted-foreground">{row.slug}</code>,
    },
    {
      key: "memberships",
      headerKey: "sections.members",
      cell: (row) => <span className="tabular-nums">{row._count.memberships}</span>,
      sortValue: (row) => row._count.memberships,
    },
    {
      key: "departments",
      headerKey: "admin.department",
      cell: (row) => <span className="tabular-nums">{row._count.departments}</span>,
      sortValue: (row) => row._count.departments,
    },
    {
      key: "locations",
      headerKey: "forms.location",
      cell: (row) => <span className="tabular-nums">{row._count.locations}</span>,
      sortValue: (row) => row._count.locations,
    },
    {
      key: "isActive",
      headerKey: "common.status",
      cell: (row) => <ActiveBadge active={row.isActive} />,
      sortValue: (row) => row.isActive,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
    {
      key: "actions",
      headerKey: "common.actions",
      cell: (row) => (
        <TenantActions
          key={`${row.id}-${row.isActive}`}
          id={row.id}
          name={row.name}
          slug={row.slug}
          domain={row.domain}
          isActive={row.isActive}
        />
      ),
      sortable: false,
      filterable: false,
      searchable: false,
    },
  ];

  const departmentColumns: Column<DepartmentRow>[] = [
    {
      key: "name",
      headerKey: "forms.name",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{row.name}</span>
          {row.id.startsWith("demo_") && <DemoBadge />}
        </div>
      ),
      searchValue: (row) => row.name,
    },
    {
      key: "organization",
      headerKey: "common.organization",
      cell: (row) => row.organization.name,
      searchValue: (row) => `${row.organization.name} ${row.organization.slug}`,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
    {
      key: "actions",
      headerKey: "common.actions",
      cell: (row) => (
        <DepartmentActions
          id={row.id}
          name={row.name}
          organizationId={row.organizationId}
          organizations={organizationOptions}
        />
      ),
      sortable: false,
      filterable: false,
      searchable: false,
    },
  ];

  const locationColumns: Column<LocationRow>[] = [
    {
      key: "name",
      headerKey: "forms.name",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.name}</span>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          <p className="text-xs text-muted-foreground">
            {[row.city, row.country].filter(Boolean).join(", ") || "—"}
          </p>
        </div>
      ),
      searchValue: (row) => `${row.name} ${row.city ?? ""} ${row.country ?? ""}`,
    },
    {
      key: "address",
      headerKey: "admin.address",
      cell: (row) => row.address ?? "—",
    },
    {
      key: "organization",
      headerKey: "common.organization",
      cell: (row) => row.organization.name,
      searchValue: (row) => `${row.organization.name} ${row.organization.slug}`,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
    {
      key: "actions",
      headerKey: "common.actions",
      cell: (row) => (
        <LocationActions location={row} organizations={organizationOptions} />
      ),
      sortable: false,
      filterable: false,
      searchable: false,
    },
  ];

  const hasDemo =
    hasDemoRows(organizations.rows) ||
    hasDemoRows(departments.rows) ||
    hasDemoRows(locations.rows);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.organization" />

      {hasDemo && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "superAdmin.tenants", value: organizations.total },
          { labelKey: "admin.department", value: departments.total },
          { labelKey: "forms.location", value: locations.total },
          { labelKey: "sections.members", value: memberCount },
        ]}
      />

      <SectionCard titleKey="sections.filters" descriptionKey="superAdmin.organization">
        <form method="get" aria-label={t.common.search} className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1 space-y-1.5">
            <label htmlFor="super-admin-organization-q" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t.common.search}
            </label>
            <Input id="super-admin-organization-q" name="q" defaultValue={q} placeholder={t.common.search} />
          </div>
          <Button type="submit" variant="outline">
            {t.common.search}
          </Button>
          {q && (
            <Button nativeButton={false} render={<Link href="/super-admin/organization" />} variant="ghost">
              {t.superAdmin.clearFilters}
            </Button>
          )}
        </form>
      </SectionCard>

      <SectionCard titleKey="superAdmin.createTenant" descriptionKey="sections.records">
        <CreateTenantForm />
      </SectionCard>

      <SectionCard titleKey="superAdmin.tenants" descriptionKey="sections.records">
        <p className="mb-3 text-xs text-muted-foreground">
          {t.sections.dependencies}: {t.superAdmin.noPermissionToChange}
        </p>
        <DataTable
          rows={organizations.rows}
          columns={organizationColumns}
          emptyKey={q ? "empty.search" : "common.noData"}
          pageSize={SUPER_ADMIN_PAGE_SIZE}
        />
        <div className="mt-3">
          <Pagination
            basePath="/super-admin/organization"
            page={organizations.page}
            pageCount={organizations.pageCount}
            q={q}
            label={t.common.pagination}
            previousLabel={t.common.previous}
            nextLabel={t.common.next}
          />
        </div>
      </SectionCard>

      <SectionCard titleKey="superAdmin.createDepartment" descriptionKey="sections.records">
        <CreateDepartmentForm organizations={organizationOptions} />
        <div className="my-4 border-t border-border" />
        <p className="mb-3 text-xs text-muted-foreground">
          {t.common.status}: {t.superAdmin.noPermissionToChange} · {t.common.delete}: {t.superAdmin.noPermissionToChange} · {t.superAdmin.associatedStaff}: {t.superAdmin.noPermissionToChange}
        </p>
        <DataTable
          rows={departments.rows}
          columns={departmentColumns}
          emptyKey={q ? "empty.search" : "superAdmin.noDepartments"}
          pageSize={SUPER_ADMIN_PAGE_SIZE}
        />
        <div className="mt-3">
          <Pagination
            basePath="/super-admin/organization"
            page={departments.page}
            pageCount={departments.pageCount}
            q={q}
            label={t.common.pagination}
            previousLabel={t.common.previous}
            nextLabel={t.common.next}
          />
        </div>
      </SectionCard>

      <SectionCard titleKey="superAdmin.createLocation" descriptionKey="sections.records">
        <CreateLocationForm organizations={organizationOptions} />
        <div className="my-4 border-t border-border" />
        <p className="mb-3 text-xs text-muted-foreground">
          {t.common.status}: {t.superAdmin.noPermissionToChange} · {t.common.delete}: {t.superAdmin.noPermissionToChange}
        </p>
        <DataTable
          rows={locations.rows}
          columns={locationColumns}
          emptyKey={q ? "empty.search" : "superAdmin.noLocations"}
          pageSize={SUPER_ADMIN_PAGE_SIZE}
        />
        <div className="mt-3">
          <Pagination
            basePath="/super-admin/organization"
            page={locations.page}
            pageCount={locations.pageCount}
            q={q}
            label={t.common.pagination}
            previousLabel={t.common.previous}
            nextLabel={t.common.next}
          />
        </div>
      </SectionCard>
    </div>
  );
}
