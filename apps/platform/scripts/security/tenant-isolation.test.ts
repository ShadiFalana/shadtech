/**
 * SEC-06 tenant / record-isolation regression test.
 *
 * Run with: npm run test:tenant
 *
 * The database section creates two synthetic tenants inside a single Prisma
 * transaction and throws a sentinel at the end, so every row is rolled back.
 * No production or demo record is modified or deleted.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { hasPermission } from "../../lib/permissions";
import {
  canManageTicket,
  canReadTicket,
  customerRecordWhere,
  isAssignableTicketStaff,
  isTicketStaff,
  ownsCustomerRecord,
  ownsUserRecord,
} from "../../lib/tenant-access";
import { safeExternalUrl } from "../../lib/safe-url";
import { loadDatabaseEnv } from "./load-env";

loadDatabaseEnv();

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

async function pureChecks() {
  check("customer owns only their own customer record", () => {
    assert.equal(ownsCustomerRecord("profile-a", "profile-a"), true);
    assert.equal(ownsCustomerRecord("profile-a", "profile-b"), false);
    assert.equal(ownsCustomerRecord(undefined, "profile-a"), false);
    assert.equal(ownsCustomerRecord("profile-a", null), false);
  });

  check("user owns only their own user-keyed record", () => {
    assert.equal(ownsUserRecord("user-a", "user-a"), true);
    assert.equal(ownsUserRecord("user-a", "user-b"), false);
    assert.equal(ownsUserRecord("", ""), false);
  });

  check("ticket read predicate separates staff, owner, and stranger", () => {
    const ticket = { customerId: "profile-a" };
    assert.equal(canReadTicket({ role: "SUPER_ADMIN", ticket }), true);
    assert.equal(canReadTicket({ role: "ADMIN", ticket }), true);
    assert.equal(canReadTicket({ role: "SUPPORT_AGENT", ticket }), true);
    assert.equal(
      canReadTicket({ role: "CUSTOMER", customerProfileId: "profile-a", ticket }),
      true,
    );
    assert.equal(
      canReadTicket({ role: "CUSTOMER", customerProfileId: "profile-b", ticket }),
      false,
    );
    assert.equal(canReadTicket({ role: "CUSTOMER", ticket }), false);
    assert.equal(canReadTicket({ role: null, ticket }), false);
  });

  check("ticket management is staff-only", () => {
    assert.equal(canManageTicket("SUPER_ADMIN"), true);
    assert.equal(canManageTicket("ADMIN"), true);
    assert.equal(canManageTicket("SUPPORT_AGENT"), true);
    assert.equal(canManageTicket("CONTENT_MANAGER"), false);
    assert.equal(canManageTicket("CUSTOMER"), false);
    assert.equal(canManageTicket(undefined), false);
  });

  check("ticket assignment rejects customers and unknown roles", () => {
    assert.equal(isAssignableTicketStaff("SUPPORT_AGENT"), true);
    assert.equal(isAssignableTicketStaff("ADMIN"), true);
    assert.equal(isAssignableTicketStaff("CUSTOMER"), false);
    assert.equal(isAssignableTicketStaff("CONTENT_MANAGER"), false);
    assert.equal(isTicketStaff("CUSTOMER"), false);
  });

  check("customer record where-clause is bound to the profile", () => {
    assert.deepEqual(customerRecordWhere("profile-a", "row-1"), {
      id: "row-1",
      customerId: "profile-a",
    });
  });

  check("only http(s) attachment URLs are rendered", () => {
    assert.equal(safeExternalUrl("https://example.com/file.pdf"), "https://example.com/file.pdf");
    assert.equal(safeExternalUrl("http://example.com/file.pdf"), "http://example.com/file.pdf");
    assert.equal(safeExternalUrl("javascript:alert(1)"), null);
    assert.equal(safeExternalUrl("data:text/html,<script>alert(1)</script>"), null);
    assert.equal(safeExternalUrl("file:///etc/passwd"), null);
    assert.equal(safeExternalUrl("ftp://example.com/file"), null);
    assert.equal(safeExternalUrl("not a url"), null);
    assert.equal(safeExternalUrl(null), null);
  });
}

const ROLLBACK = Symbol("rollback");

async function databaseChecks() {
  if (!process.env.DATABASE_URL) {
    console.log("SKIP  database isolation checks (DATABASE_URL is not configured)");
    return;
  }

  const prisma = new PrismaClient();
  const suffix = randomUUID().slice(0, 8);
  const ids = {
    staff: `sec06_staff_${suffix}`,
    userA: `sec06_user_a_${suffix}`,
    userB: `sec06_user_b_${suffix}`,
    profileA: `sec06_profile_a_${suffix}`,
    profileB: `sec06_profile_b_${suffix}`,
    ticketA: `sec06_ticket_a_${suffix}`,
    ticketB: `sec06_ticket_b_${suffix}`,
    attachmentB: `sec06_attachment_b_${suffix}`,
    assetA: `sec06_asset_a_${suffix}`,
    assetB: `sec06_asset_b_${suffix}`,
    invoiceA: `sec06_invoice_a_${suffix}`,
    invoiceB: `sec06_invoice_b_${suffix}`,
    paymentA: `sec06_payment_a_${suffix}`,
    quotationB: `sec06_quote_b_${suffix}`,
    contractB: `sec06_contract_b_${suffix}`,
    appointmentB: `sec06_appointment_b_${suffix}`,
    notificationA: `sec06_notification_a_${suffix}`,
    notificationB: `sec06_notification_b_${suffix}`,
    conversationB: `sec06_conversation_b_${suffix}`,
    organizationA: `sec06_org_a_${suffix}`,
    organizationB: `sec06_org_b_${suffix}`,
    locationB: `sec06_location_b_${suffix}`,
    plan: `sec06_plan_${suffix}`,
    subscriptionB: `sec06_subscription_b_${suffix}`,
    service: `sec06_service_${suffix}`,
    serviceRequestB: `sec06_service_request_b_${suffix}`,
    membershipA: `sec06_membership_a_${suffix}`,
    membershipB: `sec06_membership_b_${suffix}`,
  };

  const summary = { checks: 0 };

  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.user.createMany({
          data: [
            { id: ids.staff, email: `sec06-staff-${suffix}@example.test`, name: "SEC-06 Staff", role: "SUPPORT_AGENT" },
            { id: ids.userA, email: `sec06-a-${suffix}@example.test`, name: "SEC-06 Tenant A", role: "CUSTOMER" },
            { id: ids.userB, email: `sec06-b-${suffix}@example.test`, name: "SEC-06 Tenant B", role: "CUSTOMER" },
          ],
        });

        await tx.customerProfile.createMany({
          data: [
            { id: ids.profileA, userId: ids.userA, company: "Tenant A Ltd" },
            { id: ids.profileB, userId: ids.userB, company: "Tenant B Ltd" },
          ],
        });

        await tx.supportTicket.createMany({
          data: [
            {
              id: ids.ticketA,
              ticketNumber: `SEC06-A-${suffix}`,
              customerId: ids.profileA,
              subject: "Tenant A private ticket",
              description: "Only Tenant A may read this.",
            },
            {
              id: ids.ticketB,
              ticketNumber: `SEC06-B-${suffix}`,
              customerId: ids.profileB,
              subject: "Tenant B private ticket",
              description: "Only Tenant B may read this.",
            },
          ],
        });

        await tx.ticketAttachment.create({
          data: {
            id: ids.attachmentB,
            ticketId: ids.ticketB,
            fileName: "tenant-b.pdf",
            fileUrl: "https://example.com/tenant-b.pdf",
          },
        });

        await tx.asset.createMany({
          data: [
            { id: ids.assetA, assetTag: `SEC06-A-${suffix}`, name: "Tenant A laptop", type: "LAPTOP", customerId: ids.profileA },
            { id: ids.assetB, assetTag: `SEC06-B-${suffix}`, name: "Tenant B laptop", type: "LAPTOP", customerId: ids.profileB },
          ],
        });

        await tx.invoice.createMany({
          data: [
            { id: ids.invoiceA, customerId: ids.profileA, number: `SEC06-INV-A-${suffix}`, amount: 100 },
            { id: ids.invoiceB, customerId: ids.profileB, number: `SEC06-INV-B-${suffix}`, amount: 200 },
          ],
        });

        await tx.payment.create({
          data: { id: ids.paymentA, invoiceId: ids.invoiceA, amount: 100, status: "SUCCESS" },
        });

        await tx.quotation.create({
          data: { id: ids.quotationB, number: `SEC06-Q-B-${suffix}`, customerId: ids.profileB, total: 500 },
        });

        await tx.contract.create({
          data: { id: ids.contractB, number: `SEC06-C-B-${suffix}`, customerId: ids.profileB, title: "Tenant B contract" },
        });

        await tx.appointment.create({
          data: { id: ids.appointmentB, customerId: ids.profileB, title: "Tenant B visit", startsAt: new Date() },
        });

        await tx.notification.createMany({
          data: [
            { id: ids.notificationA, userId: ids.userA, title: "A notification", body: "A", isRead: false },
            { id: ids.notificationB, userId: ids.userB, title: "B notification", body: "B", isRead: false },
          ],
        });

        await tx.aIConversation.create({
          data: { id: ids.conversationB, userId: ids.userB, title: "Tenant B chat" },
        });

        await tx.organization.createMany({
          data: [
            { id: ids.organizationA, name: "Tenant A Org", slug: `sec06-org-a-${suffix}` },
            { id: ids.organizationB, name: "Tenant B Org", slug: `sec06-org-b-${suffix}` },
          ],
        });

        await tx.organizationMembership.createMany({
          data: [
            { id: ids.membershipA, organizationId: ids.organizationA, userId: ids.userA },
            { id: ids.membershipB, organizationId: ids.organizationB, userId: ids.userB },
          ],
        });

        await tx.location.create({
          data: { id: ids.locationB, organizationId: ids.organizationB, name: "Tenant B HQ" },
        });

        await tx.subscriptionPlan.create({
          data: { id: ids.plan, name: "SEC-06 plan", slug: `sec06-plan-${suffix}`, priceMonthly: 10, priceYearly: 100 },
        });

        await tx.subscription.create({
          data: { id: ids.subscriptionB, customerId: ids.profileB, planId: ids.plan },
        });

        await tx.service.create({
          data: {
            id: ids.service,
            name: "SEC-06 service",
            slug: `sec06-service-${suffix}`,
            description: "Synthetic service used by the isolation test.",
          },
        });

        await tx.serviceRequest.create({
          data: { id: ids.serviceRequestB, customerId: ids.profileB, serviceId: ids.service },
        });

        // --- Cross-tenant reads must return nothing -------------------------
        assert.equal(
          await tx.supportTicket.findFirst({ where: customerRecordWhere(ids.profileA, ids.ticketB) }),
          null,
          "Tenant A must not read Tenant B's ticket",
        );
        summary.checks += 1;

        assert.equal(
          await tx.ticketAttachment.findFirst({
            where: { id: ids.attachmentB, ticket: { customerId: ids.profileA } },
          }),
          null,
          "Tenant A must not read Tenant B's attachment",
        );
        summary.checks += 1;

        for (const [label, lookup] of [
          ["asset", () => tx.asset.findFirst({ where: customerRecordWhere(ids.profileA, ids.assetB) })],
          ["invoice", () => tx.invoice.findFirst({ where: customerRecordWhere(ids.profileA, ids.invoiceB) })],
          [
            "quotation",
            () => tx.quotation.findFirst({ where: customerRecordWhere(ids.profileA, ids.quotationB) }),
          ],
          [
            "contract",
            () => tx.contract.findFirst({ where: customerRecordWhere(ids.profileA, ids.contractB) }),
          ],
          [
            "appointment",
            () => tx.appointment.findFirst({ where: customerRecordWhere(ids.profileA, ids.appointmentB) }),
          ],
          [
            "subscription",
            () => tx.subscription.findFirst({ where: customerRecordWhere(ids.profileA, ids.subscriptionB) }),
          ],
          [
            "service request",
            () =>
              tx.serviceRequest.findFirst({
                where: customerRecordWhere(ids.profileA, ids.serviceRequestB),
              }),
          ],
        ] as const) {
          assert.equal(await lookup(), null, `Tenant A must not read Tenant B's ${label}`);
          summary.checks += 1;
        }

        assert.equal(
          await tx.payment.findFirst({
            where: { id: ids.paymentA, invoice: { customerId: ids.profileB } },
          }),
          null,
          "Tenant B must not read Tenant A's payment",
        );
        summary.checks += 1;

        // --- Owner reads still work ------------------------------------------
        assert.equal(
          (await tx.supportTicket.findFirst({ where: customerRecordWhere(ids.profileA, ids.ticketA) }))?.id,
          ids.ticketA,
          "Tenant A must still read its own ticket",
        );
        summary.checks += 1;

        assert.equal(
          (await tx.invoice.findFirst({ where: customerRecordWhere(ids.profileA, ids.invoiceA) }))?.id,
          ids.invoiceA,
          "Tenant A must still read its own invoice",
        );
        summary.checks += 1;

        // --- Cross-tenant writes must not match another user's rows ----------
        const notificationUpdate = await tx.notification.updateMany({
          where: { id: ids.notificationB, userId: ids.userA },
          data: { isRead: true },
        });
        assert.equal(notificationUpdate.count, 0, "Tenant A must not mutate Tenant B's notification");
        assert.equal(
          (await tx.notification.findUnique({ where: { id: ids.notificationB }, select: { isRead: true } }))?.isRead,
          false,
          "Tenant B's notification must remain untouched",
        );
        summary.checks += 1;

        // Scoped updates/deletes must never reach another tenant's row.
        const ticketUpdate = await tx.supportTicket.updateMany({
          where: customerRecordWhere(ids.profileA, ids.ticketB),
          data: { subject: "hijacked" },
        });
        assert.equal(ticketUpdate.count, 0, "Tenant A must not update Tenant B's ticket");
        assert.equal(
          (await tx.supportTicket.findUnique({ where: { id: ids.ticketB }, select: { subject: true } }))?.subject,
          "Tenant B private ticket",
          "Tenant B's ticket must remain untouched",
        );
        summary.checks += 1;

        const ticketDelete = await tx.supportTicket.deleteMany({
          where: customerRecordWhere(ids.profileA, ids.ticketB),
        });
        assert.equal(ticketDelete.count, 0, "Tenant A must not delete Tenant B's ticket");
        assert.equal(
          (await tx.supportTicket.findUnique({ where: { id: ids.ticketB }, select: { id: true } }))?.id,
          ids.ticketB,
          "Tenant B's ticket must still exist",
        );
        summary.checks += 1;

        const profileDelete = await tx.customerProfile.deleteMany({
          where: { id: ids.profileB, userId: ids.userA },
        });
        assert.equal(profileDelete.count, 0, "Tenant A must not delete Tenant B's profile");
        assert.equal(
          (await tx.customerProfile.findUnique({ where: { id: ids.profileB }, select: { id: true } }))?.id,
          ids.profileB,
          "Tenant B's profile must still exist",
        );
        summary.checks += 1;

        // --- User-keyed resources --------------------------------------------
        assert.equal(
          await tx.aIConversation.findFirst({ where: { id: ids.conversationB, userId: ids.userA } }),
          null,
          "Tenant A must not read Tenant B's AI conversation",
        );
        assert.equal(ownsUserRecord(ids.userA, ids.userB), false);
        summary.checks += 1;

        // --- Organization membership -----------------------------------------
        const membershipA = await tx.organizationMembership.findMany({
          where: { userId: ids.userA },
          select: { organizationId: true },
        });
        assert.deepEqual(
          membershipA.map((row) => row.organizationId),
          [ids.organizationA],
          "Tenant A must only see its own organization membership",
        );
        assert.equal(
          await tx.location.findFirst({
            where: { id: ids.locationB, organizationId: ids.organizationA },
          }),
          null,
          "Tenant A must not read Tenant B's location",
        );
        summary.checks += 1;

        // --- Legitimate staff and Super Admin access -------------------------
        assert.equal(
          canReadTicket({
            role: "SUPPORT_AGENT",
            ticket: { customerId: ids.profileB },
          }),
          true,
          "Support staff must keep global ticket access",
        );
        assert.equal(
          canReadTicket({
            role: "SUPER_ADMIN",
            ticket: { customerId: ids.profileB },
          }),
          true,
          "Super Admin must keep global ticket access",
        );
        assert.equal(isAssignableTicketStaff("SUPPORT_AGENT"), true);
        summary.checks += 1;

        // --- Role/permission boundary --------------------------------------
        // A customer must never hold staff console permissions; an ADMIN must
        // never hold platform-tenant permissions reserved for SUPER_ADMIN.
        assert.equal(hasPermission("CUSTOMER", "support.access"), false);
        assert.equal(hasPermission("CUSTOMER", "reports.view"), false);
        assert.equal(hasPermission("CUSTOMER", "tenants.manage"), false);
        assert.equal(hasPermission("ADMIN", "superAdmin.access"), false);
        assert.equal(hasPermission("ADMIN", "tenants.manage"), false);
        assert.equal(hasPermission("ADMIN", "support.access"), true);
        assert.equal(hasPermission("SUPPORT_AGENT", "superAdmin.access"), false);
        assert.equal(hasPermission("SUPPORT_AGENT", "tenants.manage"), false);
        assert.equal(hasPermission("CONTENT_MANAGER", "support.access"), false);
        assert.equal(hasPermission("SUPER_ADMIN", "superAdmin.access"), true);
        assert.equal(hasPermission("SUPER_ADMIN", "tenants.manage"), true);
        summary.checks += 1;

        throw ROLLBACK;
      },
      { timeout: 30_000, maxWait: 10_000 },
    );

    assert.fail("The synthetic transaction should have rolled back");
  } catch (error) {
    if (error !== ROLLBACK) throw error;
  }

  const leftover = await prisma.user.count({
    where: { id: { in: [ids.staff, ids.userA, ids.userB] } },
  });
  assert.equal(leftover, 0, "Synthetic test rows must be rolled back");
  console.log(`PASS  database isolation checks (${summary.checks} assertions, rolled back)`);
  passed += 1;

  await prisma.$disconnect();
}

async function main() {
  console.log("SEC-06 tenant isolation regression test");
  await pureChecks();
  await databaseChecks();
  console.log(`\n${passed} test groups passed`);
}

main().catch((error) => {
  console.error("\nFAIL", error);
  process.exitCode = 1;
});
