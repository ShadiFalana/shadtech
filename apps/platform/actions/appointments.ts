"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeAuditEvent } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/session";

/** Only these two terminal states can be set directly from the calendar. */
const schema = z.object({
  id: z.string().min(1),
  status: z.enum(["COMPLETED", "CANCELLED"]),
});

export async function setAppointmentStatus(formData: FormData) {
  const session = await requirePermission("tickets.manage", "staff");

  const parsed = schema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
  });
  if (!parsed.success) {
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  const { id, status } = parsed.data;
  const appointment = await prisma.appointment.findUnique({
    where: { id },
    select: { id: true, status: true, startsAt: true, endsAt: true },
  });
  if (!appointment) {
    return { ok: false as const, errorKey: "errors.notFound" as const };
  }

  if (appointment.status !== "SCHEDULED") {
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  // Completion is only meaningful once the scheduled slot has finished.
  // Cancellation remains available for any SCHEDULED appointment.
  if (status === "COMPLETED") {
    const endsAt = appointment.endsAt ?? appointment.startsAt;
    if (Date.now() < endsAt.getTime()) {
      return { ok: false as const, errorKey: "forms.validationError" as const };
    }
  }

  const updated = await prisma.appointment.updateMany({
    where: { id: appointment.id, status: "SCHEDULED" },
    data: { status },
  });
  if (updated.count !== 1) {
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  await writeAuditEvent({
    actorId: session.user.id,
    action: "appointment.status",
    entity: "appointment",
    entityId: appointment.id,
    details: `SCHEDULED -> ${status}`,
  });

  revalidatePath("/support/appointments");
  revalidatePath("/admin/appointments");
  revalidatePath("/dashboard/appointments");
  return { ok: true as const };
}
