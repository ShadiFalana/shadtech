"use server";

import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { canAccessLogin, dashboardForRole, normaliseRole } from "@/lib/permissions";
import { getSession } from "@/lib/session";

type LoginType = "customer" | "admin" | "staff";

export async function completeLoginAction(expected: LoginType) {
  const session = await getSession();
  if (!session) return { ok: false as const, error: "unauthorized" as const };

  const role = (session.user as { role?: string }).role;
  if (!canAccessLogin(role, expected)) {
    // Never leave a valid session behind when the portal rejects the role.
    // Better Auth signOut revokes only the current session, so other devices
    // belonging to the same user remain independent.
    try {
      await auth.api.signOut({ headers: await headers() });
    } catch {
      // The client also signs out as a fallback; the portal remains blocked.
    }
    return { ok: false as const, error: "roleMismatch" as const };
  }

  return { ok: true as const, redirectTo: dashboardForRole(normaliseRole(role)), role: normaliseRole(role) };
}

export async function dashboardAfterAuthAction() {
  const session = await getSession();
  if (!session) return { ok: false as const };
  const role = normaliseRole((session.user as { role?: string }).role);
  return { ok: true as const, redirectTo: dashboardForRole(role), role };
}
