import Link from "next/link";
import { PlatformSettingForm } from "@/components/super-admin/platform-forms";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { DetailsGrid } from "@/components/workspace/details-grid";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { configuredIntegrationCount } from "@/lib/integrations";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

type SettingRow = {
  id: string;
  key: string;
  value: string;
  updatedAt: Date;
};

type SettingHistoryRow = {
  id: string;
  action: string;
  details: string | null;
  createdAt: Date;
  actor: { name: string | null; email: string } | null;
};

/** Mirrors the server action's allowlist; the action itself remains authoritative. */
const editableSettingKeys = new Set([
  "company_name",
  "company_email",
  "company_phone",
  "openrouter_model",
  "public_ai_enabled",
  "tagline_en",
  "tagline_ar",
]);

export default async function SuperAdminSettingsPage() {
  await requireControlCenterPermission("settings.manage");
  const locale = await getServerLocale();
  const t = await getServerDictionary();

  const [settings, settingHistory] = await Promise.all([
    prisma.systemSetting.findMany({ orderBy: { key: "asc" } }),
    prisma.auditLog.findMany({
      where: { action: "platformSetting.save" },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { actor: { select: { name: true, email: true } } },
    }),
  ]);

  let databaseConnected = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseConnected = true;
  } catch {
    databaseConnected = false;
  }

  const editableValues: Record<string, string> = {};
  for (const setting of settings) {
    if (editableSettingKeys.has(setting.key)) editableValues[setting.key] = setting.value;
  }

  const columns: Column<SettingRow>[] = [
    { key: "key", headerKey: "forms.code", cell: (row) => <code className="text-xs">{row.key}</code> },
    {
      key: "value",
      headerKey: "forms.value",
      cell: (row) => <p className="break-words text-sm">{row.value}</p>,
    },
    {
      key: "updatedAt",
      headerKey: "common.updatedAt",
      cell: (row) => <span className="whitespace-nowrap text-xs">{formatDateTime(row.updatedAt, locale)}</span>,
    },
  ];

  const historyColumns: Column<SettingHistoryRow>[] = [
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => <span className="whitespace-nowrap text-xs">{formatDateTime(row.createdAt, locale)}</span>,
    },
    {
      key: "actor",
      headerKey: "forms.name",
      cell: (row) => (
        <div className="space-y-1">
          <span>{row.actor?.name ?? row.actor?.email ?? "—"}</span>
          {row.actor && (
            <p className="text-xs text-muted-foreground" dir="ltr">
              {row.actor.email}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "action",
      headerKey: "common.actions",
      cell: (row) => <code className="text-xs">{row.action}</code>,
    },
    {
      key: "details",
      headerKey: "common.description",
      cell: (row) => <p className="max-w-md text-xs text-muted-foreground">{row.details ?? "—"}</p>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.platformSettings" descriptionKey="sections.configuration" />

      <SectionCard titleKey="common.settings" descriptionKey="sections.configuration">
        <PlatformSettingForm values={editableValues} />
      </SectionCard>

      <SectionCard titleKey="superAdmin.architectureBlocked" descriptionKey="superAdmin.maxSafeMode">
        <div className="space-y-3">
          <p className="text-sm leading-6 text-muted-foreground">
            {t.superAdmin.noPermissionToChange}{" "}
            {locale === "ar"
              ? "سياسات الجلسات والأمان وتخزين الملفات والتكاملات مُدارة في الكود أو متغيرات بيئة الخادم، ولا يمكن تعديلها من المتصفح."
              : "Session, security, file-storage, and integration policies are managed in code or server environment variables and cannot be edited from the browser."}
          </p>
          <DetailsGrid
            items={[
              { labelKey: "superAdmin.sessionPolicies", value: t.superAdmin.noPermissionToChange },
              { labelKey: "superAdmin.securitySettings", value: t.superAdmin.noPermissionToChange },
              { labelKey: "superAdmin.fileStorage", value: t.superAdmin.noPermissionToChange },
              { labelKey: "superAdmin.integrationSettings", value: t.superAdmin.noPermissionToChange },
              { labelKey: "superAdmin.emailConfiguration", value: t.superAdmin.noPermissionToChange },
              { labelKey: "superAdmin.notificationPreferences", value: t.superAdmin.noPermissionToChange },
            ]}
          />
        </div>
      </SectionCard>

      <SectionCard titleKey="sections.records">
        <DataTable rows={settings} columns={columns} />
      </SectionCard>

      <SectionCard titleKey="superAdmin.changeHistory" descriptionKey="superAdmin.auditedActionsOnly">
        <DataTable
          rows={settingHistory}
          columns={historyColumns}
          pageSize={20}
          ariaLabel={t.superAdmin.changeHistory}
        />
      </SectionCard>

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard titleKey="integrations.title">
          <DetailsGrid
            items={[
              { labelKey: "system.integrationCount", value: configuredIntegrationCount() },
            ]}
          />
          <div className="mt-4">
            <Button nativeButton={false} variant="outline" render={<Link href="/super-admin/integrations" />}>
              {t.actions.reviewConfiguration}
            </Button>
          </div>
        </SectionCard>

        <SectionCard titleKey="system.healthTitle">
          <DetailsGrid
            items={[
              {
                labelKey: "system.database",
                value: databaseConnected ? t.system.connected : t.system.disconnected,
              },
            ]}
          />
          <div className="mt-4">
            <Button nativeButton={false} variant="outline" render={<Link href="/super-admin/system-health" />}>
              {t.common.view}
            </Button>
          </div>
        </SectionCard>
      </div>
    </div>
  );
}
