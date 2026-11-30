/**
 * Central tenant / record-ownership predicates.
 *
 * ShadTech does not yet model an organization key on business records, so the
 * enforced boundary today is the customer account (`CustomerProfile`). Every
 * customer-facing read or write must pass through one of these helpers instead
 * of comparing ids inline, so the rule is stated once and can be regression
 * tested.
 *
 * These functions are pure (no Prisma, no Next.js imports) so they can be used
 * from Server Components, Server Actions, route handlers, and tests.
 */

export type RoleLike = string | null | undefined;

/** Roles that work the support queue and may see every ticket. */
export const TICKET_STAFF_ROLES = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"] as const;

export type TicketStaffRole = (typeof TICKET_STAFF_ROLES)[number];

export function isTicketStaff(role: RoleLike): role is TicketStaffRole {
  return (
    role === "SUPER_ADMIN" ||
    role === "ADMIN" ||
    role === "SUPPORT_AGENT"
  );
}

/** True when the signed-in customer profile owns the record's `customerId`. */
export function ownsCustomerRecord(
  customerProfileId: string | null | undefined,
  recordCustomerId: string | null | undefined,
): boolean {
  return Boolean(customerProfileId) && customerProfileId === recordCustomerId;
}

/** True when the signed-in user owns a user-keyed record (notification, AI chat). */
export function ownsUserRecord(
  userId: string | null | undefined,
  recordUserId: string | null | undefined,
): boolean {
  return Boolean(userId) && userId === recordUserId;
}

/**
 * Read/reply access to a ticket: staff see every ticket, a customer only sees
 * tickets attached to their own profile.
 */
export function canReadTicket(input: {
  role: RoleLike;
  customerProfileId?: string | null;
  ticket: { customerId: string };
}): boolean {
  if (isTicketStaff(input.role)) return true;
  return ownsCustomerRecord(input.customerProfileId, input.ticket.customerId);
}

/** Status, priority, and assignment changes are staff-only. */
export function canManageTicket(role: RoleLike): boolean {
  return isTicketStaff(role);
}

/** A ticket may only be assigned to a support-capable staff account. */
export function isAssignableTicketStaff(role: RoleLike): boolean {
  return isTicketStaff(role);
}

/**
 * Reusable Prisma `where` fragment for an id-addressed customer record.
 * Using `findFirst` with both keys prevents an id swap from returning another
 * customer's row.
 */
export function customerRecordWhere(customerProfileId: string, id: string) {
  return { id, customerId: customerProfileId };
}
