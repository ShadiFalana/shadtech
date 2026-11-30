import type { AppRole, Permission } from "@/lib/permissions";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type RoleMatrixProps = {
  roles: AppRole[];
  permissions: Permission[];
  permissionsByRole: Record<AppRole, Permission[]>;
  roleBoundPermissions: Permission[];
  overridablePermissions: Permission[];
  viewerPermissions: Permission[];
};

const roleOrder: AppRole[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "SUPPORT_AGENT",
  "CONTENT_MANAGER",
  "CUSTOMER",
];

/** Documented relationships implied by the built-in role baselines. */
const dependencyHints: Partial<Record<Permission, Permission[]>> = {
  "superAdmin.access": ["admin.access"],
  "tenants.manage": ["superAdmin.access"],
  "users.manage": ["admin.access"],
  "tickets.manage": ["tickets.view"],
  "content.manage": ["portal.access"],
  "assets.manage": ["portal.access"],
  "reports.view": ["portal.access"],
};

export async function RoleMatrix({
  roles,
  permissions,
  permissionsByRole,
  roleBoundPermissions,
  overridablePermissions,
  viewerPermissions,
}: RoleMatrixProps) {
  // The matrix reads role baselines itself, so access is re-checked here too.
  await requireControlCenterPermission("users.manage");

  const t = await getServerDictionary();
  const roleLabels = t.roles as Record<string, string>;
  const permissionLabels = t.permissions as Record<string, string>;
  const orderedRoles = roleOrder.filter((role) => roles.includes(role));
  const roleBound = new Set<Permission>(roleBoundPermissions);
  const overridable = new Set<Permission>(overridablePermissions);
  const viewer = new Set<Permission>(viewerPermissions);

  const cellClass = "border-b border-border px-2 py-2 text-center text-xs dark:border-white/10";

  return (
    <div className="space-y-6">
      <Card className="border-border shadow-sm dark:border-white/10">
        <CardHeader>
          <CardTitle className="text-base">{t.superAdmin.roleCatalog}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {orderedRoles.map((role) => roleLabels[role] ?? role).join(" › ")}
          </p>
          <p className="text-xs text-muted-foreground">
            {t.superAdmin.roleCatalog}: {t.superAdmin.noPermissionToChange}
          </p>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2">
            {orderedRoles.map((role, index) => (
              <li
                key={role}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 text-sm dark:border-white/10"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted-foreground">{index + 1}</span>
                  <Badge variant="outline">{roleLabels[role] ?? role}</Badge>
                </div>
                <span className="text-xs text-muted-foreground">
                  {permissionsByRole[role].length} {t.admin.permissions}
                </span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      <Card className="border-border shadow-sm dark:border-white/10">
        <CardHeader>
          <CardTitle className="text-base">{t.superAdmin.permissionMatrix}</CardTitle>
          <p className="text-xs text-muted-foreground">{t.admin.permissionOverrideHint}</p>
          <p className="text-xs text-muted-foreground">
            {t.superAdmin.architectureBlocked}: {t.superAdmin.noPermissionToChange}
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-border dark:border-white/10">
                  <th className="px-2 py-2 text-start text-xs font-medium">
                    {t.admin.permissions}
                  </th>
                  {orderedRoles.map((role) => (
                    <th key={role} className={cellClass}>
                      {roleLabels[role] ?? role}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {permissions.map((permission) => {
                  const dependencies = dependencyHints[permission] ?? [];
                  return (
                    <tr key={permission} className="border-b border-border last:border-0 dark:border-white/10">
                      <td className="px-2 py-2 align-top">
                        <div className="space-y-1">
                          <code dir="ltr" className="text-xs">
                            {permissionLabels[permission] ?? permission}
                          </code>
                          <div className="flex flex-wrap items-center gap-1">
                            {roleBound.has(permission) && (
                              <Badge
                                variant="secondary"
                                title={t.superAdmin.noPermissionToChange}
                              >
                                {t.superAdmin.protectedPermissions}
                              </Badge>
                            )}
                            {overridable.has(permission) && (
                              <Badge variant="outline">
                                {t.admin.grant} / {t.admin.revoke}
                              </Badge>
                            )}
                            {viewer.has(permission) && (
                              <Badge
                                variant="default"
                                title={t.superAdmin.effectivePermissions}
                              >
                                {t.common.yes}
                              </Badge>
                            )}
                          </div>
                          {dependencies.length > 0 && (
                            <p className="text-xs text-muted-foreground">
                              {t.common.required}: {dependencies.map((dependency) => permissionLabels[dependency] ?? dependency).join(", ")}
                            </p>
                          )}
                        </div>
                      </td>
                      {orderedRoles.map((role) => {
                        const granted = permissionsByRole[role].includes(permission);
                        return (
                          <td key={role} className={cellClass}>
                            <span className={granted ? "font-medium text-[#a95610]" : "text-muted-foreground"}>
                              {granted ? t.common.yes : t.common.no}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border shadow-sm dark:border-white/10">
        <CardHeader>
          <CardTitle className="text-base">{t.superAdmin.protectedPermissions}</CardTitle>
          <p className="text-xs text-muted-foreground">
            {t.superAdmin.architectureBlocked}: {t.superAdmin.noPermissionToChange}
          </p>
        </CardHeader>
        <CardContent>
          {roleBoundPermissions.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.common.noData}</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {roleBoundPermissions.map((permission) => (
                <div
                  key={permission}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-2 dark:border-white/10"
                >
                  <code dir="ltr" className="text-xs">
                    {permissionLabels[permission] ?? permission}
                  </code>
                  <Badge variant="secondary" title={t.superAdmin.noPermissionToChange}>
                    {t.superAdmin.protectedPermissions}
                  </Badge>
                </div>
              ))}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            {t.superAdmin.maxSafeMode} {t.superAdmin.noPermissionToChange}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
