import "server-only";

import type { Permission } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";

/**
 * Every Control Center route and action must call this itself.
 * The proxy only checks cookie presence, and layout inheritance is not a
 * sufficient authorization boundary for a route that may be moved later.
 */
export async function requireControlCenterAccess() {
  return requirePermission("superAdmin.access", "admin");
}

/** Platform access plus a specific permission, both enforced on the server. */
export async function requireControlCenterPermission(permission: Permission) {
  await requireControlCenterAccess();
  return requirePermission(permission, "admin");
}
