import { describe, expect, it } from "vitest";
import {
  TICKET_STAFF_ROLES,
  canManageTicket,
  canReadTicket,
  customerRecordWhere,
  isAssignableTicketStaff,
  isTicketStaff,
  ownsCustomerRecord,
  ownsUserRecord,
} from "@/lib/tenant-access";

/**
 * Regression coverage for the boundary that actually exists today: per-user
 * ownership through `CustomerProfile`, plus staff roles for the support queue.
 * This file intentionally makes no claim about organization-level tenancy.
 */
describe("tenant-access customer-account boundary", () => {
  it("keeps ticket staff limited to support-capable roles", () => {
    expect(TICKET_STAFF_ROLES).toEqual(["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"]);
    expect(isTicketStaff("SUPER_ADMIN")).toBe(true);
    expect(isTicketStaff("ADMIN")).toBe(true);
    expect(isTicketStaff("SUPPORT_AGENT")).toBe(true);
    expect(isTicketStaff("CONTENT_MANAGER")).toBe(false);
    expect(isTicketStaff("CUSTOMER")).toBe(false);
    expect(isTicketStaff(null)).toBe(false);
  });

  it("requires an owned, non-empty customer profile id", () => {
    expect(ownsCustomerRecord("profile-1", "profile-1")).toBe(true);
    expect(ownsCustomerRecord("profile-1", "profile-2")).toBe(false);
    expect(ownsCustomerRecord(null, "profile-1")).toBe(false);
    expect(ownsCustomerRecord("", "")).toBe(false);
  });

  it("requires an owned, non-empty user id", () => {
    expect(ownsUserRecord("user-1", "user-1")).toBe(true);
    expect(ownsUserRecord("user-1", "user-2")).toBe(false);
    expect(ownsUserRecord(undefined, "user-1")).toBe(false);
  });

  it("lets staff read every ticket and other roles read only their own", () => {
    const ticket = { customerId: "profile-1" };

    expect(canReadTicket({ role: "ADMIN", ticket })).toBe(true);
    expect(canReadTicket({ role: "SUPPORT_AGENT", ticket })).toBe(true);
    expect(canReadTicket({ role: "CUSTOMER", customerProfileId: "profile-1", ticket })).toBe(true);
    expect(canReadTicket({ role: "CUSTOMER", customerProfileId: "profile-2", ticket })).toBe(false);
    expect(canReadTicket({ role: "CONTENT_MANAGER", customerProfileId: "profile-1", ticket })).toBe(true);
    expect(canReadTicket({ role: "CONTENT_MANAGER", customerProfileId: "profile-2", ticket })).toBe(false);
  });

  it("keeps ticket mutation and assignment staff-only", () => {
    expect(canManageTicket("ADMIN")).toBe(true);
    expect(canManageTicket("SUPPORT_AGENT")).toBe(true);
    expect(canManageTicket("CUSTOMER")).toBe(false);
    expect(canManageTicket("CONTENT_MANAGER")).toBe(false);

    expect(isAssignableTicketStaff("SUPPORT_AGENT")).toBe(true);
    expect(isAssignableTicketStaff("CUSTOMER")).toBe(false);
  });

  it("scopes id lookups to both the record id and owner id", () => {
    expect(customerRecordWhere("profile-1", "ticket-1")).toEqual({
      id: "ticket-1",
      customerId: "profile-1",
    });
  });
});
