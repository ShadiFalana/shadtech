"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { writeAuditEvent } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/session";

/** The only SystemSetting key these actions are allowed to write. */
const MAINTENANCE_SETTING_KEY = "maintenance_window";

const maintenanceSchema = z
  .object({
    start: z.string().trim().min(1),
    end: z.string().trim().min(1),
    reason: z.string().trim().min(1).max(500),
    enabled: z.boolean(),
  })
  .superRefine((value, ctx) => {
    const start = new Date(value.start);
    const end = new Date(value.end);

    if (Number.isNaN(start.getTime())) {
      ctx.addIssue({ code: "custom", path: ["start"], message: "Invalid start" });
    }
    if (Number.isNaN(end.getTime())) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "Invalid end" });
    }
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end <= start) {
      ctx.addIssue({ code: "custom", path: ["end"], message: "Invalid window" });
    }
  });

export async function setMaintenanceWindow(formData: FormData) {
  const session = await requirePermission("assets.manage", "admin");

  const parsed = maintenanceSchema.safeParse({
    start: String(formData.get("start") ?? ""),
    end: String(formData.get("end") ?? ""),
    reason: String(formData.get("reason") ?? ""),
    enabled: formData.get("enabled") === "true",
  });
  if (!parsed.success) redirect("/admin/maintenance?error=validation");

  const value = JSON.stringify({
    start: new Date(parsed.data.start).toISOString(),
    end: new Date(parsed.data.end).toISOString(),
    reason: parsed.data.reason,
    enabled: parsed.data.enabled,
  });

  await prisma.systemSetting.upsert({
    where: { key: MAINTENANCE_SETTING_KEY },
    update: { value },
    create: { key: MAINTENANCE_SETTING_KEY, value },
  });
  await writeAuditEvent({
    actorId: session.user.id,
    action: "settings.maintenance.update",
    entity: "systemSetting",
    entityId: MAINTENANCE_SETTING_KEY,
    details: `enabled=${parsed.data.enabled}`,
  });

  revalidatePath("/admin/maintenance");
  revalidatePath("/status");
  redirect("/admin/maintenance?saved=1");
}

export async function clearMaintenanceWindow() {
  const session = await requirePermission("assets.manage", "admin");

  await prisma.systemSetting.deleteMany({ where: { key: MAINTENANCE_SETTING_KEY } });
  await writeAuditEvent({
    actorId: session.user.id,
    action: "settings.maintenance.clear",
    entity: "systemSetting",
    entityId: MAINTENANCE_SETTING_KEY,
  });

  revalidatePath("/admin/maintenance");
  revalidatePath("/status");
  redirect("/admin/maintenance?cleared=1");
}
