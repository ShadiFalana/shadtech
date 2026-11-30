import { DataTable } from "@/components/workspace/data-table";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";

export default async function AdminCategoriesPage() {
  await requirePermission("content.manage", "admin");
  const [serviceCategories, productCategories, locale, t] = await Promise.all([
    prisma.serviceCategory.findMany({
      include: { _count: { select: { services: true } } },
      orderBy: [{ order: "asc" }, { name: "asc" }],
    }),
    prisma.productCategory.findMany({
      include: { _count: { select: { products: true } } },
      orderBy: [{ order: "asc" }, { name: "asc" }],
    }),
    getServerLocale(),
    getServerDictionary(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.categories" />

      <SectionCard titleKey="admin.serviceCategories">
        <DataTable
          rows={serviceCategories}
          columns={[
            { key: "name", headerKey: "forms.name", cell: (row) => row.name },
            { key: "description", headerKey: "common.description", cell: (row) => row.description ?? "—" },
            { key: "order", headerKey: "common.number", cell: (row) => row.order },
            { key: "services", headerKey: "navItems.services", cell: (row) => row._count.services },
            {
              key: "status",
              headerKey: "common.status",
              cell: (row) => (row.isActive ? t.common.active : t.common.inactive),
            },
            { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDate(row.createdAt, locale) },
          ]}
        />
      </SectionCard>

      <SectionCard titleKey="admin.productCategories">
        <DataTable
          rows={productCategories}
          columns={[
            { key: "name", headerKey: "forms.name", cell: (row) => row.name },
            { key: "description", headerKey: "common.description", cell: (row) => row.description ?? "—" },
            { key: "order", headerKey: "common.number", cell: (row) => row.order },
            { key: "products", headerKey: "navItems.products", cell: (row) => row._count.products },
            {
              key: "status",
              headerKey: "common.status",
              cell: (row) => (row.isActive ? t.common.active : t.common.inactive),
            },
            { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDate(row.createdAt, locale) },
          ]}
        />
      </SectionCard>
    </div>
  );
}
