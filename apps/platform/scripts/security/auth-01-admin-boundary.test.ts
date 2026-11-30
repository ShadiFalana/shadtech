/**
 * AUTH-01 admin-boundary regression guard.
 *
 * Run with:
 *   npx ts-node -P tsconfig.scripts.json --transpile-only scripts/security/auth-01-admin-boundary.test.ts
 *
 * Read-only: this test reads source files and evaluates pure permission
 * predicates. It does not open a database or run any server action.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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

const plansAction = source("../../actions/admin-plans.ts");
check("plan mutations require the platform boundary", () => {
  assert.match(plansAction, /export async function createPlan[\s\S]*?requirePermission\("superAdmin\.access", "admin"\)/);
  assert.match(plansAction, /export async function deactivatePlan[\s\S]*?requirePermission\("superAdmin\.access", "admin"\)/);
  assert.doesNotMatch(plansAction, /requireRole\(\["SUPER_ADMIN", "ADMIN"\]\)/);
  assert.match(plansAction, /action: "plan\.create"/);
  assert.match(plansAction, /action: "plan\.deactivate"/);
});

const settingsAction = source("../../actions/admin-settings.ts");
check("platform setting writes are separated from company settings", () => {
  assert.match(settingsAction, /PLATFORM_SETTING_KEYS[\s\S]*?openrouter_model[\s\S]*?public_ai_enabled/);
  assert.match(settingsAction, /if \(PLATFORM_SETTING_KEYS\.has\(key\)\) \{\s*await requirePermission\("superAdmin\.access", "admin"\);\s*\}/);
  assert.match(settingsAction, /export async function clearAiCache\(\) \{[\s\S]*?requirePermission\("superAdmin\.access", "admin"\)/);
  assert.match(settingsAction, /company_name[\s\S]*?company_email[\s\S]*?company_phone/);
});

const plansPage = source("../../app/admin/plans/page.tsx");
check("admin plans page hides platform mutations without superAdmin.access", () => {
  assert.match(plansPage, /canManagePlatform \? \(/);
  assert.match(plansPage, /canManagePlatform && row\.isActive \? \(\s*<AdminActionForm action=\{deactivatePlan\}/);
});

const settingsPage = source("../../app/admin/settings/page.tsx");
check("admin settings page filters platform fields", () => {
  assert.match(settingsPage, /\.filter\(\(field\) => canManagePlatform \|\| !PLATFORM_SETTING_KEYS\.has\(field\.key\)\)/);
});

const aiPage = source("../../app/admin/ai-settings/page.tsx");
check("ai settings page hides public AI and cache forms", () => {
  const conditionalBlocks = aiPage.match(/\{canManagePlatform \? \(/g) ?? [];
  assert.equal(conditionalBlocks.length, 2);
});

const permissionsSource = source("../../lib/permissions.ts");
check("historical SEC-01 permission boundary is unchanged", () => {
  assert.match(permissionsSource, /permission !== "tenants\.manage" && permission !== "superAdmin\.access"/);
  assert.match(permissionsSource, /roleBoundPermissions: Permission\[\] = \[[\s\S]*?"superAdmin\.access"/);
  assert.equal(hasPermission("ADMIN", "superAdmin.access"), false);
  assert.equal(hasPermission("SUPER_ADMIN", "superAdmin.access"), true);
});

console.log(`\n${passed} AUTH-01 source checks passed`);
