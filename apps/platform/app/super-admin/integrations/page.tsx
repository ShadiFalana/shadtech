import Link from "next/link";
import { ConfiguredBadge } from "@/components/super-admin/badges";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { translateKey } from "@/lib/dictionaries";
import {
  configuredIntegrationCount,
  integrationIsConfigured,
  setupKeyByIntegration,
  type IntegrationKey,
} from "@/lib/integrations";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

type IntegrationRow = {
  key: IntegrationKey;
  labelKey: string;
};

const integrationRows: IntegrationRow[] = [
  { key: "openRouter", labelKey: "integrations.openRouter" },
  { key: "email", labelKey: "integrations.smtp" },
  { key: "payments", labelKey: "integrations.payments" },
  { key: "whatsapp", labelKey: "integrations.whatsapp" },
  { key: "rmm", labelKey: "integrations.rmm" },
  { key: "monitoring", labelKey: "integrations.monitoring" },
  { key: "sms", labelKey: "integrations.sms" },
  { key: "fileStorage", labelKey: "integrations.fileStorage" },
];

export default async function SuperAdminIntegrationsPage() {
  await requireControlCenterPermission("settings.manage");
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);
  const configuredCount = configuredIntegrationCount();

  const columns: Column<IntegrationRow>[] = [
    {
      key: "name",
      headerKey: "forms.name",
      cell: (row) => <span className="font-medium">{translateKey(t, row.labelKey) ?? row.labelKey}</span>,
    },
    {
      key: "configured",
      headerKey: "common.status",
      cell: (row) => <ConfiguredBadge configured={integrationIsConfigured(row.key)} />,
    },
    {
      key: "setup",
      headerKey: "integrations.setupInstructions",
      cell: (row) => (
        <p className="max-w-2xl text-xs text-muted-foreground">
          {translateKey(t, setupKeyByIntegration[row.key]) ?? ""}
        </p>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.integrations" descriptionKey="integrations.subtitle">
        <Button nativeButton={false} render={<Link href="/super-admin/settings" />} variant="outline">
          {t.common.settings}
        </Button>
      </PageHeader>

      <div className="space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground dark:border-white/10">
        <p>{t.superAdmin.auditedActionsOnly}</p>
        <p>
          {t.superAdmin.noPermissionToChange}{" "}
          {locale === "ar"
            ? "المفاتيح والبيانات السرية محفوظة على الخادم فقط ولا يمكن تعديلها من هنا."
            : "Secrets and credentials are server-only and cannot be edited here. Set them in the server environment and restart the app."}
        </p>
      </div>

      <StatGrid items={[{ labelKey: "system.integrationCount", value: configuredCount }]} />
      <SectionCard titleKey="superAdmin.integrationSettings">
        <DataTable rows={integrationRows} columns={columns} />
      </SectionCard>

      <SectionCard titleKey="sections.quickActions">
        <div className="flex flex-wrap gap-2">
          <Button nativeButton={false} render={<Link href="/super-admin/settings" />} variant="outline">
            {t.actions.reviewConfiguration}
          </Button>
          <Button nativeButton={false} render={<Link href="/super-admin/system-health" />} variant="outline">
            {t.superAdmin.systemHealth}
          </Button>
        </div>
      </SectionCard>
    </div>
  );
}
