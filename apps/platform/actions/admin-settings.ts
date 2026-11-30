"use server";

import { requirePermission } from "@/lib/session";
import { prisma } from "@/lib/db";
import { writeAudit } from "@/lib/audit";
import { revalidatePath } from "next/cache";

/** Only these keys may be written through the settings form. */
const EDITABLE_SETTING_KEYS = [
  "company_name",
  "company_email",
  "company_phone",
  "openrouter_model",
  "public_ai_enabled",
] as const;

const allowedKeys = new Set<string>(EDITABLE_SETTING_KEYS);
const PLATFORM_SETTING_KEYS = new Set<string>(["openrouter_model", "public_ai_enabled"]);
const MODEL_PATTERN = /^[A-Za-z0-9._:/-]{1,120}$/;
const BOOLEAN_VALUES = new Set(["true", "false"]);

export async function saveSetting(formData: FormData) {
  const session = await requirePermission("settings.manage", "admin");
  const key = String(formData.get("key") ?? "");
  const value = String(formData.get("value") ?? "").trim();

  if (PLATFORM_SETTING_KEYS.has(key)) {
    await requirePermission("superAdmin.access", "admin");
  }
  if (!allowedKeys.has(key)) {
    return { ok: false as const, errorKey: "errors.forbidden" };
  }
  if (!value || value.length > 500) {
    return { ok: false as const, errorKey: "forms.validationError" };
  }
  if (key === "openrouter_model" && !MODEL_PATTERN.test(value)) {
    return { ok: false as const, errorKey: "forms.validationError" };
  }
  if (key === "public_ai_enabled" && !BOOLEAN_VALUES.has(value.toLowerCase())) {
    return { ok: false as const, errorKey: "forms.validationError" };
  }

  await prisma.systemSetting.upsert({
    where: { key },
    update: { value: key === "public_ai_enabled" ? value.toLowerCase() : value },
    create: { key, value: key === "public_ai_enabled" ? value.toLowerCase() : value },
  });
  await writeAudit({
    actorId: session.user.id,
    action: "settings.update",
    entity: "systemSetting",
    entityId: key,
    details: `key=${key}`,
  });

  revalidatePath("/admin/settings");
  revalidatePath("/admin/ai-settings");
  return { ok: true as const };
}

/** Removes every saved answer so the next identical question is answered fresh. */
export async function clearAiCache() {
  const session = await requirePermission("settings.manage", "admin");
  await requirePermission("superAdmin.access", "admin");
  const result = await prisma.aICachedAnswer.deleteMany();
  await writeAudit({
    actorId: session.user.id,
    action: "ai.cache.clear",
    entity: "aICachedAnswer",
    details: `deleted=${result.count}`,
  });
  revalidatePath("/admin/ai-settings");
}
