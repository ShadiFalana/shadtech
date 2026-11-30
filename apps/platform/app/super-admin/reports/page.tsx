import { getSuperAdminReportData } from "@/actions/super-admin-reports";
import { ReportBuilder } from "@/components/super-admin/report-builder";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { MiniChart } from "@/components/workspace/mini-chart";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { translateKey, type Dictionary } from "@/lib/dictionaries";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

type SearchParams = {
  from?: string | string[];
  to?: string | string[];
  section?: string | string[];
};
type ReportSection = "all" | "users" | "customers" | "staff" | "tickets" | "services" | "admin" | "security";
type ReportRange = { from: string; to: string };
type ReportRow = { metric: string; value: number };

const reportSections: readonly ReportSection[] = [
  "all",
  "users",
  "customers",
  "staff",
  "tickets",
  "services",
  "admin",
  "security",
];

const sectionTitleKeys: Record<ReportSection, string> = {
  all: "superAdmin.analytics",
  users: "superAdmin.userReport",
  customers: "superAdmin.customerReport",
  staff: "superAdmin.staffReport",
  tickets: "superAdmin.ticketReport",
  services: "superAdmin.serviceReport",
  admin: "superAdmin.adminActivityReport",
  security: "superAdmin.securityReport",
};

const legacyMetricLabels: Record<string, string> = {
  users: "superAdmin.platformUsers",
  customers: "superAdmin.customers",
  tickets: "admin.tickets",
  services: "superAdmin.totalServices",
  auditEvents: "superAdmin.auditLogs",
  adminActions: "superAdmin.recentAdminActions",
};

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function firstValue(value?: string | string[]) {
  return Array.isArray(value) ? value[0] : value;
}

function defaultRange(): ReportRange {
  const now = new Date();
  const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29));
  return { from: from.toISOString().slice(0, 10), to: now.toISOString().slice(0, 10) };
}

function resolveRange(params: SearchParams): ReportRange {
  const fallback = defaultRange();
  const from = firstValue(params.from);
  const to = firstValue(params.to);
  if (!from || !to || !isIsoDate(from) || !isIsoDate(to) || from > to) return fallback;
  return { from, to };
}

function resolveSection(value?: string | string[]): ReportSection {
  const candidate = firstValue(value);
  return reportSections.find((section) => section === candidate) ?? "all";
}

function metricLabelKey(metric: string, t: Dictionary) {
  const knownKey = legacyMetricLabels[metric];
  const label = knownKey
    ? translateKey(t, knownKey) ?? metric
    : metric.replace(/\./g, t.superAdmin.metricSeparator);
  return t.superAdmin.metricFallback.replace("{metric}", label);
}

export default async function SuperAdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireControlCenterPermission("reports.view");

  const params = await searchParams;
  const range = resolveRange(params);
  const section = resolveSection(params.section);

  const [report, t] = await Promise.all([
    getSuperAdminReportData({ ...range, section }),
    getServerDictionary(),
  ]);

  const columns: Column<ReportRow>[] = [
    {
      key: "metric",
      headerKey: "forms.name",
      cell: (row) => <code className="text-xs">{row.metric}</code>,
    },
    {
      key: "value",
      headerKey: "common.number",
      cell: (row) => <span className="text-sm font-medium">{row.value}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.reportsAnalytics" descriptionKey={sectionTitleKeys[section]} />

      <SectionCard titleKey="superAdmin.dateRange" descriptionKey="sections.filters">
        <ReportBuilder
          key={`${range.from}:${range.to}:${section}`}
          from={range.from}
          to={range.to}
          section={section}
        />
      </SectionCard>

      {!report.ok ? (
        <SectionCard titleKey="superAdmin.analytics">
          <p className="text-sm text-destructive" role="alert">
            {translateKey(t, report.errorKey) ?? t.common.error}
          </p>
        </SectionCard>
      ) : (
        <>
          <StatGrid
            items={report.rows.slice(0, 6).map((row, index) => ({
              labelKey: metricLabelKey(row.metric, t),
              value: row.value,
              hint: index === 0 ? `${report.from} → ${report.to}` : undefined,
            }))}
          />

          {report.charts.length > 0 ? (
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
              {report.charts.map((chart) => (
                <MiniChart key={chart.titleKey} titleKey={chart.titleKey} data={chart.data} />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t.common.noData}</p>
          )}

          <SectionCard titleKey="sections.summary" descriptionKey={sectionTitleKeys[section]}>
            <DataTable
              rows={report.rows}
              columns={columns}
              rowKey={(row) => row.metric}
              ariaLabel={t.superAdmin.reportsAnalytics}
              pageSize={section === "all" ? 6 : 12}
              defaultSort={null}
            />
          </SectionCard>
        </>
      )}
    </div>
  );
}
