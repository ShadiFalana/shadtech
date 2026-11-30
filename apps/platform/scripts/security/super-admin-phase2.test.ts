/**
 * Phase 2 Super Admin Control Center regression guard.
 *
 * Run with:
 *   npx ts-node -P tsconfig.scripts.json --transpile-only scripts/security/super-admin-phase2.test.ts
 *
 * Read-only: this test inspects source files and evaluates pure permission
 * predicates. It does not open a database, invoke a server action, or mutate
 * demo data.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import {
  canModifySuperAdminTarget,
  canSuspendSuperAdmin,
  hasPermission,
  isOverridablePermission,
  roleBoundPermissions,
} from "../../lib/permissions";

function source(relativePath: string): string {
  const absolutePath = path.resolve(__dirname, relativePath);
  assert.ok(existsSync(absolutePath), `missing source file: ${relativePath}`);
  return readFileSync(absolutePath, "utf8");
}

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

const actionFiles = [
  "actions/super-admin-user-control.ts",
  "actions/super-admin-entity-control.ts",
  "actions/super-admin-tickets.ts",
  "actions/super-admin-services.ts",
  "actions/super-admin-organization.ts",
  "actions/super-admin-audit.ts",
  "actions/super-admin-reports.ts",
];

const pageFiles = [
  "app/super-admin/users/page.tsx",
  "app/super-admin/users/[id]/page.tsx",
  "app/super-admin/roles/page.tsx",
  "app/super-admin/permissions/page.tsx",
  "app/super-admin/customers/page.tsx",
  "app/super-admin/customers/[id]/page.tsx",
  "app/super-admin/staff/page.tsx",
  "app/super-admin/staff/[id]/page.tsx",
  "app/super-admin/tickets/page.tsx",
  "app/super-admin/tickets/[id]/page.tsx",
  "app/super-admin/services/page.tsx",
  "app/super-admin/organization/page.tsx",
  "app/super-admin/settings/page.tsx",
  "app/super-admin/integrations/page.tsx",
  "app/super-admin/security/page.tsx",
  "app/super-admin/audit/page.tsx",
  "app/super-admin/reports/page.tsx",
];

check("Phase 2 server actions declare the server directive and self-enforce", () => {
  for (const relativePath of actionFiles) {
    const code = source(`../../${relativePath}`);
    assert.match(code, /^"use server";/m, relativePath);
    assert.match(code, /requireControlCenter(?:Access|Permission)/, relativePath);
  }
});

check("mutating admin actions also require the SUPER_ADMIN role", () => {
  for (const relativePath of [
    "actions/super-admin-user-control.ts",
    "actions/super-admin-entity-control.ts",
    "actions/super-admin-tickets.ts",
    "actions/super-admin-services.ts",
    "actions/super-admin-organization.ts",
  ]) {
    assert.match(source(`../../${relativePath}`), /requireSuperAdmin\("admin"\)/, relativePath);
  }
});

check("Phase 2 pages self-enforce through the shared Control Center guard", () => {
  for (const relativePath of pageFiles) {
    const code = source(`../../${relativePath}`);
    assert.match(code, /@\/lib\/super-admin/, relativePath);
    assert.match(code, /requireControlCenter(?:Access|Permission)/, relativePath);
  }
});

check("user administration keeps audited sensitive operations", () => {
  const code = source("../../actions/super-admin-user-control.ts");
  assert.match(code, /createUserBySuperAdmin/);
  assert.match(code, /changeUserRoleBySuperAdmin/);
  assert.match(code, /setUserVerificationBySuperAdmin/);
  assert.match(code, /revokeUserSessionsBySuperAdmin/);
  assert.match(code, /revokeUserSessionBySuperAdmin/);
  assert.match(code, /bulkRestoreUsersBySuperAdmin/);
  assert.match(code, /user\.verification\.change/);
  assert.match(code, /user\.sessions\.revoke/);
  assert.match(code, /user\.session\.revoke/);
  assert.match(code, /canModifySuperAdminTarget/);
  assert.match(code, /canSuspendSuperAdmin/);
});

check("role and permission management remains inside the existing architecture", () => {
  const assignment = source(
    "../../components/super-admin/permission-assignment-form.tsx",
  );
  const comparison = source(
    "../../components/super-admin/role-comparison.tsx",
  );
  assert.match(assignment, /setUserPermissionOverridesBySuperAdmin/);
  assert.match(assignment, /overridablePermissions/);
  assert.match(assignment, /confirmDestructive/);
  assert.match(assignment, /overridablePermissions\.map/);
  assert.match(assignment, /isOverridablePermission/);
  assert.match(comparison, /permissionsByRole/);
  assert.match(comparison, /roleBoundPermissions/);
  assert.match(comparison, /effectivePermissions/);
  assert.doesNotMatch(comparison, /prisma\./);
});

check("customer and staff administration audit changes and revoke sessions", () => {
  const code = source("../../actions/super-admin-entity-control.ts");
  assert.match(code, /updateCustomerProfileBySuperAdmin/);
  assert.match(code, /setCustomerStatusBySuperAdmin/);
  assert.match(code, /updateStaffProfileBySuperAdmin/);
  assert.match(code, /setStaffStatusBySuperAdmin/);
  assert.match(code, /revokeEntitySessionsBySuperAdmin/);
  assert.match(code, /session\.deleteMany/);
  assert.match(code, /auditLog\.create|writeAudit/);
});

check("ticket administration reuses the existing lifecycle action", () => {
  const code = source("../../actions/super-admin-tickets.ts");
  assert.match(code, /updateTicketBySuperAdmin/);
  assert.match(code, /updateTicket/);
  assert.match(code, /tickets\.manage/);
});

check("service deletion refuses to orphan referenced records", () => {
  const code = source("../../actions/super-admin-services.ts");
  assert.match(code, /deleteServiceBySuperAdmin/);
  assert.match(code, /supportTicket/);
  assert.match(code, /serviceRequest/);
  assert.match(code, /auditLog\.create|writeAudit/);
});

check("settings management stays inside the safe SystemSetting whitelist", () => {
  const code = source("../../actions/super-admin.ts");
  assert.match(code, /platformSettingKeys/);
  assert.match(code, /public_ai_enabled/);
  assert.match(code, /tagline_en/);
  assert.match(code, /tagline_ar/);
  assert.match(code, /platformSetting\.save/);
  assert.doesNotMatch(code, /process\.env\.[A-Z_]+\s*=/);
});

check("audit CSV export is bounded, authorized, and audited", () => {
  const code = source("../../actions/super-admin-audit.ts");
  assert.match(code, /exportAuditLogCsv/);
  assert.match(code, /audit\.view/);
  assert.match(code, /take:/);
  assert.match(code, /5000/);
  assert.match(code, /audit\.export/);
});

check("reports are bounded, sectioned, and do not fake PDF export", () => {
  const action = source("../../actions/super-admin-reports.ts");
  const page = source("../../app/super-admin/reports/page.tsx");
  const builder = source("../../components/super-admin/report-builder.tsx");
  const packageJson = source("../../package.json");
  assert.match(action, /section/);
  assert.match(action, /reports\.view/);
  assert.match(page, /section/);
  assert.match(builder, /section/);
  assert.match(builder, /exportPdf|PDF/i);
  assert.doesNotMatch(packageJson, /"(?:pdfkit|jspdf|puppeteer|playwright)"/);
});

check("schema introduces no custom STAFF role or tenant shortcut", () => {
  const schema = source("../../prisma/schema.prisma");
  assert.doesNotMatch(schema, /\bSTAFF\b/);
  assert.match(schema, /model CustomerProfile/);
  assert.match(schema, /model SupportTicket/);
  assert.match(schema, /model SystemSetting/);
});

check("SEC-01 role boundary still denies ADMIN platform privileges", () => {
  assert.deepEqual(roleBoundPermissions, [
    "superAdmin.access",
    "tenants.manage",
    "users.manage",
  ]);
  assert.equal(hasPermission("ADMIN", "superAdmin.access"), false);
  assert.equal(hasPermission("ADMIN", "tenants.manage"), false);
  assert.equal(hasPermission("ADMIN", "users.manage"), true);
  assert.equal(
    hasPermission(
      {
        role: "ADMIN",
        grantedPermissions: ["superAdmin.access", "tenants.manage", "users.manage"],
      },
      "superAdmin.access",
    ),
    false,
  );
  assert.equal(isOverridablePermission("superAdmin.access"), false);
  assert.equal(isOverridablePermission("tenants.manage"), false);
  assert.equal(isOverridablePermission("users.manage"), false);
  assert.equal(isOverridablePermission("reports.view"), true);
  assert.equal(canModifySuperAdminTarget("ADMIN", "SUPER_ADMIN"), false);
  assert.equal(canModifySuperAdminTarget("SUPER_ADMIN", "SUPER_ADMIN"), true);
  assert.equal(canSuspendSuperAdmin(1, "SUPER_ADMIN"), false);
  assert.equal(canSuspendSuperAdmin(2, "SUPER_ADMIN"), true);
});

console.log(`\n${passed} Phase 2 source and policy checks passed`);
