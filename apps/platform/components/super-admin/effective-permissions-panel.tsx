import { Badge } from "@/components/ui/badge";
import { prisma } from "@/lib/db";
import {
  effectivePermissions,
  isOverridablePermission,
  normaliseRole,
  permissionsByRole,
  roleBoundPermissions,
  type Permission,
} from "@/lib/permissions";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

type EffectivePermissionsPanelProps = {
  userId?: string | null;
};

export async function EffectivePermissionsPanel({ userId }: EffectivePermissionsPanelProps) {
  // The panel is only rendered on gated pages, but read access is re-checked
  // here so moving the component cannot expose another account's overrides.
  await requireControlCenterPermission("users.manage");
  const t = await getServerDictionary();
  const permissionLabels = t.permissions as Record<string, string>;

  if (!userId) {
    return (
      <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{t.superAdmin.unavailable}</p>
        <p dir="ltr" className="text-xs text-muted-foreground">
          ?userId=
        </p>
      </div>
    );
  }

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      grantedPermissions: true,
      revokedPermissions: true,
    },
  });
  if (!target) {
    return <p className="text-sm text-muted-foreground">{t.empty.search}</p>;
  }

  const effective = effectivePermissions(target);
  const effectiveSet = new Set<Permission>(effective);
  const base = new Set<Permission>(permissionsByRole[normaliseRole(target.role)]);
  const grantedOverrides = new Set<Permission>(
    target.grantedPermissions.filter(
      (permission): permission is Permission =>
        isOverridablePermission(permission) &&
        !base.has(permission) &&
        effectiveSet.has(permission),
    ),
  );
  const revokedOverrides = target.revokedPermissions.filter(
    (permission): permission is Permission => isOverridablePermission(permission),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span>{target.name ?? target.email}</span>
        <span dir="ltr" className="text-xs text-muted-foreground">
          {target.email}
        </span>
        <Badge variant="outline">{t.roles[normaliseRole(target.role)]}</Badge>
        <Badge variant={target.status === "ACTIVE" ? "default" : "destructive"}>
          {target.status === "ACTIVE" ? t.admin.active : t.admin.suspended}
        </Badge>
      </div>

      <p className="text-xs text-muted-foreground">{t.admin.permissionOverrideHint}</p>

      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t.superAdmin.protectedPermissions}
        </p>
        <div className="flex flex-wrap gap-1">
          {roleBoundPermissions.map((permission) => (
            <Badge
              key={permission}
              variant="secondary"
              title={t.superAdmin.noPermissionToChange}
            >
              {permissionLabels[permission] ?? permission}
            </Badge>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          {t.superAdmin.architectureBlocked}: {t.superAdmin.noPermissionToChange}
        </p>
      </div>

      {effective.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.common.noData}</p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2">
          {effective.map((permission) => {
            const fromOverride = grantedOverrides.has(permission);
            return (
              <li
                key={permission}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-2.5 dark:border-white/10"
              >
                <div className="space-y-0.5">
                  <p className="text-sm">{permissionLabels[permission] ?? permission}</p>
                  <code dir="ltr" className="text-xs text-muted-foreground">
                    {permission}
                  </code>
                </div>
                <Badge variant={fromOverride ? "secondary" : "outline"}>
                  {fromOverride ? t.superAdmin.assignPermission : t.forms.role}
                </Badge>
              </li>
            );
          })}
        </ul>
      )}

      {revokedOverrides.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t.superAdmin.revokePermission}
          </p>
          <div className="flex flex-wrap gap-1">
            {revokedOverrides.map((permission) => (
              <Badge key={permission} variant="destructive">
                {permissionLabels[permission] ?? permission}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
