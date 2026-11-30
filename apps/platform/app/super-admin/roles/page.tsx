import { EffectivePermissionsPanel } from "@/components/super-admin/effective-permissions-panel";
import { PermissionAssignmentForm } from "@/components/super-admin/permission-assignment-form";
import { RoleComparison } from "@/components/super-admin/role-comparison";
import { RoleMatrix } from "@/components/super-admin/role-matrix";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import {
  allPermissions,
  effectivePermissions,
  normaliseRole,
  overridablePermissions,
  permissionsByRole,
  roleBoundPermissions,
  staffRoles,
  type PermissionSubject,
} from "@/lib/permissions";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

function firstValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function SuperAdminRolesPage({
  searchParams,
}: {
  searchParams: Promise<{ userId?: string | string[] }>;
}) {
  const session = await requireControlCenterPermission("users.manage");
  const { userId } = await searchParams;
  const targetId = firstValue(userId);
  const viewerPermissions = effectivePermissions(session.user as PermissionSubject);
  const t = await getServerDictionary();
  const canAssign = normaliseRole((session.user as { role?: string }).role) === "SUPER_ADMIN";

  const target = targetId
    ? await prisma.user.findUnique({
        where: { id: targetId },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          grantedPermissions: true,
          revokedPermissions: true,
        },
      })
    : null;

  const assignmentPanel = !targetId ? (
    <div className="space-y-1">
      <p className="text-sm text-muted-foreground">{t.superAdmin.unavailable}</p>
      <p dir="ltr" className="text-xs text-muted-foreground">
        ?userId=
      </p>
    </div>
  ) : !target ? (
    <p className="text-sm text-muted-foreground">{t.empty.search}</p>
  ) : !canAssign ? (
    <p className="text-sm text-muted-foreground">{t.admin.permissionOverrideDenied}</p>
  ) : target.id === session.user.id ? (
    <p className="text-sm text-muted-foreground">{t.admin.cannotModifySelf}</p>
  ) : (
    <PermissionAssignmentForm
      key={`${target.id}:${target.grantedPermissions.join(",")}:${target.revokedPermissions.join(",")}`}
      userId={target.id}
      granted={target.grantedPermissions}
      revoked={target.revokedPermissions}
    />
  );

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.rolesPermissions" descriptionKey="superAdmin.roleCatalog" />
      <RoleMatrix
        roles={staffRoles}
        permissions={allPermissions}
        permissionsByRole={permissionsByRole}
        roleBoundPermissions={roleBoundPermissions}
        overridablePermissions={overridablePermissions}
        viewerPermissions={viewerPermissions}
      />
      <RoleComparison
        roles={staffRoles}
        permissions={allPermissions}
        permissionsByRole={permissionsByRole}
        roleBoundPermissions={roleBoundPermissions}
      />
      <SectionCard titleKey="superAdmin.editPermissions" descriptionKey="admin.permissionOverrideHint">
        {target && (
          <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
            <span>{target.name ?? target.email}</span>
            <span dir="ltr" className="text-xs text-muted-foreground">
              {target.email}
            </span>
          </div>
        )}
        {assignmentPanel}
      </SectionCard>
      <SectionCard
        titleKey="superAdmin.effectivePermissions"
        descriptionKey="admin.permissionOverrideHint"
      >
        <EffectivePermissionsPanel userId={targetId} />
      </SectionCard>
    </div>
  );
}
