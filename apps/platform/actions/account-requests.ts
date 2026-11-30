"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { normaliseRole, staffRoles } from "@/lib/permissions";
import { getSession, requirePermission } from "@/lib/session";

const publicRequestSchema = z.object({
  requestedRole: z.enum(["ADMIN", "SUPPORT_AGENT", "CONTENT_MANAGER"]),
  note: z.string().trim().max(500).optional(),
});

const reviewSchema = z.object({
  requestId: z.string().min(1),
  decision: z.enum(["APPROVED", "REJECTED"]),
});

const RETRY_LIMIT = 3;

function customerError(key: string) {
  return { ok: false as const, errorKey: key };
}

function isSerializationFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  if (code === "P2034" || code === "P2031") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /serialization|deadlock|could not serialize|write conflict/i.test(message);
}

export async function submitAccountRequest(formData: FormData) {
  const session = await getSession();
  if (!session) return customerError("errors.unauthorized");

  const currentRole = normaliseRole((session.user as { role?: string }).role);
  if (currentRole !== "CUSTOMER") return customerError("admin.alreadyRequested");

  const parsed = publicRequestSchema.safeParse({
    requestedRole: formData.get("requestedRole"),
    note: String(formData.get("note") ?? "").trim() || undefined,
  });
  if (!parsed.success) return customerError("forms.validationError");

  const existing = await prisma.accountRequest.findUnique({
    where: { userId: session.user.id },
    select: { id: true },
  });
  if (existing) return customerError("admin.alreadyRequested");

  await prisma.accountRequest.create({
    data: {
      userId: session.user.id,
      requestedRole: parsed.data.requestedRole,
      note: parsed.data.note,
    },
  });

  revalidatePath("/admin/account-requests");
  return { ok: true as const };
}

export async function reviewAccountRequest(formData: FormData) {
  const session = await requirePermission("users.manage", "admin");
  const actorRole = normaliseRole((session.user as { role?: string }).role);

  const parsed = reviewSchema.safeParse({
    requestId: formData.get("requestId"),
    decision: formData.get("decision"),
  });
  if (!parsed.success) return customerError("forms.validationError");

  const { requestId, decision } = parsed.data;
  const reviewedAt = new Date();

  for (let attempt = 0; ; attempt += 1) {
    try {
      // The authoritative re-read, the conditional claim and every dependent
      // effect share one Serializable transaction. A second reviewer either
      // sees a non-PENDING row or loses the conditional update.
      const outcome = await prisma.$transaction(
        async (tx) => {
          const request = await tx.accountRequest.findUnique({
            where: { id: requestId },
            include: { user: { select: { id: true, email: true, role: true } } },
          });
          if (!request) return { ok: false as const, errorKey: "errors.notFound" };
          if (request.status !== "PENDING") {
            return { ok: false as const, errorKey: "admin.requestNotPending" };
          }

          // Every requestable role is privileged staff; only a Super Admin may grant one.
          if (
            decision === "APPROVED" &&
            staffRoles.includes(request.requestedRole) &&
            actorRole !== "SUPER_ADMIN"
          ) {
            return { ok: false as const, errorKey: "admin.cannotGrantSuperAdmin" };
          }

          const claimed = await tx.accountRequest.updateMany({
            where: { id: request.id, status: "PENDING" },
            data: {
              status: decision,
              reviewedById: session.user.id,
              reviewedAt,
            },
          });
          if (claimed.count !== 1) {
            return { ok: false as const, errorKey: "admin.requestNotPending" };
          }

          if (decision === "APPROVED") {
            await tx.user.update({
              where: { id: request.userId },
              data: { role: request.requestedRole },
            });
            if (staffRoles.includes(request.requestedRole)) {
              await tx.employeeProfile.upsert({
                where: { userId: request.userId },
                update: {},
                create: { userId: request.userId },
              });
            }
            await tx.session.deleteMany({ where: { userId: request.userId } });
          }

          await writeAudit(
            {
              actorId: session.user.id,
              action: decision === "APPROVED" ? "account_request.approve" : "account_request.reject",
              entity: "accountRequest",
              entityId: request.id,
              details:
                decision === "APPROVED"
                  ? `${request.user.email} -> ${request.requestedRole}`
                  : request.user.email,
            },
            tx,
          );

          return { ok: true as const };
        },
        { isolationLevel: "Serializable" },
      );

      if (!outcome.ok) return customerError(outcome.errorKey);

      revalidatePath("/admin/account-requests");
      revalidatePath("/admin/users");
      revalidatePath("/super-admin/users");
      revalidatePath("/dashboard");
      return {
        ok: true as const,
        errorKey: decision === "APPROVED" ? "admin.requestApproved" : "admin.requestRejected",
      };
    } catch (error) {
      if (isSerializationFailure(error) && attempt < RETRY_LIMIT) continue;
      return customerError("common.error");
    }
  }
}
