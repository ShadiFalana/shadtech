"use server";

import { requirePermission } from "@/lib/session";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { z } from "zod";
import { revalidatePath } from "next/cache";

const schema = z.object({
  name: z.string().min(2),
  slug: z.string().min(2),
  description: z.string().optional(),
  priceMonthly: z.coerce.number().min(0),
  priceYearly: z.coerce.number().min(0),
  isPopular: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export async function createPlan(formData: FormData) {
  const session = await requirePermission("superAdmin.access", "admin");
  const parsed = schema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description") || undefined,
    priceMonthly: formData.get("priceMonthly"),
    priceYearly: formData.get("priceYearly"),
    isPopular: formData.get("isPopular") === "on",
    isActive: formData.get("isActive") === "on",
  });
  if (!parsed.success) return { ok: false, error: "Invalid input" };
  const created = await prisma.subscriptionPlan.create({
    data: {
      name: parsed.data.name,
      slug: parsed.data.slug,
      description: parsed.data.description,
      priceMonthly: parsed.data.priceMonthly,
      priceYearly: parsed.data.priceYearly,
      isPopular: parsed.data.isPopular ?? false,
      isActive: parsed.data.isActive ?? true,
      features: [],
    },
  });
  await writeAudit({
    actorId: session.user.id,
    action: "plan.create",
    entity: "subscriptionPlan",
    entityId: created.id,
    details: `${created.name} (${created.slug})`,
  });
  revalidatePath("/admin/plans");
  revalidatePath("/pricing");
  return { ok: true };
}

export async function deactivatePlan(formData: FormData) {
  const session = await requirePermission("superAdmin.access", "admin");
  const id = String(formData.get("id"));
  await prisma.subscriptionPlan.update({ where: { id }, data: { isActive: false } });
  await writeAudit({
    actorId: session.user.id,
    action: "plan.deactivate",
    entity: "subscriptionPlan",
    entityId: id,
    details: `id=${id}`,
  });
  revalidatePath("/admin/plans");
  revalidatePath("/pricing");
  return { ok: true };
}
