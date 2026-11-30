import "server-only";

import { prisma } from "@/lib/db";
import { getDictionary, type Locale } from "@/lib/dictionaries";
import { getServerDictionary } from "@/lib/server-i18n";
import { isTicketStaff } from "@/lib/tenant-access";

/**
 * Server-only notification producers for ticket events.
 *
 * These helpers are deliberately side-effects-only: every failure is swallowed
 * and logged with structured, non-sensitive fields so a notification write can
 * never break the primary ticket mutation that triggered it.
 */

type Recipient = {
  userId: string;
  role: string;
  locale?: Locale;
};

type NotificationDraft = {
  userId: string;
  title: string;
  body: string;
  type: string;
  link: string;
};

const MAX_DETAIL_LENGTH = 160;
const TICKET_STAFF_ROLES = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"] as const;

function asLocale(value: string): Locale {
  return value === "AR" ? "ar" : "en";
}

/** Role-appropriate, same-origin ticket link; never expose a customer route to staff. */
function ticketLink(role: string, ticketId: string): string {
  if (isTicketStaff(role)) {
    return role === "SUPPORT_AGENT"
      ? `/support/tickets/${ticketId}`
      : `/admin/tickets/${ticketId}`;
  }
  return `/dashboard/tickets/${ticketId}`;
}

/** Fill `{placeholder}` tokens in dictionary strings with already-sanitized values. */
function interpolate(template: string, values: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z]+)\}/g, (token, key: string) => values[key] ?? token);
}

/** Keep notification previews short and free of control characters. */
function safeDetail(value: string): string | undefined {
  const normalized = value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) return undefined;
  return normalized.length > MAX_DETAIL_LENGTH
    ? `${normalized.slice(0, MAX_DETAIL_LENGTH - 1)}…`
    : normalized;
}

/** Log only an event name and error class — never identifiers, messages, stacks or payloads. */
function logFailure(event: string, error: unknown) {
  console.error(
    JSON.stringify({
      source: "notification-events",
      level: "error",
      event,
      errorType: error instanceof Error ? error.name : typeof error,
    }),
  );
}

async function loadTicket(ticketId: string) {
  return prisma.supportTicket.findUnique({
    where: { id: ticketId },
    select: {
      id: true,
      customer: { select: { userId: true, locale: true } },
      assignedTo: { select: { id: true, role: true } },
    },
  });
}

/** One row per user, and never a notification to the actor themselves. */
function uniqueRecipients(recipients: Recipient[], actorUserId: string): Recipient[] {
  return Array.from(
    new Map(
      recipients
        .filter((recipient) => recipient.userId !== actorUserId)
        .map((recipient) => [recipient.userId, recipient]),
    ).values(),
  );
}

async function commit(drafts: NotificationDraft[]) {
  if (drafts.length === 0) return;
  await prisma.notification.createMany({ data: drafts });
}

/**
 * Notify about a ticket reply. Public replies reach the customer and the
 * assignee; internal notes stay with staff (assignee included) and never reach
 * the customer.
 */
export async function notifyTicketReply(
  ticketId: string,
  actorUserId: string,
  excerpt: string,
  options: { isInternal?: boolean } = {},
) {
  const isInternal = options.isInternal === true;
  try {
    const ticket = await loadTicket(ticketId);
    if (!ticket) return;

    const detail = safeDetail(excerpt);
    const staffDictionary = await getServerDictionary();
    const recipients: Recipient[] = [];

    if (isInternal) {
      const members = await prisma.user.findMany({
        where: { role: { in: [...TICKET_STAFF_ROLES] }, id: { not: actorUserId } },
        select: { id: true, role: true },
      });
      recipients.push(...members.map((member) => ({ userId: member.id, role: member.role })));
      if (ticket.assignedTo) {
        recipients.push({ userId: ticket.assignedTo.id, role: ticket.assignedTo.role });
      }
    } else {
      recipients.push({
        userId: ticket.customer.userId,
        role: "CUSTOMER",
        locale: asLocale(ticket.customer.locale),
      });
      if (ticket.assignedTo) {
        recipients.push({ userId: ticket.assignedTo.id, role: ticket.assignedTo.role });
      }
    }

    const drafts = uniqueRecipients(recipients, actorUserId).map((recipient) => {
      const dictionary =
        recipient.role === "CUSTOMER" && recipient.locale
          ? getDictionary(recipient.locale)
          : staffDictionary;
      const title = isInternal
        ? dictionary.notifications.ticketInternalNote
        : dictionary.notifications.ticketReply;
      const body = detail
        ? interpolate(
            isInternal
              ? dictionary.notifications.ticketInternalNoteBody
              : dictionary.notifications.ticketReplyBody,
            { excerpt: detail },
          )
        : title;
      return {
        userId: recipient.userId,
        title,
        body,
        type: isInternal ? "ticket.internal_note" : "ticket.reply",
        link: ticketLink(recipient.role, ticket.id),
      };
    });

    await commit(drafts);
  } catch (error) {
    logFailure(isInternal ? "ticket.internal_note" : "ticket.reply", error);
  }
}

/** Notify about a new ticket attachment (staff-initiated in the current UI). */
export async function notifyTicketAttachment(
  ticketId: string,
  actorUserId: string,
  fileName: string,
) {
  try {
    const ticket = await loadTicket(ticketId);
    if (!ticket) return;

    const detail = safeDetail(fileName);
    const staffDictionary = await getServerDictionary();
    const recipients: Recipient[] = [
      {
        userId: ticket.customer.userId,
        role: "CUSTOMER",
        locale: asLocale(ticket.customer.locale),
      },
    ];
    if (ticket.assignedTo) {
      recipients.push({ userId: ticket.assignedTo.id, role: ticket.assignedTo.role });
    }

    const drafts = uniqueRecipients(recipients, actorUserId).map((recipient) => {
      const dictionary =
        recipient.role === "CUSTOMER" && recipient.locale
          ? getDictionary(recipient.locale)
          : staffDictionary;
      return {
        userId: recipient.userId,
        title: dictionary.notifications.ticketAttachment,
        body: detail
          ? interpolate(dictionary.notifications.ticketAttachmentBody, { fileName: detail })
          : dictionary.notifications.ticketAttachment,
        type: "ticket.attachment",
        link: ticketLink(recipient.role, ticket.id),
      };
    });

    await commit(drafts);
  } catch (error) {
    logFailure("ticket.attachment", error);
  }
}
