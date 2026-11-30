"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createService, toggleService } from "./admin-services";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/session";
import { requireControlCenterPermission } from "@/lib/super-admin";

/**
 * Control Center service administration. Every export re-checks both the
 * Control Center capability and the SUPER_ADMIN role before touching data;
 * the page-level guard is not an authorization boundary for Server Actions.
 */

type ActionResult = { ok: boolean; errorKey: string };

function failure(errorKey: string): ActionResult {
  return { ok: false, errorKey };
}

function success(errorKey = "common.success"): ActionResult {
  return { ok: true, errorKey };
}

async function authorizeServiceMutation() {
  await requireControlCenterPermission("content.manage");
  return requireSuperAdmin("admin");
}

function revalidateServiceSurfaces() {
  revalidatePath("/super-admin/services");
  revalidatePath("/admin/services");
  revalidatePath("/services");
}

const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : null));

const listField = (maxItems: number, maxLength: number) =>
  z
    .string()
    .max(maxItems * (maxLength + 1))
    .optional()
    .transform((value) =>
      (value ?? "")
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean),
    )
    .refine(
      (items) => items.length <= maxItems && items.every((item) => item.length <= maxLength),
      "Invalid list",
    );

const booleanField = z
  .enum(["true", "false"])
  .transform((value) => value === "true");

const optionalBoolean = (fallback: boolean) =>
  z
    .enum(["true", "false"])
    .optional()
    .transform((value) => (value === undefined ? fallback : value === "true"));

const categoryRef = z
  .string()
  .trim()
  .min(1)
  .optional()
  .transform((value) => value ?? null);

const serviceFields = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
  description: z.string().trim().min(5).max(4000),
  shortDescription: optionalText(240),
  categoryId: categoryRef,
  benefits: listField(20, 160),
  features: listField(20, 160),
  process: listField(20, 160),
  price: z.coerce.number().min(0).max(1_000_000).optional(),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Invalid currency")
    .default("USD"),
  order: z.coerce.number().int().min(0).max(10_000).default(0),
});

const serviceCreateSchema = serviceFields.extend({
  isActive: optionalBoolean(true),
  isFeatured: optionalBoolean(false),
});

const serviceUpdateSchema = serviceFields.extend({
  id: z.string().min(1),
  isActive: booleanField,
  isFeatured: booleanField,
});

const idSchema = z.object({ id: z.string().min(1) });

const categoryFields = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
  description: optionalText(500),
  icon: optionalText(100),
  order: z.coerce.number().int().min(0).max(10_000).default(0),
});

const categoryCreateSchema = categoryFields.extend({
  isActive: optionalBoolean(true),
});

const categoryUpdateSchema = categoryFields.extend({
  id: z.string().min(1),
  isActive: booleanField,
});

const categoryActiveSchema = idSchema.extend({
  isActive: booleanField,
});

type ServiceValues = Omit<z.infer<typeof serviceUpdateSchema>, "id">;

function serviceFormValues(formData: FormData) {
  return {
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description"),
    shortDescription: formData.get("shortDescription") || undefined,
    categoryId: formData.get("categoryId") || undefined,
    benefits: formData.get("benefits") ?? undefined,
    features: formData.get("features") ?? undefined,
    process: formData.get("process") ?? undefined,
    price: formData.get("price") || undefined,
    currency: formData.get("currency") || undefined,
    order: formData.get("order") || undefined,
    isActive: formData.get("isActive"),
    isFeatured: formData.get("isFeatured"),
  };
}

async function slugIsAvailable(slug: string, currentId?: string): Promise<boolean> {
  const existing = await prisma.service.findFirst({
    where: currentId ? { slug, id: { not: currentId } } : { slug },
    select: { id: true },
  });
  return !existing;
}

async function categoryExists(categoryId: string | null): Promise<boolean> {
  if (!categoryId) return true;
  const category = await prisma.serviceCategory.findUnique({
    where: { id: categoryId },
    select: { id: true },
  });
  return Boolean(category);
}

async function persistService(input: {
  id: string;
  values: ServiceValues;
  actorId: string;
  action: string;
}) {
  return prisma.$transaction(async (tx) => {
    const service = await tx.service.update({
      where: { id: input.id },
      data: {
        categoryId: input.values.categoryId,
        name: input.values.name,
        slug: input.values.slug,
        description: input.values.description,
        shortDescription: input.values.shortDescription,
        benefits: input.values.benefits,
        features: input.values.features,
        process: input.values.process,
        price: input.values.price ?? null,
        currency: input.values.currency,
        isActive: input.values.isActive,
        isFeatured: input.values.isFeatured,
        order: input.values.order,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: input.actorId,
        action: input.action,
        entity: "service",
        entityId: service.id,
        details: `${service.name} (${service.slug}); isActive=${service.isActive}; isFeatured=${service.isFeatured}`,
      },
    });
    return service;
  });
}

/**
 * Reuses the existing catalog mutation for the base row, then applies the
 * extended Control Center fields and writes a single service.create audit.
 */
export async function createServiceBySuperAdmin(formData: FormData): Promise<ActionResult> {
  const session = await authorizeServiceMutation();
  const parsed = serviceCreateSchema.safeParse(serviceFormValues(formData));
  if (!parsed.success) return failure("forms.validationError");

  if (!(await slugIsAvailable(parsed.data.slug))) return failure("errors.validation");
  if (!(await categoryExists(parsed.data.categoryId))) return failure("errors.notFound");

  const baseForm = new FormData();
  baseForm.set("name", parsed.data.name);
  baseForm.set("slug", parsed.data.slug);
  baseForm.set("description", parsed.data.description);
  if (parsed.data.shortDescription) {
    baseForm.set("shortDescription", parsed.data.shortDescription);
  }
  if (parsed.data.isActive) baseForm.set("isActive", "on");

  const created = await createService(baseForm);
  if (!created.ok) return failure("forms.validationError");

  const service = await prisma.service.findUnique({
    where: { slug: parsed.data.slug },
    select: { id: true },
  });
  if (!service) return failure("common.error");

  const values: ServiceValues = parsed.data;
  const saved = await persistService({
    id: service.id,
    values,
    actorId: session.user.id,
    action: "service.create",
  });
  if (!saved?.id) return failure("common.error");

  revalidateServiceSurfaces();
  return success("superAdmin.serviceCreated");
}

/** Thin Control Center wrapper around the shared catalog toggle. */
export async function toggleServiceBySuperAdmin(formData: FormData): Promise<ActionResult> {
  const session = await authorizeServiceMutation();
  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return failure("forms.validationError");

  const toggled = await toggleService(formData);
  if (!toggled.ok) return failure("errors.notFound");

  const service = await prisma.service.findUnique({
    where: { id: parsed.data.id },
    select: { name: true, slug: true, isActive: true },
  });
  if (!service) return failure("errors.notFound");

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      action: service.isActive ? "service.activate" : "service.suspend",
      entity: "service",
      entityId: parsed.data.id,
      details: `${service.name} (${service.slug}); isActive=${service.isActive}`,
    },
  });

  revalidateServiceSurfaces();
  return success();
}

export async function updateServiceBySuperAdmin(formData: FormData): Promise<ActionResult> {
  const session = await authorizeServiceMutation();
  const parsed = serviceUpdateSchema.safeParse(serviceFormValues(formData));
  if (!parsed.success) return failure("forms.validationError");
  const { id, ...values } = parsed.data;

  const target = await prisma.service.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!target) return failure("errors.notFound");
  if (!(await slugIsAvailable(values.slug, id))) return failure("errors.validation");
  if (!(await categoryExists(values.categoryId))) return failure("errors.notFound");

  const saved = await persistService({
    id,
    values,
    actorId: session.user.id,
    action: "service.update",
  });
  if (!saved?.id) return failure("common.error");

  revalidateServiceSurfaces();
  return success("superAdmin.serviceUpdated");
}

/**
 * Hard-delete is only permitted for an unreferenced service. Tickets keep a
 * historical service relationship and requests cascade with the service, so
 * both are blocked here to avoid silently rewriting support history.
 */
export async function deleteServiceBySuperAdmin(formData: FormData): Promise<ActionResult> {
  const session = await authorizeServiceMutation();
  const parsed = idSchema.safeParse({ id: formData.get("id") });
  if (!parsed.success) return failure("forms.validationError");

  const result = await prisma.$transaction(async (tx) => {
    const service = await tx.service.findUnique({
      where: { id: parsed.data.id },
      select: { id: true, name: true, slug: true },
    });
    if (!service) return failure("errors.notFound");

    const [ticketCount, requestCount] = await Promise.all([
      tx.supportTicket.count({ where: { serviceId: service.id } }),
      tx.serviceRequest.count({ where: { serviceId: service.id } }),
    ]);
    if (ticketCount > 0 || requestCount > 0) return failure("errors.validation");

    await tx.service.delete({ where: { id: service.id } });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "service.delete",
        entity: "service",
        entityId: service.id,
        details: `${service.name} (${service.slug}); ticketCount=0; requestCount=0`,
      },
    });
    return success("superAdmin.serviceDeleted");
  }, { isolationLevel: "Serializable" });

  if (!result.ok) return failure(result.errorKey);
  revalidateServiceSurfaces();
  return result;
}

function categoryFormValues(formData: FormData) {
  return {
    name: formData.get("name"),
    slug: formData.get("slug"),
    description: formData.get("description") || undefined,
    icon: formData.get("icon") || undefined,
    order: formData.get("order") || undefined,
    isActive: formData.get("isActive"),
  };
}

async function categorySlugIsAvailable(slug: string, currentId?: string): Promise<boolean> {
  const existing = await prisma.serviceCategory.findFirst({
    where: currentId ? { slug, id: { not: currentId } } : { slug },
    select: { id: true },
  });
  return !existing;
}

export async function createServiceCategory(formData: FormData): Promise<ActionResult> {
  const session = await authorizeServiceMutation();
  const parsed = categoryCreateSchema.safeParse(categoryFormValues(formData));
  if (!parsed.success) return failure("forms.validationError");
  if (!(await categorySlugIsAvailable(parsed.data.slug))) return failure("errors.validation");

  const created = await prisma.$transaction(async (tx) => {
    const category = await tx.serviceCategory.create({
      data: {
        name: parsed.data.name,
        slug: parsed.data.slug,
        description: parsed.data.description,
        icon: parsed.data.icon,
        order: parsed.data.order,
        isActive: parsed.data.isActive,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "serviceCategory.create",
        entity: "serviceCategory",
        entityId: category.id,
        details: `${category.name} (${category.slug})`,
      },
    });
    return category;
  });
  if (!created?.id) return failure("common.error");

  revalidateServiceSurfaces();
  return success();
}

export async function updateServiceCategory(formData: FormData): Promise<ActionResult> {
  const session = await authorizeServiceMutation();
  const parsed = categoryUpdateSchema.safeParse({ id: formData.get("id"), ...categoryFormValues(formData) });
  if (!parsed.success) return failure("forms.validationError");
  const { id, ...values } = parsed.data;

  const target = await prisma.serviceCategory.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!target) return failure("errors.notFound");
  if (!(await categorySlugIsAvailable(values.slug, id))) return failure("errors.validation");

  const updated = await prisma.$transaction(async (tx) => {
    const category = await tx.serviceCategory.update({
      where: { id },
      data: {
        name: values.name,
        slug: values.slug,
        description: values.description,
        icon: values.icon,
        order: values.order,
        isActive: values.isActive,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "serviceCategory.update",
        entity: "serviceCategory",
        entityId: category.id,
        details: `${category.name} (${category.slug}); isActive=${category.isActive}`,
      },
    });
    return category;
  });
  if (!updated?.id) return failure("common.error");

  revalidateServiceSurfaces();
  return success();
}

export async function toggleServiceCategory(formData: FormData): Promise<ActionResult> {
  const session = await authorizeServiceMutation();
  const parsed = categoryActiveSchema.safeParse({
    id: formData.get("id"),
    isActive: formData.get("isActive"),
  });
  if (!parsed.success) return failure("forms.validationError");

  const result = await prisma.$transaction(async (tx) => {
    const target = await tx.serviceCategory.findUnique({
      where: { id: parsed.data.id },
      select: { id: true, name: true, slug: true, isActive: true },
    });
    if (!target) return failure("errors.notFound");
    if (target.isActive === parsed.data.isActive) return success();

    const category = await tx.serviceCategory.update({
      where: { id: target.id },
      data: { isActive: parsed.data.isActive },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: category.isActive ? "serviceCategory.activate" : "serviceCategory.suspend",
        entity: "serviceCategory",
        entityId: category.id,
        details: `${category.name} (${category.slug}); isActive=${category.isActive}`,
      },
    });
    return success();
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateServiceSurfaces();
  return result;
}
