"use server";

import { requirePermission } from "@/lib/session";
import { prisma } from "@/lib/db";
import { notifyTicketAttachment } from "@/lib/notification-events";
import { revalidateTicketNotificationPaths } from "@/lib/notifications";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const schema = z.object({
  ticketId: z.string().min(1),
  fileName: z.string().trim().min(1).max(180),
  // `z.url()` alone accepts javascript:/data: schemes, which must never be stored
  // as a clickable attachment link.
  fileUrl: z.string().trim().max(2000).url({ protocol: /^https?$/ }),
  mimeType: z.string().trim().max(120).optional(),
  fileSize: z.coerce.number().int().nonnegative().optional(),
});

export async function addTicketAttachment(formData: FormData) {
  const session = await requirePermission("tickets.manage", "staff");
  const parsed = schema.safeParse({
    ticketId: formData.get("ticketId"),
    fileName: formData.get("fileName"),
    fileUrl: formData.get("fileUrl"),
    mimeType: String(formData.get("mimeType") ?? "").trim() || undefined,
    fileSize: String(formData.get("fileSize") ?? "").trim() || undefined,
  });
  if (!parsed.success) return { ok: false as const, error: "validation" as const };

  const ticket = await prisma.supportTicket.findUnique({ where: { id: parsed.data.ticketId } });
  if (!ticket) return { ok: false as const, error: "notFound" as const };

  await prisma.ticketAttachment.create({
    data: {
      ticketId: parsed.data.ticketId,
      fileName: parsed.data.fileName,
      fileUrl: parsed.data.fileUrl,
      mimeType: parsed.data.mimeType ?? null,
      fileSize: parsed.data.fileSize ?? null,
      uploadedBy: session.user.id,
    },
  });
  await prisma.ticketActivityLog.create({
    data: {
      ticketId: parsed.data.ticketId,
      action: "ATTACHMENT_REFERENCE_ADDED",
      details: parsed.data.fileName,
    },
  });

  await notifyTicketAttachment(
    parsed.data.ticketId,
    session.user.id,
    parsed.data.fileName,
  );

  revalidatePath(`/support/tickets/${parsed.data.ticketId}`);
  revalidatePath(`/admin/tickets/${parsed.data.ticketId}`);
  revalidatePath(`/dashboard/tickets/${parsed.data.ticketId}`);
  revalidateTicketNotificationPaths();
  return { ok: true as const };
}
