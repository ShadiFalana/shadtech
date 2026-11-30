import { getSession, requirePermission } from "@/lib/session";
import { hasPermission, type PermissionSubject } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { clearAiCache, saveSetting } from "@/actions/admin-settings";
import { AdminForm } from "@/components/admin/admin-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { DetailsGrid } from "@/components/workspace/details-grid";
import { StatGrid } from "@/components/workspace/stat-grid";
import { translateKey } from "@/lib/dictionaries";
import { integrationIsConfigured, setupKeyByIntegration } from "@/lib/integrations";
import { getServerDictionary } from "@/lib/server-i18n";

export default async function AdminAiSettingsPage() {
  await requirePermission("settings.manage", "admin");
  const session = await getSession();
  const canManagePlatform = session
    ? hasPermission(session.user as PermissionSubject, "superAdmin.access")
    : false;
  const [t, conversations, modelSetting, cacheStats, publicSetting] = await Promise.all([
    getServerDictionary(),
    prisma.aIConversation.count(),
    prisma.systemSetting.findUnique({ where: { key: "openrouter_model" } }),
    prisma.aICachedAnswer.aggregate({
      _count: { _all: true },
      _sum: { hitCount: true },
    }),
    prisma.systemSetting.findUnique({ where: { key: "public_ai_enabled" } }),
  ]);

  const configured = integrationIsConfigured("openRouter");
  const cachedAnswers = cacheStats._count._all;
  const cacheHits = cacheStats._sum.hitCount ?? 0;
  const publicAiEnabled = (publicSetting?.value ?? "true") !== "false";

  return (
    <div className="space-y-6">
      <PageHeader titleKey="admin.aiSettings" />
      <StatGrid
        items={[
          {
            labelKey: "integrations.openRouter",
            value: configured ? t.integrations.configured : t.integrations.notConfigured,
          },
          { labelKey: "sections.records", value: conversations },
          { labelKey: "admin.cachedAnswers", value: cachedAnswers },
          { labelKey: "admin.cacheHits", value: cacheHits },
          {
            labelKey: "admin.publicAi",
            value: publicAiEnabled ? t.common.enabled : t.common.disabled,
          },
        ]}
      />
      <SectionCard titleKey="integrations.openRouter">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={configured ? "default" : "outline"}>
              {configured ? t.integrations.configured : t.integrations.notConfigured}
            </Badge>
            {!configured && <Badge variant="secondary">{t.public.configurationRequired}</Badge>}
          </div>
          {!configured && <p className="text-sm text-muted-foreground">{t.errors.aiNotConfigured}</p>}
          <DetailsGrid
            items={[
              {
                labelKey: "integrations.setupInstructions",
                value: translateKey(t, setupKeyByIntegration.openRouter) ?? setupKeyByIntegration.openRouter,
              },
              { labelKey: "forms.code", value: modelSetting?.value ?? "—" },
            ]}
          />
        </div>
      </SectionCard>

      {canManagePlatform ? (
        <SectionCard titleKey="admin.publicAi">
          <div className="space-y-3">
            <AdminForm
              action={saveSetting}
              submitKey="common.save"
              hiddenFields={[{ name: "key", value: "public_ai_enabled" }]}
              fields={[
                {
                  name: "value",
                  labelKey: "admin.publicAi",
                  defaultValue: publicAiEnabled ? "true" : "false",
                  options: [
                    { value: "true", labelKey: "common.enabled" },
                    { value: "false", labelKey: "common.disabled" },
                  ],
                },
              ]}
            />
            <p className="max-w-xl text-xs leading-5 text-muted-foreground">
              {translateKey(t, "admin.publicAiHint")}
            </p>
          </div>
        </SectionCard>
      ) : null}

      {canManagePlatform ? (
        <SectionCard titleKey="admin.aiCache">
          <div className="space-y-4">
            <p className="max-w-xl text-sm leading-6 text-muted-foreground">
              {translateKey(t, "admin.aiCacheHint")}
            </p>
            <details className="rounded-xl border border-border p-3">
              <summary className="cursor-pointer text-sm font-semibold text-destructive">
                {translateKey(t, "admin.clearCache")}
              </summary>
              <form action={clearAiCache} className="mt-3 space-y-3">
                <p className="text-xs leading-5 text-muted-foreground">
                  {translateKey(t, "admin.clearCacheHint")}
                </p>
                <Button type="submit" variant="destructive" size="sm">
                  {translateKey(t, "admin.clearCache")}
                </Button>
              </form>
            </details>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}
