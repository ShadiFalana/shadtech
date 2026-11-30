import { DataTable } from "@/components/workspace/data-table";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";

export default async function AdminTeamsPage() {
  await requirePermission("customers.view", "admin");
  const [organizations, memberships, departments, locations, locale, t] = await Promise.all([
    prisma.organization.findMany({
      include: { _count: { select: { memberships: true, departments: true, locations: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.organizationMembership.findMany({
      include: { organization: true, user: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.department.findMany({ include: { organization: true }, orderBy: { name: "asc" }, take: 200 }),
    prisma.location.findMany({ include: { organization: true }, orderBy: { name: "asc" }, take: 200 }),
    getServerLocale(),
    getServerDictionary(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.teams" />

      <StatGrid
        items={[
          { labelKey: "common.organization", value: organizations.length },
          { labelKey: "sections.members", value: memberships.length },
          { labelKey: "forms.department", value: departments.length },
          { labelKey: "forms.location", value: locations.length },
        ]}
      />

      <SectionCard titleKey="admin.organizations">
        <DataTable
          rows={organizations}
          columns={[
            { key: "name", headerKey: "forms.name", cell: (row) => row.name },
            { key: "domain", headerKey: "common.organization", cell: (row) => row.domain ?? "—" },
            { key: "members", headerKey: "sections.members", cell: (row) => row._count.memberships },
            { key: "departments", headerKey: "forms.department", cell: (row) => row._count.departments },
            { key: "locations", headerKey: "forms.location", cell: (row) => row._count.locations },
            {
              key: "status",
              headerKey: "common.status",
              cell: (row) => (row.isActive ? t.common.active : t.common.inactive),
            },
            { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDate(row.createdAt, locale) },
          ]}
        />
      </SectionCard>

      <SectionCard titleKey="sections.members">
        <DataTable
          rows={memberships}
          columns={[
            { key: "name", headerKey: "forms.name", cell: (row) => row.user.name ?? row.user.email },
            { key: "email", headerKey: "forms.email", cell: (row) => row.user.email },
            { key: "organization", headerKey: "common.organization", cell: (row) => row.organization.name },
            {
              key: "role",
              headerKey: "forms.role",
              cell: (row) => translateKey(t, `roles.${row.role}`) ?? row.role,
            },
            {
              key: "createdAt",
              headerKey: "common.createdAt",
              cell: (row) => formatDate(row.createdAt, locale),
            },
          ]}
        />
      </SectionCard>

      <SectionCard titleKey="forms.department">
        <DataTable
          rows={departments}
          columns={[
            { key: "name", headerKey: "forms.name", cell: (row) => row.name },
            { key: "organization", headerKey: "common.organization", cell: (row) => row.organization.name },
            {
              key: "createdAt",
              headerKey: "common.createdAt",
              cell: (row) => formatDate(row.createdAt, locale),
            },
          ]}
        />
      </SectionCard>

      <SectionCard titleKey="forms.location">
        <DataTable
          rows={locations}
          columns={[
            { key: "name", headerKey: "forms.name", cell: (row) => row.name },
            { key: "organization", headerKey: "common.organization", cell: (row) => row.organization.name },
            { key: "address", headerKey: "common.description", cell: (row) => row.address ?? "—" },
            { key: "city", headerKey: "forms.location", cell: (row) => row.city ?? "—" },
            { key: "country", headerKey: "forms.company", cell: (row) => row.country ?? "—" },
            {
              key: "createdAt",
              headerKey: "common.createdAt",
              cell: (row) => formatDate(row.createdAt, locale),
            },
          ]}
        />
      </SectionCard>
    </div>
  );
}
