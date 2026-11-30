import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  allPermissions,
  effectivePermissions,
  type AppRole,
  type Permission,
} from "@/lib/permissions";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

type RoleComparisonProps = {
  roles: AppRole[];
  permissions: Permission[];
  permissionsByRole: Record<AppRole, Permission[]>;
  roleBoundPermissions: Permission[];
};

const cellClass = "border-b border-border px-2 py-2 text-center text-xs dark:border-white/10";

/**
 * Read-only comparison of the hardcoded role baselines. It deliberately has no
 * mutation controls: role definitions live in code and are not editable here.
 */
export async function RoleComparison({
  roles,
  permissions,
  permissionsByRole,
  roleBoundPermissions,
}: RoleComparisonProps) {
  // This component reads role data itself, so it re-checks access instead of
  // trusting a calling page.
  await requireControlCenterPermission("users.manage");

  const t = await getServerDictionary();
  const roleLabels = t.roles as Record<string, string>;
  const permissionLabels = t.permissions as Record<string, string>;
  const rows = permissions.length > 0 ? permissions : allPermissions;
  const comparedRoles = roles.filter((role, index) => roles.indexOf(role) === index);
  const protectedSet = new Set<Permission>(roleBoundPermissions);
  const effectiveByRole = new Map<AppRole, Set<Permission>>(
    comparedRoles.map((role) => [role, new Set(effectivePermissions({ role }))]),
  );

  if (comparedRoles.length < 2 || rows.length === 0) {
    return (
      <Card className="border-border shadow-sm dark:border-white/10">
        <CardHeader>
          <CardTitle className="text-base">{t.superAdmin.roleComparison}</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">{t.common.noData}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border shadow-sm dark:border-white/10">
      <CardHeader>
        <CardTitle className="text-base">{t.superAdmin.roleComparison}</CardTitle>
        <p className="text-xs text-muted-foreground">
          {t.superAdmin.architectureBlocked}: {t.superAdmin.noPermissionToChange}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {comparedRoles.map((role) => {
            const count = effectiveByRole.get(role)?.size ?? 0;
            return (
              <div
                key={role}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3 dark:border-white/10"
              >
                <Badge variant="outline">{roleLabels[role] ?? role}</Badge>
                <span className="text-xs text-muted-foreground">
                  {t.superAdmin.available}: {count} · {t.superAdmin.unavailable}: {rows.length - count}
                </span>
              </div>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-border dark:border-white/10">
                <th className="px-2 py-2 text-start text-xs font-medium">{t.admin.permissions}</th>
                {comparedRoles.map((role) => (
                  <th key={role} className={cellClass}>
                    {roleLabels[role] ?? role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((permission) => (
                <tr
                  key={permission}
                  className="border-b border-border last:border-0 dark:border-white/10"
                >
                  <td className="px-2 py-2 align-top">
                    <div className="space-y-1">
                      <code dir="ltr" className="text-xs">
                        {permissionLabels[permission] ?? permission}
                      </code>
                      {protectedSet.has(permission) && (
                        <div>
                          <Badge
                            variant="secondary"
                            title={t.superAdmin.noPermissionToChange}
                          >
                            {t.superAdmin.protectedPermissions}
                          </Badge>
                        </div>
                      )}
                    </div>
                  </td>
                  {comparedRoles.map((role) => {
                    const inherited = permissionsByRole[role].includes(permission);
                    const effective = effectiveByRole.get(role)?.has(permission) ?? false;
                    if (!inherited && !effective) {
                      return (
                        <td key={role} className={cellClass}>
                          <span className="text-muted-foreground">{t.common.no}</span>
                        </td>
                      );
                    }
                    return (
                      <td key={role} className={cellClass}>
                        <div className="flex flex-wrap items-center justify-center gap-1">
                          <Badge variant={inherited ? "default" : "outline"}>
                            {inherited ? t.superAdmin.inheritance : t.common.yes}
                          </Badge>
                          {protectedSet.has(permission) && (
                            <Badge
                              variant="secondary"
                              title={t.superAdmin.noPermissionToChange}
                            >
                              {t.superAdmin.protectedPermissions}
                            </Badge>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>
            {t.superAdmin.inheritance}: {t.admin.permissions}
          </span>
          <span>
            {t.superAdmin.protectedPermissions}: {t.superAdmin.noPermissionToChange}
          </span>
          <span>
            {t.superAdmin.maxSafeMode} {t.superAdmin.noPermissionToChange}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
