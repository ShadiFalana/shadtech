"use server";

import { prisma } from "@/lib/db";
import { headers } from "next/headers";
import { resolveClientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/lib/rate-limit";
import { z } from "zod";

const schema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(180),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(160).optional(),
  serviceInterest: z.string().trim().max(120).optional(),
  subject: z.string().trim().min(2).max(160),
  message: z.string().trim().min(10).max(4000),
});

const RATE_LIMIT = 5;
const WINDOW_MS = 10 * 60_000;

export async function submitContact(formData: FormData) {
  if (String(formData.get("website") ?? "").trim()) return { ok: true };
  const hdrs = await headers();
  const ip = resolveClientIp(hdrs) ?? "unknown";
  const limit = await checkRateLimit(ip, { limit: RATE_LIMIT, windowMs: WINDOW_MS });
  if (!limit.allowed) return { ok: false as const, error: "forms.rateLimitError" as const };

  const parsed = schema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    phone: String(formData.get("phone") ?? "").trim() || undefined,
    company: String(formData.get("company") ?? "").trim() || undefined,
    serviceInterest: String(formData.get("serviceInterest") ?? "").trim() || undefined,
    subject: formData.get("subject"),
    message: formData.get("message"),
  });
  if (!parsed.success) return { ok: false as const, error: "forms.validationError" as const };
  await prisma.contactMessage.create({ data: parsed.data });
  return { ok: true };
}
