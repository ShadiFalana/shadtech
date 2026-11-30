export type AppRole =
  | "SUPER_ADMIN"
  | "ADMIN"
  | "SUPPORT_AGENT"
  | "CONTENT_MANAGER"
  | "CUSTOMER";

export type Permission =
  | "portal.access"
  | "support.access"
  | "admin.access"
  | "superAdmin.access"
  | "tickets.view"
  | "tickets.manage"
  | "customers.view"
  | "content.manage"
  | "assets.manage"
  | "reports.view"
  | "settings.manage"
  | "users.manage"
  | "tenants.manage"
  | "audit.view";

export const allPermissions: Permission[] = [
  "portal.access",
  "support.access",
  "admin.access",
  "superAdmin.access",
  "tickets.view",
  "tickets.manage",
  "customers.view",
  "content.manage",
  "assets.manage",
  "reports.view",
  "settings.manage",
  "users.manage",
  "tenants.manage",
  "audit.view",
];

export const permissionsByRole: Record<AppRole, Permission[]> = {
  // SUPER_ADMIN is the only role that holds platform-level permissions such as
  // `superAdmin.access` and `tenants.manage`. ADMIN must never inherit them.
  SUPER_ADMIN: allPermissions,
  ADMIN: allPermissions.filter(
    (permission) =>
      permission !== "tenants.manage" && permission !== "superAdmin.access",
  ),
  SUPPORT_AGENT: [
    "portal.access",
    "support.access",
    "tickets.view",
    "tickets.manage",
    "customers.view",
    "assets.manage",
    "reports.view",
  ],
  CONTENT_MANAGER: ["portal.access", "admin.access", "content.manage", "reports.view"],
  CUSTOMER: ["portal.access", "tickets.view"],
};

export const staffRoles: AppRole[] = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT", "CONTENT_MANAGER"];
export const supportRoles: AppRole[] = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"];
export const adminRoles: AppRole[] = ["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"];
export const superAdminRoles: AppRole[] = ["SUPER_ADMIN"];

/**
 * Permissions that grant access to global staff consoles or customer-owned
 * records outside the signed-in customer's own profile. A CUSTOMER must never
 * receive these through a per-user grant.
 */
export const staffConsolePermissions: Permission[] = [
  "admin.access",
  "support.access",
  "tickets.manage",
  "customers.view",
  "content.manage",
  "assets.manage",
  "reports.view",
  "settings.manage",
  "audit.view",
];

export function normaliseRole(role: string | null | undefined): AppRole {
  return role && role in permissionsByRole ? (role as AppRole) : "CUSTOMER";
}

export function hasRole(role: string | null | undefined, roles: AppRole[]): boolean {
  return roles.includes(normaliseRole(role));
}

/** Strict role-set membership. Overrides can never substitute for a role. */
export function roleSetAllows(role: string | null | undefined, roles: readonly string[]): boolean {
  // Unknown roles do not satisfy a role gate. They still default to CUSTOMER
  // for ordinary permission checks, but must not gain staff role membership.
  if (!role || !(role in permissionsByRole)) return false;
  return roles.some((candidate) => candidate === role);
}

/** Per-user grants must not turn a customer into a global staff principal. */
export function canGrantPermissionToRole(
  role: string | null | undefined,
  permission: Permission,
): boolean {
  if (normaliseRole(role) !== "CUSTOMER") return true;
  return !staffConsolePermissions.includes(permission);
}

export function isActiveUserStatus(status: string | null | undefined): boolean {
  return status === "ACTIVE";
}

/**
 * A role plus optional per-user overrides. `PermissionSubject` is intentionally
 * structural so both Better Auth session users and Prisma rows can be passed.
 */
export type PermissionSubject = {
  role?: string | null;
  grantedPermissions?: readonly string[] | null;
  revokedPermissions?: readonly string[] | null;
};

/**
 * These permissions are bound to the SUPER_ADMIN role itself. Per-user overrides
 * can never grant or revoke them, so an ADMIN can never inherit platform access
 * through a crafted form submission.
 */
export const roleBoundPermissions: Permission[] = [
  "superAdmin.access",
  "tenants.manage",
  "users.manage",
];

export function effectivePermissions(subject: string | PermissionSubject | null | undefined): Permission[] {
  const source: PermissionSubject =
    typeof subject === "string" || subject === null || subject === undefined
      ? { role: subject }
      : subject;

  const base = permissionsByRole[normaliseRole(source.role)];
  const granted = (source.grantedPermissions ?? []).filter(
    (value): value is Permission =>
      (allPermissions as string[]).includes(value) &&
      !roleBoundPermissions.includes(value as Permission) &&
      canGrantPermissionToRole(source.role, value as Permission),
  );
  const revoked = new Set(
    (source.revokedPermissions ?? []).filter(
      (value): value is Permission =>
        (allPermissions as string[]).includes(value) &&
        !roleBoundPermissions.includes(value as Permission),
    ) as Permission[],
  );

  return [...new Set([...base, ...granted])].filter((permission) => !revoked.has(permission));
}

export function hasPermission(
  subject: string | PermissionSubject | null | undefined,
  permission: Permission,
): boolean {
  return effectivePermissions(subject).includes(permission);
}

export const overridablePermissions: Permission[] = allPermissions.filter(
  (permission) => !roleBoundPermissions.includes(permission),
);

export function canSuspendSuperAdmin(
  activeSuperAdminCount: number,
  targetRole: string | null | undefined,
): boolean {
  if (normaliseRole(targetRole) !== "SUPER_ADMIN") return true;
  return activeSuperAdminCount > 1;
}

export function isOverridablePermission(value: unknown): value is Permission {
  return (
    typeof value === "string" &&
    (allPermissions as string[]).includes(value) &&
    !roleBoundPermissions.includes(value as Permission)
  );
}

/**
 * Pure authorization predicate for changing an existing account's role.
 *
 * A non-super-admin actor may manage ordinary accounts but may never modify an
 * account that is currently a SUPER_ADMIN. Kept pure so it can be unit-tested
 * without a database or request context.
 */
export function canModifySuperAdminTarget(
  actorRole: string | null | undefined,
  targetRole: string | null | undefined,
): boolean {
  if (targetRole !== "SUPER_ADMIN") return true;
  return normaliseRole(actorRole) === "SUPER_ADMIN";
}

export function dashboardForRole(role: string | null | undefined): string {
  switch (normaliseRole(role)) {
    case "SUPER_ADMIN":
      return "/super-admin";
    case "ADMIN":
      return "/admin";
    case "SUPPORT_AGENT":
      return "/support";
    case "CONTENT_MANAGER":
      return "/admin/blog";
    default:
      return "/dashboard";
  }
}

export function canAccessLogin(role: string | null | undefined, login: "customer" | "admin" | "staff"): boolean {
  const normalised = normaliseRole(role);
  if (login === "customer") return normalised === "CUSTOMER";
  if (login === "admin") return adminRoles.includes(normalised);
  return hasRole(normalised, ["SUPPORT_AGENT", "ADMIN", "SUPER_ADMIN"]);
}
