"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeAuditEvent } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/session";

const idSchema = z.object({ id: z.string().trim().min(1) });

/** Only these invoice states may be reconciled or cancelled. */
const OPEN_STATUSES = ["DRAFT", "PENDING", "OVERDUE"] as const;

type ActionResult = { ok: true } | { ok: false; errorKey: string };

function revalidateInvoicePaths() {
  revalidatePath("/admin/invoices");
  revalidatePath("/dashboard/invoices");
}

/**
 * Record an administrator's manual confirmation that an invoice has been paid.
 * This only reconciles existing SUCCESS payments; it never creates a payment,
 * charges a customer, issues a refund, or calls a payment provider.
 */
export async function reconcileInvoicePaid(formData: FormData): Promise<ActionResult> {
  const session = await requirePermission("settings.manage", "admin");
  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return { ok: false, errorKey: "forms.validationError" };

  const invoice = await prisma.invoice.findUnique({
    where: { id: parsed.data.id },
    include: {
      payments: { where: { status: "SUCCESS" }, select: { amount: true } },
    },
  });
  if (!invoice) return { ok: false, errorKey: "errors.notFound" };
  if (invoice.status === "PAID" || invoice.status === "CANCELLED") {
    return { ok: false, errorKey: "errors.generic" };
  }

  const settled = invoice.payments.reduce((total, payment) => total + payment.amount, 0);
  if (settled < invoice.amount) return { ok: false, errorKey: "errors.generic" };

  const updated = await prisma.invoice.updateMany({
    where: { id: invoice.id, status: { in: [...OPEN_STATUSES] } },
    data: { status: "PAID", paidAt: new Date() },
  });
  if (updated.count !== 1) return { ok: false, errorKey: "errors.generic" };

  await writeAuditEvent({
    actorId: session.user.id,
    action: "invoice.reconcilePaid",
    entity: "invoice",
    entityId: invoice.id,
    details: `settled=${settled}; amount=${invoice.amount}`,
  });
  revalidateInvoicePaths();
  return { ok: true };
}

/** Cancel a non-final invoice without modifying any payment records. */
export async function cancelInvoice(formData: FormData): Promise<ActionResult> {
  const session = await requirePermission("settings.manage", "admin");
  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return { ok: false, errorKey: "forms.validationError" };

  const invoice = await prisma.invoice.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, status: true },
  });
  if (!invoice) return { ok: false, errorKey: "errors.notFound" };
  if (invoice.status === "PAID" || invoice.status === "CANCELLED") {
    return { ok: false, errorKey: "errors.generic" };
  }

  const updated = await prisma.invoice.updateMany({
    where: { id: invoice.id, status: { in: [...OPEN_STATUSES] } },
    data: { status: "CANCELLED" },
  });
  if (updated.count !== 1) return { ok: false, errorKey: "errors.generic" };

  await writeAuditEvent({
    actorId: session.user.id,
    action: "invoice.cancel",
    entity: "invoice",
    entityId: invoice.id,
    details: `from=${invoice.status}`,
  });
  revalidateInvoicePaths();
  return { ok: true };
}
