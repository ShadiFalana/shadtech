import { DataTable } from "@/components/workspace/data-table";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";

export default async function AdminEmployeesPage() {
  await requirePermission("customers.view", "admin");
  const [profiles, locale, t] = await Promise.all([
    prisma.employeeProfile.findMany({ include: { user: true }, orderBy: { createdAt: "desc" } }),
    getServerLocale(),
    getServerDictionary(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.employees" />
      <StatGrid items={[{ labelKey: "sections.members", value: profiles.length }]} />

      <SectionCard titleKey="sections.members">
        <DataTable
          rows={profiles}
          columns={[
            { key: "name", headerKey: "forms.name", cell: (row) => row.user.name ?? row.user.email },
            { key: "title", headerKey: "admin.jobTitle", cell: (row) => row.title ?? "—" },
            { key: "department", headerKey: "admin.department", cell: (row) => row.department ?? "—" },
            { key: "email", headerKey: "forms.email", cell: (row) => row.user.email },
            { key: "phone", headerKey: "forms.phone", cell: (row) => row.phone ?? "—" },
            {
              key: "role",
              headerKey: "forms.role",
              cell: (row) => translateKey(t, `roles.${row.user.role}`) ?? row.user.role,
            },
            { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDate(row.createdAt, locale) },
          ]}
        />
      </SectionCard>
    </div>
  );
}
