"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeAudit, writeAuditEvent } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { requireCustomerProfile, requirePermission } from "@/lib/session";

/**
 * ServiceRequest.status is a plain String column. These are the only states the
 * staff/admin lifecycle recognises; anything else in the database is rejected.
 */
const statusSchema = z.enum(["PENDING", "IN_PROGRESS", "COMPLETED", "CLOSED"]);

const schema = z.object({
  serviceRequestId: z.string().min(1),
  status: statusSchema,
});

type ServiceRequestStatus = z.infer<typeof statusSchema>;

/** Target state -> states it is legal to move from. */
const allowedFrom: Record<ServiceRequestStatus, readonly ServiceRequestStatus[]> = {
  PENDING: [],
  IN_PROGRESS: ["PENDING"],
  COMPLETED: ["IN_PROGRESS"],
  CLOSED: ["PENDING", "IN_PROGRESS", "COMPLETED"],
};

/**
 * Move a service request along the staff/admin lifecycle.
 *
 * The caller supplies only a row id and the desired state. Authorization is
 * re-checked server-side, the row is re-read from the database, and the write
 * is conditional on the current state so two concurrent transitions cannot
 * both succeed.
 */
export async function updateServiceRequestStatus(formData: FormData) {
  // Support agents and administrators both carry `tickets.manage`. Using the
  // staff login type keeps support agents on their own login route; an admin
  // session is accepted because requireAuth only checks the active session.
  const session = await requirePermission("tickets.manage", "staff");

  const parsed = schema.safeParse({
    serviceRequestId: formData.get("serviceRequestId"),
    status: formData.get("status"),
  });
  if (!parsed.success) {
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  const { serviceRequestId, status } = parsed.data;
  const request = await prisma.serviceRequest.findUnique({
    where: { id: serviceRequestId },
    select: {
      id: true,
      status: true,
      service: { select: { name: true } },
      customer: { select: { user: { select: { email: true } } } },
    },
  });
  if (!request) {
    return { ok: false as const, errorKey: "errors.notFound" as const };
  }

  const knownStatuses: readonly string[] = statusSchema.options;
  if (!knownStatuses.includes(request.status)) {
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  const from = request.status as ServiceRequestStatus;
  const permitted = allowedFrom[status];
  if (permitted.length === 0 || !permitted.includes(from)) {
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  const updated = await prisma.serviceRequest.updateMany({
    where: { id: request.id, status: { in: [...permitted] } },
    data: { status },
  });
  if (updated.count !== 1) {
    // Another transition won the race (or the row was removed).
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  await writeAudit({
    actorId: session.user.id,
    action: "serviceRequest.status",
    entity: "serviceRequest",
    entityId: request.id,
    details: `${from} -> ${status}`,
  });

  revalidatePath("/support/service-requests");
  revalidatePath("/admin/service-requests");
  revalidatePath("/dashboard/services");
  return { ok: true as const };
}

/**
 * Let a customer abandon their own request while it is still pending. The
 * caller supplies only the row id; ownership and the starting state are both
 * re-checked server-side before the conditional write.
 */
export async function cancelOwnServiceRequest(formData: FormData) {
  const { session, profile } = await requireCustomerProfile();

  const parsed = z.object({ id: z.string().min(1) }).safeParse({ id: formData.get("id") });
  if (!parsed.success) {
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  const { id } = parsed.data;
  const request = await prisma.serviceRequest.findFirst({
    where: { id, customerId: profile.id },
    select: { id: true, status: true },
  });
  if (!request) {
    return { ok: false as const, errorKey: "errors.notFound" as const };
  }
  if (request.status !== "PENDING") {
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  const updated = await prisma.serviceRequest.updateMany({
    where: { id: request.id, customerId: profile.id, status: "PENDING" },
    data: { status: "CLOSED" },
  });
  if (updated.count !== 1) {
    return { ok: false as const, errorKey: "forms.validationError" as const };
  }

  await writeAuditEvent({
    actorId: session.user.id,
    action: "serviceRequest.cancel",
    entity: "serviceRequest",
    entityId: request.id,
    details: "PENDING -> CLOSED",
  });

  revalidatePath("/support/service-requests");
  revalidatePath("/admin/service-requests");
  revalidatePath("/dashboard/services");
  return { ok: true as const };
}
