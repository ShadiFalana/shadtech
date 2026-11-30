import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DetailsGrid } from "@/components/workspace/details-grid";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { configuredIntegrationCount } from "@/lib/integrations";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

export default async function SuperAdminSystemHealthPage() {
  await requireControlCenterPermission("settings.manage");
  const t = await getServerDictionary();

  let databaseConnected = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    databaseConnected = true;
  } catch {
    databaseConnected = false;
  }

  const [activeUsers, suspendedUsers, activeSessions, auditLogCount] = await Promise.all([
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.session.count({ where: { expiresAt: { gt: new Date() }, user: { status: "ACTIVE" } } }),
    prisma.auditLog.count(),
  ]);

  const environment = process.env.NODE_ENV || "—";

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.systemHealth" descriptionKey="public.statusDescription" />

      <SectionCard titleKey="system.healthTitle" descriptionKey="superAdmin.databaseStatus">
        <DetailsGrid
          items={[
            {
              labelKey: "system.database",
              value: databaseConnected ? t.system.connected : t.system.disconnected,
            },
            { labelKey: "system.environment", value: environment },
            { labelKey: "system.integrationCount", value: configuredIntegrationCount() },
          ]}
        />
      </SectionCard>

      <StatGrid
        items={[
          { labelKey: "superAdmin.activeUsers", value: activeUsers },
          { labelKey: "superAdmin.suspendedUsers", value: suspendedUsers },
          { labelKey: "superAdmin.sessionCount", value: activeSessions },
          { labelKey: "superAdmin.auditLogs", value: auditLogCount },
        ]}
      />

      <Button nativeButton={false} render={<Link href="/super-admin/integrations" />}>
        {t.actions.reviewConfiguration}
      </Button>
    </div>
  );
}
