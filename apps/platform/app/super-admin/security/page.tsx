import Link from "next/link";
import { SecuritySessionList } from "@/components/super-admin/security-session-list";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterAccess } from "@/lib/super-admin";

type AuthRule = { window?: number; max?: number };

/** Non-secret subset of the Better Auth configuration used for this overview. */
type AuthConfigOverview = {
  rateLimit?: {
    enabled?: boolean;
    window?: number;
    max?: number;
    customRules?: Record<string, AuthRule | false | undefined>;
  };
  session?: { expiresIn?: number; updateAge?: number };
  emailAndPassword?: {
    minPasswordLength?: number;
    maxPasswordLength?: number;
    revokeSessionsOnPasswordReset?: boolean;
  };
  plugins?: Array<{ id?: string }>;
};

type AuditEventRow = {
  id: string;
  createdAt: Date;
  action: string;
  entity: string | null;
  entityId: string | null;
  ipAddress: string | null;
  actorName: string | null;
  actorEmail: string | null;
};

type ConfigRow = {
  key: string;
  setting: string;
  value: string;
};

function toEventRows(
  rows: Array<{
    id: string;
    createdAt: Date;
    action: string;
    entity: string | null;
    entityId: string | null;
    ipAddress: string | null;
    actor: { name: string | null; email: string } | null;
  }>,
): AuditEventRow[] {
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt,
    action: row.action,
    entity: row.entity,
    entityId: row.entityId,
    ipAddress: row.ipAddress,
    actorName: row.actor?.name ?? null,
    actorEmail: row.actor?.email ?? null,
  }));
}

export default async function SuperAdminSecurityPage() {
  await requireControlCenterAccess();
  const t = await getServerDictionary();
  const locale = await getServerLocale();
  const now = new Date();

  function formatDays(seconds: number | undefined) {
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds <= 0) return "—";
    const days = Math.round((seconds / 86_400) * 10) / 10;
    return `${days} ${days === 1 ? t.superAdmin.day : t.superAdmin.days}`;
  }

  function formatRate(rule: AuthRule | undefined) {
    if (typeof rule?.window !== "number" || typeof rule.max !== "number") return "—";
    return `${rule.max} / ${rule.window}${t.superAdmin.secondsSuffix}`;
  }

  const [
    activeSessions,
    twoFactorUsers,
    suspendedUsers,
    aiRateLimitRows,
    authEvents,
    adminActions,
    failedLogins,
    suspiciousEvents,
  ] = await Promise.all([
    prisma.session.count({ where: { expiresAt: { gt: now }, user: { status: "ACTIVE" } } }),
    prisma.user.count({ where: { twoFactorEnabled: true } }),
    prisma.user.count({ where: { status: "SUSPENDED" } }),
    prisma.aIRateLimit.count(),
    prisma.auditLog.findMany({
      where: { entity: "auth" },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 8,
      include: { actor: { select: { name: true, email: true } } },
    }),
    prisma.auditLog.findMany({
      where: { NOT: { entity: "auth" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 8,
      include: { actor: { select: { name: true, email: true } } },
    }),
    prisma.auditLog.findMany({
      where: { action: { startsWith: "error:" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 8,
      include: { actor: { select: { name: true, email: true } } },
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [
          { action: { startsWith: "/reset-password" } },
          { action: { startsWith: "/request-password-reset" } },
          { action: { startsWith: "/two-factor" } },
          { action: { contains: "revoke" } },
        ],
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 8,
      include: { actor: { select: { name: true, email: true } } },
    }),
  ]);

  const config = auth.options as unknown as AuthConfigOverview;
  const rateLimitConfig = config.rateLimit;
  const passwordConfig = config.emailAndPassword;
  const signInEntry = Object.entries(rateLimitConfig?.customRules ?? {}).find(([path]) =>
    path.startsWith("/sign-in"),
  );
  const rawSignInRule = signInEntry?.[1];
  const signInRule = rawSignInRule && typeof rawSignInRule === "object" ? rawSignInRule : undefined;
  const twoFactorPluginEnabled = (config.plugins ?? []).some((plugin) => plugin.id === "two-factor");
  const passwordMin = passwordConfig?.minPasswordLength;
  const passwordMax = passwordConfig?.maxPasswordLength;
  const revokeOnPasswordReset = passwordConfig?.revokeSessionsOnPasswordReset;

  const configRows: ConfigRow[] = [
    {
      key: "rateLimit",
      setting: t.superAdmin.rateLimiting,
      value: rateLimitConfig && rateLimitConfig.enabled
        ? `${t.common.enabled}${t.superAdmin.metricSeparator}${formatRate({ window: rateLimitConfig.window, max: rateLimitConfig.max })}`
        : t.common.disabled,
    },
    { key: "signIn", setting: t.superAdmin.signInAttempts, value: formatRate(signInRule) },
    {
      key: "session",
      setting: t.superAdmin.sessionLifetime,
      value: `${t.superAdmin.expires} ${formatDays(config.session?.expiresIn)}${t.superAdmin.metricSeparator}${t.superAdmin.refresh} ${formatDays(config.session?.updateAge)}`,
    },
    {
      key: "password",
      setting: t.superAdmin.passwordLength,
      value:
        typeof passwordMin === "number" && typeof passwordMax === "number"
          ? `${passwordMin}–${passwordMax}`
          : "—",
    },
    {
      key: "passwordReset",
      setting: t.superAdmin.revokeSessionsOnPasswordReset,
      value:
        revokeOnPasswordReset === undefined
          ? "—"
          : revokeOnPasswordReset
            ? t.common.yes
            : t.common.no,
    },
    {
      key: "twoFactor",
      setting: t.auth.twoFactorTitle,
      value: twoFactorPluginEnabled ? t.common.enabled : t.common.disabled,
    },
  ];

  const eventColumns: Column<AuditEventRow>[] = [
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => <span className="whitespace-nowrap text-xs">{formatDateTime(row.createdAt, locale)}</span>,
    },
    {
      key: "actor",
      headerKey: "superAdmin.actor",
      cell: (row) => (
        <div className="space-y-1">
          <span>{row.actorName ?? row.actorEmail ?? "—"}</span>
          {row.actorEmail && (
            <p className="text-xs text-muted-foreground" dir="ltr">
              {row.actorEmail}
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
      key: "entity",
      headerKey: "superAdmin.entity",
      cell: (row) => (
        <div className="text-xs">
          <p>{row.entity ?? "—"}</p>
          {row.entityId && <p className="text-muted-foreground">{row.entityId}</p>}
        </div>
      ),
    },
    {
      key: "ipAddress",
      headerKey: "superAdmin.ipAddress",
      cell: (row) => (
        <code className="text-xs" dir="ltr">
          {row.ipAddress ?? "—"}
        </code>
      ),
    },
  ];

  const configColumns: Column<ConfigRow>[] = [
    {
      key: "setting",
      headerKey: "forms.name",
      cell: (row) => <span className="font-medium">{row.setting}</span>,
    },
    {
      key: "value",
      headerKey: "forms.value",
      cell: (row) => <span className="text-xs">{row.value}</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.securityCenter" descriptionKey="sections.overview" />

      <StatGrid
        items={[
          { labelKey: "superAdmin.sessionCount", value: activeSessions },
          { labelKey: "auth.twoFactorTitle", value: twoFactorUsers },
          { labelKey: "superAdmin.suspendedUsers", value: suspendedUsers },
          {
            labelKey: "superAdmin.rateLimitEvents",
            value: aiRateLimitRows,
            hint: t.superAdmin.aiRateLimitRows,
          },
        ]}
      />

      <SectionCard titleKey="sections.configuration">
        <DataTable rows={configRows} columns={configColumns} ariaLabel={t.sections.configuration} />
      </SectionCard>

      <SecuritySessionList />

      <SectionCard titleKey="superAdmin.securityEvents" descriptionKey="superAdmin.auditedActionsOnly">
        <DataTable
          rows={toEventRows(authEvents)}
          columns={eventColumns}
          emptyKey="superAdmin.noEvents"
          ariaLabel={t.superAdmin.securityEvents}
        />
      </SectionCard>

      <SectionCard titleKey="superAdmin.failedLogins" descriptionKey="superAdmin.auditedActionsOnly">
        <DataTable
          rows={toEventRows(failedLogins)}
          columns={eventColumns}
          emptyKey="superAdmin.noEvents"
          ariaLabel={t.superAdmin.failedLogins}
        />
      </SectionCard>

      <SectionCard titleKey="superAdmin.suspiciousActivity" descriptionKey="sections.history">
        <DataTable
          rows={toEventRows(suspiciousEvents)}
          columns={eventColumns}
          emptyKey="superAdmin.noEvents"
          ariaLabel={t.superAdmin.suspiciousActivity}
        />
      </SectionCard>

      <SectionCard titleKey="superAdmin.recentAdminActions" descriptionKey="sections.history">
        <DataTable
          rows={toEventRows(adminActions)}
          columns={eventColumns}
          emptyKey="superAdmin.noEvents"
          ariaLabel={t.superAdmin.recentAdminActions}
        />
      </SectionCard>

      <SectionCard titleKey="sections.quickActions">
        <div className="flex flex-wrap gap-2">
          <Button nativeButton={false} render={<Link href="/super-admin/users" />} variant="outline">
            {t.superAdmin.platformUsers}
          </Button>
          <Button nativeButton={false} render={<Link href="/super-admin/audit" />} variant="outline">
            {t.superAdmin.auditLogs}
          </Button>
        </div>
      </SectionCard>
    </div>
  );
}
