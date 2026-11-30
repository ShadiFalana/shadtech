import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ActivityTimeline } from "@/components/super-admin/activity-timeline";
import { hasPermission } from "@/lib/permissions";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { MiniChart } from "@/components/workspace/mini-chart";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { configuredIntegrationCount } from "@/lib/integrations";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireControlCenterAccess } from "@/lib/super-admin";

const staffRoles = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT", "CONTENT_MANAGER"] as const;
const adminRoles = ["ADMIN", "SUPER_ADMIN"] as const;

async function isDatabaseConnected() {
  try {
    const rows = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 AS ok`;
    return rows.length === 1 && Number(rows[0]?.ok) === 1;
  } catch {
    return false;
  }
}

export default async function SuperAdminOverviewPage() {
  const session = await requireControlCenterAccess();
  const t = await getServerDictionary();
  const canAccessAdmin = hasPermission(
    session.user as Parameters<typeof hasPermission>[0],
    "admin.access",
  );

  const now = new Date();
  const thirtyDaysAgo = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 29),
  );

  const [
    organizations,
    activeOrganizations,
    demoOrganizations,
    usersByRole,
    activeUsers,
    suspendedUsers,
    newRegistrations,
    tickets,
    openTickets,
    resolvedTickets,
    pendingTickets,
    subscriptions,
    activeSubscriptions,
    services,
    auditEvents,
    databaseConnected,
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.organization.count({ where: { isActive: true } }),
    prisma.organization.count({ where: { id: { startsWith: "demo_" } } }),
    prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.user.count({ where: { createdAt: { gte: thirtyDaysAgo } } }),
    prisma.supportTicket.count(),
    prisma.supportTicket.count({
      where: { status: { in: ["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER"] } },
    }),
    prisma.supportTicket.count({ where: { status: "RESOLVED" } }),
    prisma.supportTicket.count({ where: { status: "WAITING_FOR_CUSTOMER" } }),
    prisma.subscription.count(),
    prisma.subscription.count({ where: { status: "ACTIVE" } }),
    prisma.service.count({ where: { isActive: true } }),
    prisma.auditLog.count(),
    isDatabaseConnected(),
  ]);

  const roleTotal = (roles: readonly string[]) =>
    usersByRole
      .filter((row) => roles.includes(String(row.role)))
      .reduce((sum, row) => sum + row._count._all, 0);

  const totalUsers = usersByRole.reduce((sum, row) => sum + row._count._all, 0);
  const customerCount = roleTotal(["CUSTOMER"]);
  const staffCount = roleTotal(staffRoles);
  const adminCount = roleTotal(adminRoles);
  const integrationCount = configuredIntegrationCount();

  const roleChart = usersByRole
    .map((row) => ({ label: row.role, value: row._count._all }))
    .sort((a, b) => b.value - a.value);

  const quickLinks = [
    { href: "/super-admin/tenants", label: t.superAdmin.tenants },
    { href: "/super-admin/users", label: t.superAdmin.platformUsers },
    { href: "/super-admin/plans", label: t.superAdmin.plans },
    { href: "/super-admin/subscriptions", label: t.superAdmin.subscriptions },
    { href: "/super-admin/integrations", label: t.superAdmin.integrations },
    { href: "/super-admin/usage", label: t.superAdmin.usage },
    { href: "/super-admin/reports", label: t.superAdmin.reportsAnalytics },
    { href: "/super-admin/audit", label: t.superAdmin.auditLogs },
    { href: "/super-admin/settings", label: t.superAdmin.platformSettings },
    ...(canAccessAdmin ? [{ href: "/admin", label: t.nav.admin }] : []),
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.dashboard" />

      {demoOrganizations > 0 && <DemoNotice />}

      <StatGrid
        items={[
          {
            labelKey: "superAdmin.tenants",
            value: organizations,
            hint: `${activeOrganizations} ${t.common.active}`,
          },
          {
            labelKey: "superAdmin.platformUsers",
            value: totalUsers,
            hint: `${activeUsers} ${t.superAdmin.activeUsers} · ${suspendedUsers} ${t.superAdmin.suspendedUsers}`,
          },
          {
            labelKey: "admin.tickets",
            value: tickets,
            hint: `${openTickets} ${t.admin.openTickets}`,
          },
          {
            labelKey: "superAdmin.subscriptions",
            value: subscriptions,
            hint: `${activeSubscriptions} ${t.common.active}`,
          },
          { labelKey: "system.integrationCount", value: integrationCount },
          {
            labelKey: "superAdmin.newRegistrations",
            value: newRegistrations,
            hint: t.superAdmin.newRegistrations,
          },
          { labelKey: "superAdmin.customers", value: customerCount },
          { labelKey: "superAdmin.staff", value: staffCount },
          { labelKey: "superAdmin.totalAdmins", value: adminCount },
          {
            labelKey: "superAdmin.openTickets",
            value: openTickets,
            hint: `${pendingTickets} ${t.superAdmin.pendingTickets}`,
          },
          { labelKey: "superAdmin.resolvedTickets", value: resolvedTickets },
          { labelKey: "superAdmin.totalServices", value: services },
          {
            labelKey: "superAdmin.recentAdminActions",
            value: auditEvents,
            hint: t.superAdmin.auditedActionsOnly,
          },
          {
            labelKey: "superAdmin.databaseStatus",
            value: databaseConnected ? t.system.connected : t.system.disconnected,
            hint: `${t.system.database} · SELECT 1`,
          },
        ]}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <MiniChart titleKey="admin.roles" data={roleChart} />
        <SectionCard titleKey="sections.quickActions">
          <div className="flex flex-wrap gap-2">
            {quickLinks.map((link) => (
              <Button nativeButton={false} key={link.href} variant="outline" render={<Link href={link.href} />}>
                {link.label}
              </Button>
            ))}
          </div>
        </SectionCard>
      </div>

      <SectionCard
        titleKey="superAdmin.recentAdminActions"
        descriptionKey="superAdmin.auditedActionsOnly"
      >
        <ActivityTimeline limit={8} />
      </SectionCard>
    </div>
  );
}
