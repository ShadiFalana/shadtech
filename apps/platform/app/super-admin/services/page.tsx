import type { Prisma } from "@prisma/client";
import Link from "next/link";
import {
  CategoryActions,
  CreateCategoryForm,
  CreateServiceForm,
  ServiceActions,
} from "@/components/super-admin/service-forms";
import { ActiveBadge, DemoBadge } from "@/components/super-admin/badges";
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
import {
  firstParam,
  hasDemoRows,
  hubHref,
  normalizePage,
  SUPER_ADMIN_PAGE_SIZE,
} from "@/lib/super-admin/data";

const serviceSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  shortDescription: true,
  categoryId: true,
  benefits: true,
  features: true,
  process: true,
  price: true,
  currency: true,
  isActive: true,
  isFeatured: true,
  order: true,
  createdAt: true,
  category: { select: { id: true, name: true, slug: true } },
  _count: { select: { serviceRequests: true, tickets: true } },
} satisfies Prisma.ServiceSelect;

const categorySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  icon: true,
  order: true,
  isActive: true,
  createdAt: true,
  _count: { select: { services: true } },
} satisfies Prisma.ServiceCategorySelect;

type ServiceRow = Prisma.ServiceGetPayload<{ select: typeof serviceSelect }>;
type CategoryRow = Prisma.ServiceCategoryGetPayload<{ select: typeof categorySelect }>;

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

export default async function SuperAdminServicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireControlCenterPermission("content.manage");
  const query = await searchParams;
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);
  const q = firstParam(query.q)?.trim() ?? "";
  const pageParam = firstParam(query.page);

  const serviceWhere: Prisma.ServiceWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { slug: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
          { category: { name: { contains: q, mode: "insensitive" } } },
        ],
      }
    : {};
  const categoryWhere: Prisma.ServiceCategoryWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { slug: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

  const [services, categories, activeServices, totalRequests, categoryOptions] = await Promise.all([
    paged<ServiceRow>(
      pageParam,
      () => prisma.service.count({ where: serviceWhere }),
      ({ skip, take }) =>
        prisma.service.findMany({
          where: serviceWhere,
          orderBy: [{ order: "asc" }, { createdAt: "desc" }],
          skip,
          take,
          select: serviceSelect,
        }),
    ),
    paged<CategoryRow>(
      pageParam,
      () => prisma.serviceCategory.count({ where: categoryWhere }),
      ({ skip, take }) =>
        prisma.serviceCategory.findMany({
          where: categoryWhere,
          orderBy: [{ order: "asc" }, { createdAt: "desc" }],
          skip,
          take,
          select: categorySelect,
        }),
    ),
    prisma.service.count({ where: { isActive: true } }),
    prisma.serviceRequest.count(),
    prisma.serviceCategory.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      take: 100,
      select: { id: true, name: true },
    }),
  ]);

  const serviceColumns: Column<ServiceRow>[] = [
    {
      key: "name",
      headerKey: "forms.name",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.name}</span>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          <code className="text-xs text-muted-foreground">{row.slug}</code>
        </div>
      ),
      searchValue: (row) => `${row.name} ${row.slug}`,
    },
    {
      key: "category",
      headerKey: "forms.category",
      cell: (row) => row.category?.name ?? "—",
      searchValue: (row) => row.category?.name ?? "",
    },
    {
      key: "isActive",
      headerKey: "superAdmin.visibility",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-1">
          <ActiveBadge active={row.isActive} />
          {row.isFeatured && <Badge variant="secondary">{t.superAdmin.serviceOptions}</Badge>}
        </div>
      ),
      sortValue: (row) => row.isActive,
    },
    {
      key: "requests",
      headerKey: "sections.records",
      cell: (row) => <span className="tabular-nums">{row._count.serviceRequests}</span>,
      sortValue: (row) => row._count.serviceRequests,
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
        <ServiceActions
          key={`${row.id}-${row.isActive}-${row.isFeatured}`}
          service={{
            id: row.id,
            name: row.name,
            slug: row.slug,
            description: row.description,
            shortDescription: row.shortDescription,
            categoryId: row.categoryId,
            benefits: row.benefits,
            features: row.features,
            process: row.process,
            price: row.price,
            currency: row.currency,
            isActive: row.isActive,
            isFeatured: row.isFeatured,
            order: row.order,
            canDelete: row._count.serviceRequests === 0 && row._count.tickets === 0,
          }}
          categories={categoryOptions}
        />
      ),
      sortable: false,
      filterable: false,
      searchable: false,
    },
  ];

  const categoryColumns: Column<CategoryRow>[] = [
    {
      key: "name",
      headerKey: "forms.name",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.name}</span>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          <code className="text-xs text-muted-foreground">{row.slug}</code>
        </div>
      ),
      searchValue: (row) => `${row.name} ${row.slug}`,
    },
    {
      key: "services",
      headerKey: "superAdmin.services",
      cell: (row) => <span className="tabular-nums">{row._count.services}</span>,
      sortValue: (row) => row._count.services,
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
        <CategoryActions
          key={`${row.id}-${row.isActive}`}
          category={{
            id: row.id,
            name: row.name,
            slug: row.slug,
            description: row.description,
            icon: row.icon,
            order: row.order,
            isActive: row.isActive,
          }}
        />
      ),
      sortable: false,
      filterable: false,
      searchable: false,
    },
  ];

  const hasDemo = hasDemoRows(services.rows) || hasDemoRows(categories.rows);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.services" />

      {hasDemo && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "superAdmin.services", value: services.total },
          { labelKey: "superAdmin.totalServices", value: activeServices, hint: t.common.active },
          { labelKey: "admin.serviceCategories", value: categories.total },
          { labelKey: "sections.records", value: totalRequests, hint: t.forms.service },
        ]}
      />

      <SectionCard titleKey="sections.filters" descriptionKey="superAdmin.services">
        <form method="get" aria-label={t.common.search} className="flex flex-wrap items-end gap-3">
          <div className="min-w-56 flex-1 space-y-1.5">
            <label htmlFor="super-admin-service-q" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t.common.search}
            </label>
            <Input id="super-admin-service-q" name="q" defaultValue={q} placeholder={t.common.search} />
          </div>
          <Button type="submit" variant="outline">
            {t.common.search}
          </Button>
          {q && (
            <Button nativeButton={false} render={<Link href="/super-admin/services" />} variant="ghost">
              {t.superAdmin.clearFilters}
            </Button>
          )}
        </form>
      </SectionCard>

      <SectionCard titleKey="superAdmin.createService" descriptionKey="superAdmin.serviceOptions">
        <CreateServiceForm categories={categoryOptions} />
      </SectionCard>

      <SectionCard titleKey="superAdmin.services" descriptionKey="sections.records">
        <div className="mb-3 text-xs text-muted-foreground">{t.superAdmin.deleteServiceConfirm}</div>
        <DataTable
          rows={services.rows}
          columns={serviceColumns}
          emptyKey={q ? "empty.search" : "superAdmin.noServices"}
          pageSize={SUPER_ADMIN_PAGE_SIZE}
        />
        <div className="mt-3">
          <Pagination
            basePath="/super-admin/services"
            page={services.page}
            pageCount={services.pageCount}
            q={q}
            label={t.common.pagination}
            previousLabel={t.common.previous}
            nextLabel={t.common.next}
          />
        </div>
      </SectionCard>

      <SectionCard titleKey="superAdmin.manageCategories" descriptionKey="sections.records">
        <CreateCategoryForm />
        <div className="my-4 border-t border-border" />
        <p className="mb-3 text-xs text-muted-foreground">
          {t.common.delete}: {t.superAdmin.noPermissionToChange}
        </p>
        <DataTable
          rows={categories.rows}
          columns={categoryColumns}
          emptyKey={q ? "empty.search" : "common.noData"}
          pageSize={SUPER_ADMIN_PAGE_SIZE}
        />
        <div className="mt-3">
          <Pagination
            basePath="/super-admin/services"
            page={categories.page}
            pageCount={categories.pageCount}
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
