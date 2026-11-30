import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { headers } from "next/headers";
import { cache } from "react";
import { redirect } from "next/navigation";
import {
  hasPermission,
  isActiveUserStatus,
  normaliseRole,
  roleSetAllows,
  type Permission,
  type PermissionSubject,
} from "@/lib/permissions";

type LoginType = "customer" | "admin" | "staff";

/**
 * Role sets used by mutation guards are also mapped to the overridable
 * permission whose baseline holder set is identical. The permission is a
 * secondary revocation gate only; role membership is always checked first so a
 * per-user grant can never substitute for a role.
 */
const ROLE_SET_GATES: Record<string, Permission> = {
  "ADMIN,SUPER_ADMIN": "settings.manage",
  "ADMIN,CONTENT_MANAGER,SUPER_ADMIN": "content.manage",
  "ADMIN,SUPER_ADMIN,SUPPORT_AGENT": "support.access",
  SUPER_ADMIN: "superAdmin.access",
};

function gateForRoleSet(roles: string[]): Permission | null {
  const key = [...new Set(roles.map(normaliseRole))].sort().join(",");
  return ROLE_SET_GATES[key] ?? null;
}

/**
 * Dedupe the authoritative account read within a single request/render pass.
 * Authorization still re-reads the row once per request; only duplicate calls
 * inside that request share the result.
 */
const getAuthoritativeAccount = cache(async (userId: string) =>
  prisma.user.findUnique({
    where: { id: userId },
    select: {
      role: true,
      status: true,
      grantedPermissions: true,
      revokedPermissions: true,
    },
  }),
);

const getCustomerProfileForUser = cache(async (userId: string) =>
  prisma.customerProfile.findUnique({ where: { userId } }),
);

/**
 * Every request re-reads the authoritative account row instead of trusting the
 * role snapshot embedded in the session cookie. Suspended accounts lose access
 * immediately, and per-user permission overrides are applied on every check.
 */
/**
 * Deduped per request. Layouts, pages and guards now share one session read
 * instead of repeating auth + account lookups on every navigation.
 */
export const getSession = cache(async function getSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;

  const account = await getAuthoritativeAccount(session.user.id);
  if (!account || !isActiveUserStatus(account.status)) return null;

  return {
    ...session,
    user: {
      ...session.user,
      role: account.role,
      status: account.status,
      grantedPermissions: account.grantedPermissions,
      revokedPermissions: account.revokedPermissions,
    },
  };
});

export async function requireAuth(login: LoginType = "customer") {
  const session = await getSession();
  if (!session) redirect(`/auth/${login}/login`);
  return session!;
}

export async function requireRole(roles: string[], login: LoginType = "customer") {
  const session = await requireAuth(login);
  const role = (session.user as { role?: string }).role;
  if (!roleSetAllows(role, roles)) redirect("/forbidden");

  const gate = gateForRoleSet(roles);
  if (gate && !hasPermission(session.user as PermissionSubject, gate)) {
    redirect("/forbidden");
  }
  return session;
}

export async function requirePermission(permission: Permission, login: LoginType = "customer") {
  const session = await requireAuth(login);
  if (!hasPermission(session.user as PermissionSubject, permission)) redirect("/forbidden");
  return session;
}

export async function requireSuperAdmin(login: LoginType = "admin") {
  const session = await requireAuth(login);
  if (normaliseRole((session.user as { role?: string }).role) !== "SUPER_ADMIN") {
    redirect("/forbidden");
  }
  return session;
}

export async function requireCustomerProfile() {
  const session = await requireAuth("customer");
  if (normaliseRole((session.user as { role?: string }).role) !== "CUSTOMER") {
    redirect("/forbidden");
  }
  const profile = await getCustomerProfileForUser(session.user.id);
  if (!profile) redirect("/forbidden");
  return { session, profile };
}
