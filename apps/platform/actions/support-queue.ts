"use server";

import { revalidatePath } from "next/cache";
import { normaliseRole } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/session";
import { writeAudit } from "@/lib/audit";
import { OPEN_TICKET_STATUSES } from "@/lib/support-queue";

const STAFF_ROLES = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"] as const;

/**
 * Atomically assign an unassigned, still-open ticket to the current agent.
 * `updateMany` with `assignedToId: null` guarantees two agents racing for the
 * same ticket cannot both win it.
 */
export async function claimTicket(ticketId: string) {
  const session = await getSession();
  if (!session) return { ok: false as const, errorKey: "errors.unauthorized" };

  const role = normaliseRole((session.user as { role?: string }).role);
  if (!(STAFF_ROLES as readonly string[]).includes(role)) {
    return { ok: false as const, errorKey: "errors.forbidden" };
  }

  const ticket = await prisma.supportTicket.findUnique({
    where: { id: ticketId },
    select: { id: true, assignedToId: true, status: true, subject: true },
  });
  if (!ticket) return { ok: false as const, errorKey: "errors.notFound" };
  if (ticket.assignedToId) return { ok: false as const, errorKey: "errors.forbidden" };
  if (!OPEN_TICKET_STATUSES.includes(ticket.status)) {
    return { ok: false as const, errorKey: "forms.validationError" };
  }

  const claimed = await prisma.supportTicket.updateMany({
    where: { id: ticketId, assignedToId: null, status: { in: OPEN_TICKET_STATUSES } },
    data: { assignedToId: session.user.id },
  });
  if (claimed.count === 0) {
    return { ok: false as const, errorKey: "errors.forbidden" };
  }

  await prisma.ticketActivityLog.create({
    data: {
      ticketId,
      actorId: session.user.id,
      action: "UPDATED",
      details: JSON.stringify({ assignedToId: session.user.id }),
    },
  });
  await writeAudit({
    actorId: session.user.id,
    action: "ticket.claim",
    entity: "supportTicket",
    entityId: ticketId,
    details: ticket.subject,
  });

  revalidatePath("/support/unassigned");
  revalidatePath("/support/my-queue");
  revalidatePath("/support/urgent");
  revalidatePath("/support/tickets");
  revalidatePath(`/support/tickets/${ticketId}`);
  return { ok: true as const };
}
