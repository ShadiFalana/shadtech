"use server";

import { randomUUID } from "node:crypto";
import { TicketPriority, type Prisma } from "@prisma/client";
import { getSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { notifyTicketCreated, revalidateTicketNotificationPaths } from "@/lib/notifications";
import { z } from "zod";
import { revalidatePath } from "next/cache";

const schema = z.object({
  subject: z.string().min(3),
  description: z.string().min(5),
  priority: z.enum(TicketPriority).default(TicketPriority.MEDIUM),
  category: z.string().optional(),
});

const MAX_NUMBER_ATTEMPTS = 5;

function nextTicketNumber() {
  return `ST-${randomUUID().replace(/-/g, "").slice(0, 12).toUpperCase()}`;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    Boolean(error) &&
    typeof error === "object" &&
    (error as { code?: unknown }).code === "P2002"
  );
}

async function createTicketWithNumber(data: Prisma.SupportTicketUncheckedCreateInput) {
  for (let attempt = 0; attempt < MAX_NUMBER_ATTEMPTS; attempt += 1) {
    try {
      return await prisma.supportTicket.create({
        data: { ...data, ticketNumber: nextTicketNumber() },
      });
    } catch (error) {
      if (isUniqueViolation(error) && attempt < MAX_NUMBER_ATTEMPTS - 1) continue;
      throw error;
    }
  }
  throw new Error("TICKET_NUMBER_RETRY_EXHAUSTED");
}

export async function createTicket(formData: FormData) {
  const session = await getSession();
  if (!session) return { ok: false as const, errorKey: "errors.unauthorized" as const };
  const profile = await prisma.customerProfile.findUnique({ where: { userId: session.user.id } });
  if (!profile) return { ok: false as const, errorKey: "errors.noProfile" as const };

  const parsed = schema.safeParse({
    subject: formData.get("subject"),
    description: formData.get("description"),
    priority: formData.get("priority"),
    category: formData.get("category") || undefined,
  });
  if (!parsed.success) return { ok: false as const, errorKey: "forms.validationError" as const };

  const ticket = await createTicketWithNumber({
    customerId: profile.id,
    subject: parsed.data.subject,
    description: parsed.data.description,
    priority: parsed.data.priority,
    category: parsed.data.category,
  });
  await prisma.ticketActivityLog.create({
    data: { ticketId: ticket.id, actorId: session.user.id, action: "CREATED" },
  });
  // Only after the ticket row is confirmed in the database do we create notifications.
  await notifyTicketCreated({ ticketId: ticket.id, subject: ticket.subject, actorId: session.user.id });
  revalidatePath("/dashboard/tickets");
  revalidatePath("/support/tickets");
  revalidatePath("/admin/tickets");
  revalidateTicketNotificationPaths();
  return { ok: true, id: ticket.id };
}
