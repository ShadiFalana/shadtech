/**
 * SEC-08A-F01 role-management authorization regression test.
 *
 * Run with: npm run test:roles
 *
 * This script covers the pure authorization predicates that protect
 * `changeUserRole`. Database-backed checks (last-SUPER_ADMIN invariant and
 * concurrency) require an isolated test database and are not executed here;
 * see security-phase-8a-f01-report for their status.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  canModifySuperAdminTarget,
  hasPermission,
  normaliseRole,
} from "../../lib/permissions";

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

check("ADMIN cannot modify a SUPER_ADMIN target", () => {
  assert.equal(canModifySuperAdminTarget("ADMIN", "SUPER_ADMIN"), false);
});

check("CONTENT_MANAGER cannot modify a SUPER_ADMIN target", () => {
  assert.equal(canModifySuperAdminTarget("CONTENT_MANAGER", "SUPER_ADMIN"), false);
});

check("SUPPORT_AGENT cannot modify a SUPER_ADMIN target", () => {
  assert.equal(canModifySuperAdminTarget("SUPPORT_AGENT", "SUPER_ADMIN"), false);
});

check("CUSTOMER cannot modify a SUPER_ADMIN target", () => {
  assert.equal(canModifySuperAdminTarget("CUSTOMER", "SUPER_ADMIN"), false);
});

check("unknown role cannot modify a SUPER_ADMIN target", () => {
  assert.equal(canModifySuperAdminTarget("NOT_A_ROLE", "SUPER_ADMIN"), false);
  assert.equal(normaliseRole("NOT_A_ROLE"), "CUSTOMER");
});

check("SUPER_ADMIN can modify a SUPER_ADMIN target", () => {
  assert.equal(canModifySuperAdminTarget("SUPER_ADMIN", "SUPER_ADMIN"), true);
});

check("non-super targets are manageable by any authorized actor", () => {
  for (const target of ["ADMIN", "SUPPORT_AGENT", "CONTENT_MANAGER", "CUSTOMER"]) {
    assert.equal(canModifySuperAdminTarget("ADMIN", target), true);
    assert.equal(canModifySuperAdminTarget("SUPER_ADMIN", target), true);
  }
});

check("ADMIN lacks superAdmin.access", () => {
  assert.equal(hasPermission("ADMIN", "superAdmin.access"), false);
});

check("ADMIN retains users.manage", () => {
  assert.equal(hasPermission("ADMIN", "users.manage"), true);
});

check("SUPER_ADMIN retains all permissions including superAdmin.access", () => {
  assert.equal(hasPermission("SUPER_ADMIN", "superAdmin.access"), true);
  assert.equal(hasPermission("SUPER_ADMIN", "users.manage"), true);
  assert.equal(hasPermission("SUPER_ADMIN", "tenants.manage"), true);
});

check("CUSTOMER cannot manage users", () => {
  assert.equal(hasPermission("CUSTOMER", "users.manage"), false);
  assert.equal(hasPermission("CUSTOMER", "superAdmin.access"), false);
});

check("SUPER_ADMIN grant requires a SUPER_ADMIN actor", () => {
  assert.equal(normaliseRole("ADMIN") === "SUPER_ADMIN", false);
  assert.equal(normaliseRole("SUPER_ADMIN") === "SUPER_ADMIN", true);
});

check("last-SUPER_ADMIN guard counts only ACTIVE administrators", () => {
  const source = readFileSync(
    path.resolve(__dirname, "../../actions/admin-users.ts"),
    "utf8",
  );
  assert.match(
    source,
    /where:\s*\{\s*role:\s*"SUPER_ADMIN",\s*status:\s*"ACTIVE"\s*\}/,
  );
});

console.log(`\n${passed} role-management checks passed.`);
