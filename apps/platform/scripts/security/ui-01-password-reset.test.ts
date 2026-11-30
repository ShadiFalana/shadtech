/**
 * UI-01 password-reset form regression guard.
 *
 * Run with:
 *   npx ts-node -P tsconfig.scripts.json --transpile-only scripts/security/ui-01-password-reset.test.ts
 *
 * Read-only: this test only reads the component source. It does not open a
 * database, start a browser, or create synthetic records.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const componentPath = path.resolve(__dirname, "../../components/super-admin/user-control-forms.tsx");
const source = readFileSync(componentPath, "utf8");

const resetStart = source.indexOf("export function ResetUserPasswordForm");
assert.notEqual(resetStart, -1, "ResetUserPasswordForm must exist");
const nextFunction = source.indexOf("export function SetUserStatusForm", resetStart);
assert.notEqual(nextFunction, -1, "SetUserStatusForm must follow ResetUserPasswordForm");
const resetBlock = source.slice(resetStart, nextFunction);

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

check("native submission is prevented as the first onSubmit statement", () => {
  const marker = "onSubmit={(event) => {";
  const onSubmit = resetBlock.indexOf(marker);
  assert.notEqual(onSubmit, -1, "ResetUserPasswordForm must define onSubmit");
  const afterOpening = resetBlock.slice(onSubmit + marker.length).trimStart();
  assert.ok(afterOpening.startsWith("event.preventDefault();"), "event.preventDefault() must be the first statement");
});

check("reset form has no action or method attribute", () => {
  assert.doesNotMatch(resetBlock, /\b(?:action|method)\s*=/, "native GET/POST navigation must not be configured");
});

check("mismatch and action invocation remain unchanged", () => {
  assert.match(resetBlock, /String\(data\.get\("password"\) \?\? ""\) !== String\(data\.get\("confirmPassword"\) \?\? ""\)/);
  assert.match(resetBlock, /toast\.error\(t\.admin\.passwordMismatch\);/);
  assert.match(resetBlock, /void run\(resetUserPasswordBySuperAdmin, data\);/);
});

check("sibling forms still prevent default", () => {
  const count = source.split("event.preventDefault();").length - 1;
  assert.ok(count >= 4, `expected at least four preventDefault guards, found ${count}`);
});

console.log(`\n${passed} UI-01 source checks passed`);
