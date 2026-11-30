/**
 * DB-02 Workstream 1 source guard: no in-app hard-delete of identity,
 * service, plan or financial business records.
 *
 * Run with:
 *   npx ts-node -P tsconfig.scripts.json --transpile-only scripts/security/db-02-hard-delete.test.ts
 *
 * Read-only source check. It never connects to a database or deletes rows.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const actionsDir = path.resolve(__dirname, "../../actions");
const actionFiles = readdirSync(actionsDir)
  .filter((name) => name.endsWith(".ts"))
  .map((name) => ({ name, source: readFileSync(path.join(actionsDir, name), "utf8") }));

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

function source(relativePath: string) {
  return readFileSync(path.resolve(__dirname, relativePath), "utf8");
}

check("no action hard-deletes identity, service, plan or financial records", () => {
  const forbidden = [
    "prisma.service.delete(",
    "prisma.subscriptionPlan.delete(",
    "prisma.user.delete(",
    "prisma.customerProfile.delete(",
    "prisma.invoice.delete(",
    "prisma.payment.delete(",
    "prisma.contract.delete(",
    "prisma.serviceRequest.delete(",
  ];
  for (const call of forbidden) {
    const offenders = actionFiles.filter((file) => file.source.includes(call)).map((file) => file.name);
    assert.deepEqual(offenders, [], `${call} must not exist in any action`);
  }
});

check("service deletion was replaced by deactivation only", () => {
  const services = source("../../actions/admin-services.ts");
  assert.doesNotMatch(services, /deleteService/);
  assert.match(services, /export async function toggleService/);
  assert.match(services, /isActive: !service\.isActive/);

  const page = source("../../app/admin/services/page.tsx");
  assert.doesNotMatch(page, /deleteService|AdminDeleteForm/);
  assert.match(page, /action=\{toggleService\}/);
});

check("plan deletion was replaced by a gated deactivation audit action", () => {
  const plans = source("../../actions/admin-plans.ts");
  assert.doesNotMatch(plans, /export async function deletePlan/);
  assert.match(plans, /export async function deactivatePlan/);
  assert.match(plans, /subscriptionPlan\.update\(\{ where: \{ id \}, data: \{ isActive: false \} \}\)/);
  assert.match(plans, /requirePermission\("superAdmin\.access", "admin"\)/);
  assert.match(plans, /action: "plan\.deactivate"/);

  const page = source("../../app/admin/plans/page.tsx");
  assert.doesNotMatch(page, /deletePlan|AdminDeleteForm/);
  assert.match(page, /deactivatePlan/);
  assert.match(page, /canManagePlatform && row\.isActive/);
  assert.match(page, /labelKey="support\.changeStatus"/);
});

check("the guard itself performs no database operation", () => {
  const self = readFileSync(__filename, "utf8");
  assert.ok(!self.includes(["@prisma", "/client"].join("")));
  assert.ok(!self.includes(["$execute", "Raw"].join("")));
});

console.log(`\n${passed} DB-02 Workstream 1 source checks passed`);
