/**
 * SEC-09 user-account-control regression test.
 *
 * Run with: npm run test:user-control
 *
 * Covers the authorization predicates and the database-backed representation
 * of account status/permission overrides. Synthetic rows are created inside a
 * transaction that is always rolled back; no demo data is changed.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import {
  canModifySuperAdminTarget,
  canSuspendSuperAdmin,
  effectivePermissions,
  hasPermission,
  isActiveUserStatus,
  isOverridablePermission,
} from "../../lib/permissions";
import { loadDatabaseEnv } from "./load-env";

loadDatabaseEnv();

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

function pureChecks() {
  check("role-only calls keep their original meaning", () => {
    assert.equal(hasPermission("CUSTOMER", "portal.access"), true);
    assert.equal(hasPermission("CUSTOMER", "tickets.manage"), false);
    assert.equal(hasPermission("ADMIN", "users.manage"), true);
    assert.equal(hasPermission("ADMIN", "tenants.manage"), false);
  });

  check("granted permissions are added to the role baseline", () => {
    const subject = { role: "CUSTOMER", grantedPermissions: ["reports.view"] };
    assert.equal(hasPermission(subject, "reports.view"), true);
    assert.equal(hasPermission(subject, "portal.access"), true);
    assert.equal(hasPermission(subject, "tickets.manage"), false);
  });

  check("revoked permissions are removed from the role baseline", () => {
    const subject = { role: "SUPPORT_AGENT", revokedPermissions: ["tickets.manage"] };
    assert.equal(hasPermission(subject, "tickets.manage"), false);
    assert.equal(hasPermission(subject, "tickets.view"), true);
  });

  check("platform and user-management permissions cannot be overridden", () => {
    const escalated = {
      role: "CUSTOMER",
      grantedPermissions: ["superAdmin.access", "tenants.manage", "users.manage", "reports.view"],
    };
    assert.equal(hasPermission(escalated, "superAdmin.access"), false);
    assert.equal(hasPermission(escalated, "tenants.manage"), false);
    assert.equal(hasPermission(escalated, "users.manage"), false);
    assert.equal(hasPermission(escalated, "reports.view"), true);
    assert.equal(isOverridablePermission("superAdmin.access"), false);
    assert.equal(isOverridablePermission("users.manage"), false);
    assert.equal(isOverridablePermission("reports.view"), true);
    assert.equal(isOverridablePermission("not.a.permission"), false);
    assert.deepEqual(effectivePermissions(escalated).includes("reports.view"), true);
  });

  check("conflicting overrides are resolved as revoke-wins without crashing", () => {
    const subject = {
      role: "CUSTOMER",
      grantedPermissions: ["reports.view"],
      revokedPermissions: ["reports.view"],
    };
    assert.equal(hasPermission(subject, "reports.view"), false);
  });

  check("suspension state is explicit and closed to unknown values", () => {
    assert.equal(isActiveUserStatus("ACTIVE"), true);
    assert.equal(isActiveUserStatus("SUSPENDED"), false);
    assert.equal(isActiveUserStatus(null), false);
    assert.equal(isActiveUserStatus("active"), false);
  });

  check("super admin targets stay protected and the last one cannot be suspended", () => {
    assert.equal(canModifySuperAdminTarget("ADMIN", "SUPER_ADMIN"), false);
    assert.equal(canModifySuperAdminTarget("SUPER_ADMIN", "SUPER_ADMIN"), true);
    assert.equal(canSuspendSuperAdmin(1, "SUPER_ADMIN"), false);
    assert.equal(canSuspendSuperAdmin(2, "SUPER_ADMIN"), true);
    assert.equal(canSuspendSuperAdmin(1, "ADMIN"), true);
  });
}

const ROLLBACK = Symbol("rollback");

async function databaseChecks() {
  if (!process.env.DATABASE_URL) {
    console.log("SKIP  database user-control checks (DATABASE_URL is not configured)");
    return;
  }

  const prisma = new PrismaClient();
  const suffix = randomUUID().slice(0, 8);
  const ids = {
    active: `sec09_active_${suffix}`,
    suspended: `sec09_suspended_${suffix}`,
    overridden: `sec09_overridden_${suffix}`,
  };

  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.user.create({
          data: { id: ids.active, email: `${ids.active}@example.test`, status: "ACTIVE" },
        });
        await tx.user.create({
          data: { id: ids.suspended, email: `${ids.suspended}@example.test`, status: "SUSPENDED" },
        });
        await tx.user.create({
          data: {
            id: ids.overridden,
            email: `${ids.overridden}@example.test`,
            role: "CUSTOMER",
            grantedPermissions: ["reports.view", "superAdmin.access"],
            revokedPermissions: ["portal.access"],
          },
        });

        const [active, suspended, overridden] = await Promise.all([
          tx.user.findUniqueOrThrow({ where: { id: ids.active } }),
          tx.user.findUniqueOrThrow({ where: { id: ids.suspended } }),
          tx.user.findUniqueOrThrow({ where: { id: ids.overridden } }),
        ]);

        assert.equal(isActiveUserStatus(active.status), true);
        assert.equal(isActiveUserStatus(suspended.status), false);
        assert.equal(hasPermission(overridden, "reports.view"), true);
        assert.equal(hasPermission(overridden, "portal.access"), false);
        assert.equal(hasPermission(overridden, "superAdmin.access"), false);

        throw ROLLBACK;
      },
      { timeout: 30_000, maxWait: 10_000 },
    );
    assert.fail("The synthetic transaction should have rolled back");
  } catch (error) {
    if (error !== ROLLBACK) throw error;
  }

  const leftover = await prisma.user.count({ where: { id: { in: Object.values(ids) } } });
  assert.equal(leftover, 0, "Synthetic test rows must be rolled back");
  console.log("PASS  database status/override checks (rolled back, 6 assertions)");
  passed += 1;

  await prisma.$disconnect();
}

async function main() {
  console.log("SEC-09 user account control regression test");
  pureChecks();
  await databaseChecks();
  console.log(`\n${passed} test groups passed`);
}

main().catch((error) => {
  console.error("\nFAIL", error);
  process.exitCode = 1;
});
