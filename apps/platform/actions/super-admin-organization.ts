"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createTenant, setTenantActive, updateTenant } from "./super-admin";
import { prisma } from "@/lib/db";
import { requireSuperAdmin } from "@/lib/session";
import { requireControlCenterPermission } from "@/lib/super-admin";

/**
 * Control Center organization administration. Tenant mutations delegate to the
 * existing audited platform actions; Department and Location mutations are
 * implemented here against the current schema only (no tenant keys added).
 */

type ActionResult = { ok: boolean; errorKey: string };

function failure(errorKey: string): ActionResult {
  return { ok: false, errorKey };
}

function success(errorKey = "common.success"): ActionResult {
  return { ok: true, errorKey };
}

async function authorizeOrganizationMutation() {
  await requireControlCenterPermission("tenants.manage");
  return requireSuperAdmin("admin");
}

function revalidateOrganizationSurfaces() {
  revalidatePath("/super-admin/organization");
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((value) => (value ? value : null));

const organizationId = z.string().trim().min(1);
const idSchema = z.object({ id: z.string().min(1) });

const departmentCreateSchema = z.object({
  organizationId,
  name: z.string().trim().min(2).max(120),
});

const departmentUpdateSchema = departmentCreateSchema.extend({
  id: z.string().min(1),
});

const locationCreateSchema = z.object({
  organizationId,
  name: z.string().trim().min(2).max(120),
  address: optionalText(200),
  city: optionalText(120),
  country: optionalText(120),
});

const locationUpdateSchema = locationCreateSchema.extend({
  id: z.string().min(1),
});

/** Departments and Locations have no status column in the current schema. */
const organizationRecordSchema = idSchema.extend({
  entity: z.enum(["department", "location"]),
});

function locationFormValues(formData: FormData) {
  return {
    organizationId: formData.get("organizationId"),
    name: formData.get("name"),
    address: formData.get("address") || undefined,
    city: formData.get("city") || undefined,
    country: formData.get("country") || undefined,
  };
}

async function organizationExists(organizationId: string): Promise<boolean> {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true },
  });
  return Boolean(organization);
}

// ---------------------------------------------------------------------------
// Tenants (delegated to the audited platform actions)
// ---------------------------------------------------------------------------

export async function createTenantBySuperAdmin(formData: FormData): Promise<ActionResult> {
  await authorizeOrganizationMutation();
  const result = await createTenant(formData);
  if (!result.ok) return failure(result.errorKey);
  revalidateOrganizationSurfaces();
  return success(result.errorKey);
}

export async function updateTenantBySuperAdmin(formData: FormData): Promise<ActionResult> {
  await authorizeOrganizationMutation();
  const result = await updateTenant(formData);
  if (!result.ok) return failure(result.errorKey);
  revalidateOrganizationSurfaces();
  return success(result.errorKey);
}

export async function toggleTenantBySuperAdmin(formData: FormData): Promise<ActionResult> {
  await authorizeOrganizationMutation();
  const result = await setTenantActive(formData);
  if (!result.ok) return failure(result.errorKey);
  revalidateOrganizationSurfaces();
  return success(result.errorKey);
}

// ---------------------------------------------------------------------------
// Departments
// ---------------------------------------------------------------------------

export async function createDepartment(formData: FormData): Promise<ActionResult> {
  const session = await authorizeOrganizationMutation();
  const parsed = departmentCreateSchema.safeParse({
    organizationId: formData.get("organizationId"),
    name: formData.get("name"),
  });
  if (!parsed.success) return failure("forms.validationError");
  if (!(await organizationExists(parsed.data.organizationId))) return failure("errors.notFound");

  const created = await prisma.$transaction(async (tx) => {
    const department = await tx.department.create({
      data: { organizationId: parsed.data.organizationId, name: parsed.data.name },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "department.create",
        entity: "department",
        entityId: department.id,
        details: `${department.name} -> ${parsed.data.organizationId}`,
      },
    });
    return department;
  });
  if (!created?.id) return failure("common.error");

  revalidateOrganizationSurfaces();
  return success("superAdmin.departmentCreated");
}

export async function updateDepartment(formData: FormData): Promise<ActionResult> {
  const session = await authorizeOrganizationMutation();
  const parsed = departmentUpdateSchema.safeParse({
    id: formData.get("id"),
    organizationId: formData.get("organizationId"),
    name: formData.get("name"),
  });
  if (!parsed.success) return failure("forms.validationError");

  const target = await prisma.department.findUnique({
    where: { id: parsed.data.id },
    select: { id: true },
  });
  if (!target) return failure("errors.notFound");
  if (!(await organizationExists(parsed.data.organizationId))) return failure("errors.notFound");

  const updated = await prisma.$transaction(async (tx) => {
    const department = await tx.department.update({
      where: { id: target.id },
      data: { organizationId: parsed.data.organizationId, name: parsed.data.name },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "department.update",
        entity: "department",
        entityId: department.id,
        details: `${department.name} -> ${department.organizationId}`,
      },
    });
    return department;
  });
  if (!updated?.id) return failure("common.error");

  revalidateOrganizationSurfaces();
  return success();
}

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

export async function createLocation(formData: FormData): Promise<ActionResult> {
  const session = await authorizeOrganizationMutation();
  const parsed = locationCreateSchema.safeParse(locationFormValues(formData));
  if (!parsed.success) return failure("forms.validationError");
  if (!(await organizationExists(parsed.data.organizationId))) return failure("errors.notFound");

  const created = await prisma.$transaction(async (tx) => {
    const location = await tx.location.create({
      data: {
        organizationId: parsed.data.organizationId,
        name: parsed.data.name,
        address: parsed.data.address,
        city: parsed.data.city,
        country: parsed.data.country,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "location.create",
        entity: "location",
        entityId: location.id,
        details: `${location.name} -> ${parsed.data.organizationId}`,
      },
    });
    return location;
  });
  if (!created?.id) return failure("common.error");

  revalidateOrganizationSurfaces();
  return success("superAdmin.locationCreated");
}

export async function updateLocation(formData: FormData): Promise<ActionResult> {
  const session = await authorizeOrganizationMutation();
  const parsed = locationUpdateSchema.safeParse({ id: formData.get("id"), ...locationFormValues(formData) });
  if (!parsed.success) return failure("forms.validationError");

  const target = await prisma.location.findUnique({
    where: { id: parsed.data.id },
    select: { id: true },
  });
  if (!target) return failure("errors.notFound");
  if (!(await organizationExists(parsed.data.organizationId))) return failure("errors.notFound");

  const updated = await prisma.$transaction(async (tx) => {
    const location = await tx.location.update({
      where: { id: target.id },
      data: {
        organizationId: parsed.data.organizationId,
        name: parsed.data.name,
        address: parsed.data.address,
        city: parsed.data.city,
        country: parsed.data.country,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "location.update",
        entity: "location",
        entityId: location.id,
        details: `${location.name} -> ${location.organizationId}`,
      },
    });
    return location;
  });
  if (!updated?.id) return failure("common.error");

  revalidateOrganizationSurfaces();
  return success();
}

/**
 * Kept as a complete, authorized action surface: Department and Location have
 * no isActive field, so a toggle is deliberately rejected instead of pretending
 * to change state. No UI control renders this action.
 */
export async function toggleOrganizationRecord(formData: FormData): Promise<ActionResult> {
  await authorizeOrganizationMutation();
  const parsed = organizationRecordSchema.safeParse({
    id: formData.get("id"),
    entity: formData.get("entity"),
  });
  if (!parsed.success) return failure("forms.validationError");
  return failure("superAdmin.noPermissionToChange");
}
