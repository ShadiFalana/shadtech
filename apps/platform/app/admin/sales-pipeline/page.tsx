import { DataTable } from "@/components/workspace/data-table";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { formatDate, formatMoney } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";

export default async function AdminSalesPipelinePage() {
  await requirePermission("customers.view", "admin");
  const [opportunities, locale, t] = await Promise.all([
    prisma.opportunity.findMany({
      include: { customer: { include: { user: true } }, owner: true },
      orderBy: [{ stage: "asc" }, { updatedAt: "desc" }],
    }),
    getServerLocale(),
    getServerDictionary(),
  ]);

  const groups = new Map<string, typeof opportunities>();
  for (const opportunity of opportunities) {
    const rows = groups.get(opportunity.stage) ?? [];
    rows.push(opportunity);
    groups.set(opportunity.stage, rows);
  }
  const totalValue = opportunities.reduce((sum, row) => sum + (row.value ?? 0), 0);
  const statusLabels = t.statuses as Record<string, string>;

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.salesPipeline" />

      <StatGrid
        items={[
          { labelKey: "sections.records", value: opportunities.length },
          { labelKey: "forms.value", value: formatMoney(totalValue, locale) },
        ]}
      />

      {Array.from(groups.entries()).map(([stage, rows]) => {
        const stageTotal = rows.reduce((sum, row) => sum + (row.value ?? 0), 0);
        return (
          <SectionCard key={stage} titleKey={statusLabels[stage] ?? stage}>
            <p className="mb-3 text-sm text-muted-foreground">
              {t.sections.results}: {rows.length} · {t.forms.value}: {formatMoney(stageTotal, locale)}
            </p>
            <DataTable
              rows={rows}
              columns={[
                { key: "name", headerKey: "forms.name", cell: (row) => row.name },
                { key: "value", headerKey: "forms.value", cell: (row) => formatMoney(row.value, locale) },
                {
                  key: "customer",
                  headerKey: "common.customer",
                  cell: (row) => row.customer?.user.name ?? row.customer?.user.email ?? "—",
                },
                {
                  key: "owner",
                  headerKey: "common.assignee",
                  cell: (row) => row.owner?.name ?? row.owner?.email ?? "—",
                },
                { key: "updatedAt", headerKey: "common.updatedAt", cell: (row) => formatDate(row.updatedAt, locale) },
              ]}
            />
          </SectionCard>
        );
      })}
    </div>
  );
}
