"use server";
import { writeAuditEvent } from "@/lib/audit";
import { requirePermission, requireRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { z } from "zod";
import { revalidatePath } from "next/cache";

const problemSchema = z.object({ title: z.string().min(2), description: z.string().min(3), rootCause: z.string().optional(), workaround: z.string().optional(), priority: z.string().optional() });
const problemIdSchema = z.object({ id: z.string().min(1) });
const changeSchema = z.object({ title: z.string().min(2), description: z.string().min(3), risk: z.string().optional(), implementationPlan: z.string().optional(), rollbackPlan: z.string().optional() });
const slaSchema = z.object({ name: z.string().min(2), responseMinutes: z.coerce.number().min(1), resolutionMinutes: z.coerce.number().min(1) });

export async function createProblem(formData: FormData) {
  await requireRole(["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"]);
  const parsed = problemSchema.safeParse({ title: formData.get("title"), description: formData.get("description"), rootCause: formData.get("rootCause") || undefined, workaround: formData.get("workaround") || undefined, priority: formData.get("priority") || undefined });
  if (!parsed.success) return { ok: false, error: "Invalid input" };
  await prisma.problem.create({ data: parsed.data });
  revalidatePath("/admin/problems");
  return { ok: true };
}
export async function deleteProblem(formData: FormData) {
  await requireRole(["SUPER_ADMIN", "ADMIN"]);
  await prisma.problem.delete({ where: { id: String(formData.get("id")) } });
  revalidatePath("/admin/problems");
  return { ok: true };
}
export async function startProblem(formData: FormData) {
  const session = await requirePermission("tickets.manage", "admin");
  const parsed = problemIdSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return { ok: false, errorKey: "forms.validationError" };

  const updated = await prisma.problem.updateMany({
    where: { id: parsed.data.id, status: "OPEN" },
    data: { status: "IN_PROGRESS" },
  });
  if (updated.count !== 1) return { ok: false, errorKey: "forms.validationError" };

  await writeAuditEvent({
    actorId: session.user.id,
    action: "problem.start",
    entity: "problem",
    entityId: parsed.data.id,
    details: "OPEN -> IN_PROGRESS",
  });

  revalidatePath("/admin/problems");
  return { ok: true };
}
export async function resolveProblem(formData: FormData) {
  const session = await requirePermission("tickets.manage", "admin");
  const parsed = problemIdSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return { ok: false, errorKey: "forms.validationError" };

  const updated = await prisma.problem.updateMany({
    where: { id: parsed.data.id, status: "IN_PROGRESS" },
    data: { status: "RESOLVED" },
  });
  if (updated.count !== 1) return { ok: false, errorKey: "forms.validationError" };

  await writeAuditEvent({
    actorId: session.user.id,
    action: "problem.resolve",
    entity: "problem",
    entityId: parsed.data.id,
    details: "IN_PROGRESS -> RESOLVED",
  });

  revalidatePath("/admin/problems");
  return { ok: true };
}
export async function createChange(formData: FormData) {
  await requireRole(["SUPER_ADMIN", "ADMIN"]);
  const parsed = changeSchema.safeParse({ title: formData.get("title"), description: formData.get("description"), risk: formData.get("risk") || undefined, implementationPlan: formData.get("implementationPlan") || undefined, rollbackPlan: formData.get("rollbackPlan") || undefined });
  if (!parsed.success) return { ok: false, error: "Invalid input" };
  await prisma.changeRequest.create({ data: parsed.data });
  revalidatePath("/admin/changes");
  return { ok: true };
}
export async function deleteChange(formData: FormData) {
  await requireRole(["SUPER_ADMIN", "ADMIN"]);
  await prisma.changeRequest.delete({ where: { id: String(formData.get("id")) } });
  revalidatePath("/admin/changes");
  return { ok: true };
}
export async function createSLA(formData: FormData) {
  await requireRole(["SUPER_ADMIN", "ADMIN"]);
  const parsed = slaSchema.safeParse({ name: formData.get("name"), responseMinutes: formData.get("responseMinutes"), resolutionMinutes: formData.get("resolutionMinutes") });
  if (!parsed.success) return { ok: false, error: "Invalid input" };
  await prisma.sLAPolicy.create({ data: parsed.data });
  revalidatePath("/admin/sla");
  return { ok: true };
}
export async function deleteSLA(formData: FormData) {
  await requireRole(["SUPER_ADMIN", "ADMIN"]);
  await prisma.sLAPolicy.delete({ where: { id: String(formData.get("id")) } });
  revalidatePath("/admin/sla");
  return { ok: true };
}
