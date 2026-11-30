/**
 * Super Admin Control Center regression guard.
 *
 * Run with:
 *   npx ts-node -P tsconfig.scripts.json --transpile-only scripts/security/super-admin-control-center.test.ts
 *
 * Read-only: this test reads source files and evaluates pure permission
 * predicates. It does not open a database or run any server action. Page source
 * checks are intentionally soft: a page that is not present yet is skipped,
 * while a page that exists must use the shared server-side guard.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { hasPermission } from "../../lib/permissions";

function source(relativePath: string) {
  return readFileSync(path.resolve(__dirname, relativePath), "utf8");
}

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

const helperSource = source("../../lib/super-admin.ts");
check("shared Control Center guard is available", () => {
  assert.match(helperSource, /export async function requireControlCenterAccess\(\)/);
  assert.match(helperSource, /requirePermission\("superAdmin\.access", "admin"\)/);
});

const permissionsSource = source("../../lib/permissions.ts");
check("platform-only permissions stay role-bound", () => {
  assert.match(permissionsSource, /permission !== "tenants\.manage" && permission !== "superAdmin\.access"/);
  assert.match(
    permissionsSource,
    /roleBoundPermissions: Permission\[\] = \[[\s\S]*?"superAdmin\.access"[\s\S]*?"tenants\.manage"/,
  );
  assert.equal(hasPermission("ADMIN", "superAdmin.access"), false);
  assert.equal(hasPermission("SUPER_ADMIN", "superAdmin.access"), true);
  assert.equal(hasPermission("ADMIN", "tenants.manage"), false);
  assert.equal(
    hasPermission(
      { role: "ADMIN", grantedPermissions: ["superAdmin.access", "tenants.manage"] },
      "superAdmin.access",
    ),
    false,
  );
});

const layoutSource = source("../../app/super-admin/layout.tsx");
check("super-admin layout delegates to the shared guard", () => {
  assert.match(layoutSource, /@\/lib\/super-admin/);
  assert.match(layoutSource, /requireControlCenterAccess\(\)/);
  assert.doesNotMatch(layoutSource, /requirePermission\("superAdmin\.access"/);
});

check("new Control Center pages use the shared guard when present", () => {
  const segments = [
    "roles",
    "permissions",
    "customers",
    "staff",
    "tickets",
    "services",
    "organization",
    "content",
    "files",
    "reports",
    "security",
    "profile",
  ];

  for (const segment of segments) {
    const absolutePath = path.resolve(__dirname, `../../app/super-admin/${segment}/page.tsx`);
    if (!existsSync(absolutePath)) {
      console.log(`  SKIP  /super-admin/${segment} (page not created yet)`);
      continue;
    }
    const pageSource = readFileSync(absolutePath, "utf8");
    assert.match(pageSource, /@\/lib\/super-admin/);
    assert.match(pageSource, /requireControlCenter(?:Access|Permission)/);
    console.log(`  OK    /super-admin/${segment}`);
  }
});

console.log(`\n${passed} Control Center source checks passed`);
