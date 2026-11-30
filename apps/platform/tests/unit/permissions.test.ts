import { describe, expect, it } from "vitest";
import {
  canGrantPermissionToRole,
  canModifySuperAdminTarget,
  canSuspendSuperAdmin,
  effectivePermissions,
  hasPermission,
  isOverridablePermission,
  overridablePermissions,
  permissionsByRole,
  roleBoundPermissions,
  roleSetAllows,
  staffConsolePermissions,
} from "@/lib/permissions";

describe("hasPermission", () => {
  it("uses role defaults for known roles", () => {
    expect(hasPermission("SUPER_ADMIN", "superAdmin.access")).toBe(true);
    expect(hasPermission("ADMIN", "admin.access")).toBe(true);
    expect(hasPermission("SUPPORT_AGENT", "tickets.manage")).toBe(true);
    expect(hasPermission("CONTENT_MANAGER", "content.manage")).toBe(true);
    expect(hasPermission("CUSTOMER", "portal.access")).toBe(true);

    expect(hasPermission("CUSTOMER", "admin.access")).toBe(false);
    expect(hasPermission("SUPPORT_AGENT", "settings.manage")).toBe(false);
  });

  it("treats unknown, null, and missing roles as CUSTOMER", () => {
    expect(hasPermission("NOT_A_ROLE", "portal.access")).toBe(true);
    expect(hasPermission(null, "portal.access")).toBe(true);
    expect(hasPermission(undefined, "tickets.view")).toBe(true);
    expect(hasPermission("NOT_A_ROLE", "tickets.manage")).toBe(false);
  });

  it("applies valid per-user grants and revokes", () => {
    const subject = {
      role: "SUPPORT_AGENT",
      grantedPermissions: ["tickets.view", "not.a.permission"],
      revokedPermissions: ["tickets.view", "not.a.permission"],
    };

    expect(effectivePermissions(subject)).toEqual([
      "portal.access",
      "support.access",
      "tickets.manage",
      "customers.view",
      "assets.manage",
      "reports.view",
    ]);
    expect(hasPermission(subject, "tickets.manage")).toBe(true);
    expect(hasPermission(subject, "tickets.view")).toBe(false);
    expect(hasPermission(subject, "admin.access")).toBe(false);
  });
});

describe("role-bound permissions", () => {
  it.each(roleBoundPermissions)("cannot be granted or revoked by overrides: %s", (permission) => {
    expect(overridablePermissions).not.toContain(permission);
    expect(isOverridablePermission(permission)).toBe(false);

    // Role membership still supplies the permission; only user overrides are ignored.
    expect(
      hasPermission(
        { role: "SUPER_ADMIN", grantedPermissions: [], revokedPermissions: [permission] },
        permission,
      ),
    ).toBe(true);

    expect(
      hasPermission({ role: "CUSTOMER", grantedPermissions: [permission] }, permission),
    ).toBe(false);
  });

  it("prevents ADMIN from inheriting superAdmin.access or tenant management", () => {
    expect(permissionsByRole.ADMIN).not.toContain("superAdmin.access");
    expect(permissionsByRole.ADMIN).not.toContain("tenants.manage");

    const forged = {
      role: "ADMIN",
      grantedPermissions: ["superAdmin.access", "tenants.manage"],
      revokedPermissions: [],
    };

    expect(effectivePermissions(forged)).not.toContain("superAdmin.access");
    expect(effectivePermissions(forged)).not.toContain("tenants.manage");
    expect(hasPermission(forged, "superAdmin.access")).toBe(false);
    expect(hasPermission(forged, "tenants.manage")).toBe(false);
    expect(hasPermission(forged, "admin.access")).toBe(true);
  });
});

describe("staff console grant boundary", () => {
  it.each(staffConsolePermissions)(
    "never grants %s to a CUSTOMER through overrides",
    (permission) => {
      expect(canGrantPermissionToRole("CUSTOMER", permission)).toBe(false);
      expect(
        hasPermission({ role: "CUSTOMER", grantedPermissions: [permission] }, permission),
      ).toBe(false);
    },
  );

  it("allows ordinary staff overrides to remain available", () => {
    expect(canGrantPermissionToRole("ADMIN", "support.access")).toBe(true);
    expect(canGrantPermissionToRole("SUPPORT_AGENT", "tickets.manage")).toBe(true);
    expect(canGrantPermissionToRole("CUSTOMER", "tickets.view")).toBe(true);
    expect(canGrantPermissionToRole("CUSTOMER", "portal.access")).toBe(true);
  });
});

describe("roleSetAllows", () => {
  it("requires real role membership even when permissions are granted", () => {
    expect(roleSetAllows("ADMIN", ["SUPER_ADMIN", "ADMIN"])).toBe(true);
    expect(roleSetAllows("CONTENT_MANAGER", ["SUPER_ADMIN", "ADMIN", "CONTENT_MANAGER"])).toBe(true);
    // A granted permission is irrelevant to a strict role-set gate.
    expect(roleSetAllows("CUSTOMER", ["SUPER_ADMIN", "ADMIN"])).toBe(false);
    expect(roleSetAllows("SUPPORT_AGENT", ["SUPER_ADMIN", "ADMIN"])).toBe(false);
    expect(roleSetAllows("NOT_A_ROLE", ["CUSTOMER"])).toBe(false);
  });
});

describe("canModifySuperAdminTarget", () => {
  it("allows changes to ordinary accounts for any actor", () => {
    expect(canModifySuperAdminTarget("ADMIN", "CUSTOMER")).toBe(true);
    expect(canModifySuperAdminTarget("SUPPORT_AGENT", "SUPPORT_AGENT")).toBe(true);
    expect(canModifySuperAdminTarget(null, null)).toBe(true);
  });

  it("blocks non-super-admin actors from modifying a SUPER_ADMIN target", () => {
    expect(canModifySuperAdminTarget("ADMIN", "SUPER_ADMIN")).toBe(false);
    expect(canModifySuperAdminTarget("CONTENT_MANAGER", "SUPER_ADMIN")).toBe(false);
    expect(canModifySuperAdminTarget(null, "SUPER_ADMIN")).toBe(false);
    expect(canModifySuperAdminTarget("NOT_A_ROLE", "SUPER_ADMIN")).toBe(false);
  });

  it("allows only a SUPER_ADMIN actor to modify a SUPER_ADMIN target", () => {
    expect(canModifySuperAdminTarget("SUPER_ADMIN", "SUPER_ADMIN")).toBe(true);
  });
});

describe("canSuspendSuperAdmin", () => {
  it("returns true for non-super-admin targets regardless of super-admin count", () => {
    expect(canSuspendSuperAdmin(0, "ADMIN")).toBe(true);
    expect(canSuspendSuperAdmin(1, "CUSTOMER")).toBe(true);
    expect(canSuspendSuperAdmin(1, null)).toBe(true);
    expect(canSuspendSuperAdmin(0, "NOT_A_ROLE")).toBe(true);
  });

  it("keeps the last active super-admin protected", () => {
    expect(canSuspendSuperAdmin(0, "SUPER_ADMIN")).toBe(false);
    expect(canSuspendSuperAdmin(1, "SUPER_ADMIN")).toBe(false);
    expect(canSuspendSuperAdmin(2, "SUPER_ADMIN")).toBe(true);
    expect(canSuspendSuperAdmin(3, "SUPER_ADMIN")).toBe(true);
  });
});
