/**
 * DB-01 uniqueness regression guard.
 *
 * Run with:
 *   npx ts-node -P tsconfig.scripts.json --transpile-only scripts/security/db-01-uniqueness.test.ts
 *
 * Read-only source check. It does not connect to a database, apply a
 * migration, regenerate the Prisma Client, or modify any file.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

const migrationsDir = path.resolve(__dirname, "../../prisma/migrations");
const schema = readFileSync(path.resolve(__dirname, "../../prisma/schema.prisma"), "utf8");

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

check("Account has only the approved provider-identity unique constraint", () => {
  const accountModel = schema.match(/model Account \{([\s\S]*?)\n\}/);
  assert.ok(accountModel, "Account model must exist in schema.prisma");
  assert.match(accountModel[1], /@@unique\(\[providerId, accountId\]\)/);
  assert.doesNotMatch(
    accountModel[1],
    /@@unique\(\[userId, providerId\]\)/,
    "the product unconfirmed (userId, providerId) constraint must stay deferred",
  );
});

const migrationDirs = readdirSync(migrationsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && /^\d/.test(entry.name))
  .map((entry) => entry.name)
  .sort();

const newMigration = "20261128120000_account_provider_identity_unique";

check("new migration is ordered after the existing migration set", () => {
  assert.ok(migrationDirs.includes(newMigration), "DB-01 migration directory must exist");
  const previous = "20261127114654_user_account_controls";
  assert.ok(migrationDirs.indexOf(newMigration) > migrationDirs.indexOf(previous));
  assert.equal(migrationDirs[migrationDirs.length - 1], newMigration);
});

const migrationPath = path.join(migrationsDir, newMigration, "migration.sql");

check("migration fails closed on duplicate or empty identity values", () => {
  assert.ok(existsSync(migrationPath), "migration.sql must exist");
  const sql = readFileSync(migrationPath, "utf8");
  assert.match(sql, /GROUP BY "providerId", "accountId"/);
  assert.match(sql, /GROUP BY "userId", "providerId"/);
  assert.match(sql, /HAVING count\(\*\) > 1/g);
  assert.match(sql, /RAISE EXCEPTION/g);
  assert.match(sql, /length\("providerId"\) = 0/);
  assert.match(sql, /length\("accountId"\) = 0/);
});

check("migration adds the constraint without destructive data changes", () => {
  const sql = readFileSync(migrationPath, "utf8");
  assert.match(sql, /ADD CONSTRAINT "Account_providerId_accountId_key"/);
  assert.match(sql, /UNIQUE \("providerId", "accountId"\)/);
  assert.doesNotMatch(sql, /\b(DELETE|UPDATE|TRUNCATE|DROP TABLE|INSERT)\b/i);
});

check("test itself performs no database operation", () => {
  const self = readFileSync(__filename, "utf8");
  const clientImport = ["@prisma", "/client"].join("");
  const rawQuery = ["$query", "Raw"].join("");
  assert.ok(!self.includes(clientImport), "the guard must not import a Prisma client");
  assert.ok(!self.includes(rawQuery), "the guard must not issue raw queries");
});

console.log(`\n${passed} DB-01 source checks passed`);
