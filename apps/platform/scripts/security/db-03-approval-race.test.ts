/**
 * DB-03 approval-race source guard.
 *
 * Run with:
 *   npx ts-node -P tsconfig.scripts.json --transpile-only scripts/security/db-03-approval-race.test.ts
 *
 * Read-only source check. It never connects to a database or issues an
 * approval, so the underlying finding stays POTENTIAL / NOT REPRODUCED until
 * a separate isolated concurrency test proves the behaviour.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";

const source = readFileSync(path.resolve(__dirname, "../../actions/account-requests.ts"), "utf8");

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

check("the authoritative re-read happens inside the transaction", () => {
  const transactionStart = source.indexOf("prisma.$transaction(");
  assert.ok(transactionStart >= 0, "review must use an interactive transaction");
  assert.ok(source.indexOf("tx.accountRequest.findUnique(") > transactionStart);
  assert.ok(source.indexOf('request.status !== "PENDING"') > transactionStart);
  assert.doesNotMatch(
    source,
    /prisma\.accountRequest\.findUnique\(\{\s*where: \{ id: parsed\.data\.requestId \}/,
    "the pre-transaction lookup must be gone",
  );
  assert.match(source, /where: \{ id: requestId \}/);
});

check("both decisions transition status only through the conditional claim", () => {
  assert.match(source, /tx\.accountRequest\.updateMany\(\{/);
  assert.match(source, /where: \{ id: request\.id, status: "PENDING" \}/);
  assert.match(source, /status: decision,/);
  assert.match(source, /claimed\.count !== 1/);
  assert.match(source, /admin\.requestNotPending/);
  assert.doesNotMatch(source, /tx\.accountRequest\.update\(\{/);
  assert.doesNotMatch(source, /prisma\.accountRequest\.update\(\{/);
  assert.doesNotMatch(source, /status: "APPROVED"/);
  assert.doesNotMatch(source, /status: "REJECTED"/);
});

check("the super-admin gate and all dependent effects occur after a successful claim", () => {
  const transactionStart = source.indexOf("prisma.$transaction(");
  const claimEnd = source.indexOf("claimed.count !== 1");
  for (const marker of [
    'actorRole !== "SUPER_ADMIN"',
    "tx.user.update(",
    "tx.employeeProfile.upsert(",
    "tx.session.deleteMany(",
    "writeAudit(",
  ]) {
    assert.ok(source.indexOf(marker) > transactionStart, `${marker} must be inside the transaction`);
  }
  assert.ok(source.indexOf("tx.user.update(") > claimEnd);
  assert.ok(source.indexOf("tx.session.deleteMany(") > claimEnd);
  assert.ok(source.indexOf("writeAudit(") > claimEnd);
  assert.match(source, /writeAudit\([\s\S]*?\n\s*tx,\n\s*\);/);
});

check("serializable retries are limited to serialization failures", () => {
  assert.match(source, /isolationLevel: "Serializable"/);
  assert.match(source, /isSerializationFailure\(error\) && attempt < RETRY_LIMIT/);
  assert.match(source, /code === "P2034" \|\| code === "P2031"/);
  assert.doesNotMatch(source, /continue\s*;[\s\S]*?admin\.requestNotPending/);
});

check("the guard itself performs no database operation", () => {
  const self = readFileSync(__filename, "utf8");
  assert.ok(!self.includes(["@prisma", "/client"].join("")));
  assert.ok(!self.includes(["$execute", "Raw"].join("")));
});

console.log(`\n${passed} DB-03 source checks passed`);
