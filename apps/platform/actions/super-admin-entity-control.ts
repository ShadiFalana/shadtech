"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeAuditEvent } from "@/lib/audit";
import { prisma } from "@/lib/db";
import {
  canModifySuperAdminTarget,
  canSuspendSuperAdmin,
  normaliseRole,
  staffRoles,
} from "@/lib/permissions";
import { requireSuperAdmin } from "@/lib/session";
import { requireControlCenterPermission } from "@/lib/super-admin";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];
type Session = Awaited<ReturnType<typeof requireSuperAdmin>>;
type EntityKind = "customer" | "staff" | "either";
type Success = { ok: true; errorKey: string };
type Failure = { ok: false; errorKey: string };
type Target = {
  id: string;
  role: string;
  status: string;
  customerProfile: { id: string } | null;
};

const idSchema = z.object({ userId: z.string().trim().min(1).max(191) });
const optionalText = (max: number) => z.string().trim().max(max).nullish();

const customerProfileSchema = idSchema.extend({
  phone: optionalText(50),
  company: optionalText(120),
  address: optionalText(200),
  city: optionalText(120),
  country: optionalText(120),
  locale: z.enum(["EN", "AR"]),
  theme: z.enum(["LIGHT", "DARK", "SYSTEM"]),
});

const staffProfileSchema = idSchema.extend({
  title: optionalText(120),
  department: optionalText(120),
  phone: optionalText(50),
  bio: optionalText(500),
});

const statusSchema = idSchema.extend({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

function optional(value: FormDataEntryValue | null): string | null {
  const text = String(value ?? "").trim();
  return text.length > 0 ? text : null;
}

function failure(errorKey: string): Failure {
  return { ok: false, errorKey };
}

function success(errorKey: string): Success {
  return { ok: true, errorKey };
}

function isSerializationFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  if (code === "P2034" || code === "P2031") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /serialization|deadlock|could not serialize|write conflict/i.test(message);
}

function mapAuthorizationError(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  switch (error.message) {
    case "ACTOR_UNAUTHORIZED":
    case "TARGET_UNAUTHORIZED":
      return "errors.forbidden";
    case "SELF_TARGET":
      return "superAdmin.cannotModifySelf";
    case "TARGET_NOT_FOUND":
      return "errors.notFound";
    case "LAST_SUPER_ADMIN":
      return "superAdmin.lastActiveSuperAdmin";
    default:
      return null;
  }
}

async function inSerializableTransaction(
  work: (tx: Tx) => Promise<void>,
): Promise<{ ok: true } | { ok: false; errorKey: string }> {
  let attempt = 0;
  while (true) {
    try {
      await prisma.$transaction(work, { isolationLevel: "Serializable" });
      return { ok: true };
    } catch (error) {
      const mapped = mapAuthorizationError(error);
      if (mapped) return failure(mapped);
      if (isSerializationFailure(error) && attempt < 3) {
        attempt += 1;
        continue;
      }
      return failure("common.error");
    }
  }
}

async function authorizeEntity(
  userId: string,
  kind: EntityKind,
  session: Session,
): Promise<{ ok: true; session: Session; target: Target } | Failure> {
  if (session.user.id === userId) return failure("superAdmin.cannotModifySelf");

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      status: true,
      customerProfile: { select: { id: true } },
    },
  });
  if (!target) return failure("errors.notFound");

  const role = normaliseRole(target.role);
  if (kind === "customer" && (role !== "CUSTOMER" || !target.customerProfile)) {
    return failure("errors.notFound");
  }
  if (kind === "staff" && !staffRoles.includes(role)) {
    return failure("errors.notFound");
  }

  return { ok: true, session, target };
}

async function recheckTarget(
  tx: Tx,
  actorId: string,
  targetId: string,
  kind: EntityKind,
): Promise<Target> {
  const actor = await tx.user.findUnique({
    where: { id: actorId },
    select: { role: true, status: true },
  });
  if (!actor || normaliseRole(actor.role) !== "SUPER_ADMIN" || actor.status !== "ACTIVE") {
    throw new Error("ACTOR_UNAUTHORIZED");
  }

  const target = await tx.user.findUnique({
    where: { id: targetId },
    select: {
      id: true,
      role: true,
      status: true,
      customerProfile: { select: { id: true } },
    },
  });
  if (!target) throw new Error("TARGET_NOT_FOUND");
  if (target.id === actorId) throw new Error("SELF_TARGET");
  if (!canModifySuperAdminTarget(actor.role, target.role)) {
    throw new Error("TARGET_UNAUTHORIZED");
  }

  const role = normaliseRole(target.role);
  if (kind === "customer" && (role !== "CUSTOMER" || !target.customerProfile)) {
    throw new Error("TARGET_NOT_FOUND");
  }
  if (kind === "staff" && !staffRoles.includes(role)) {
    throw new Error("TARGET_NOT_FOUND");
  }
  return target;
}

function revalidateCustomerSurfaces(profileId: string) {
  revalidatePath("/super-admin/customers");
  revalidatePath(`/super-admin/customers/${profileId}`);
  revalidatePath("/super-admin/users");
  revalidatePath("/dashboard");
}

function revalidateStaffSurfaces(userId: string) {
  revalidatePath("/super-admin/staff");
  revalidatePath(`/super-admin/staff/${userId}`);
  revalidatePath("/admin/users");
  revalidatePath("/super-admin/users");
  revalidatePath("/dashboard");
}

export async function updateCustomerProfileBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const parsed = customerProfileSchema.safeParse({
    userId: formData.get("userId"),
    phone: optional(formData.get("phone")),
    company: optional(formData.get("company")),
    address: optional(formData.get("address")),
    city: optional(formData.get("city")),
    country: optional(formData.get("country")),
    locale: formData.get("locale"),
    theme: formData.get("theme"),
  });
  if (!parsed.success) return failure("forms.validationError");

  const authorized = await authorizeEntity(parsed.data.userId, "customer", session);
  if (!authorized.ok) return authorized;

  const data = parsed.data;
  const result = await inSerializableTransaction(async (tx) => {
    const target = await recheckTarget(tx, authorized.session.user.id, data.userId, "customer");
    if (!target.customerProfile) throw new Error("TARGET_NOT_FOUND");

    await tx.customerProfile.update({
      where: { userId: target.id },
      data: {
        phone: data.phone,
        company: data.company,
        address: data.address,
        city: data.city,
        country: data.country,
        locale: data.locale,
        theme: data.theme,
      },
    });

    await writeAuditEvent(
      {
        actorId: authorized.session.user.id,
        action: "customer.profile.update",
        entity: "customer",
        entityId: target.customerProfile.id,
        details: `locale=${data.locale}; theme=${data.theme}`,
      },
      tx,
    );
  });
  if (!result.ok) return result;

  revalidateCustomerSurfaces(authorized.target.customerProfile?.id ?? data.userId);
  return success("superAdmin.userUpdated");
}

export async function setCustomerStatusBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const parsed = statusSchema.safeParse({
    userId: formData.get("userId"),
    status: formData.get("status"),
  });
  if (!parsed.success) return failure("forms.validationError");

  const authorized = await authorizeEntity(parsed.data.userId, "customer", session);
  if (!authorized.ok) return authorized;

  const result = await inSerializableTransaction(async (tx) => {
    const target = await recheckTarget(tx, authorized.session.user.id, parsed.data.userId, "customer");
    if (!target.customerProfile) throw new Error("TARGET_NOT_FOUND");

    await tx.user.update({
      where: { id: target.id },
      data: { status: parsed.data.status },
    });
    if (parsed.data.status === "SUSPENDED") {
      await tx.session.deleteMany({ where: { userId: target.id } });
    }

    await writeAuditEvent(
      {
        actorId: authorized.session.user.id,
        action: "customer.status.change",
        entity: "customer",
        entityId: target.customerProfile.id,
        details: `${target.status} -> ${parsed.data.status}`,
      },
      tx,
    );
  });
  if (!result.ok) return result;

  revalidateCustomerSurfaces(authorized.target.customerProfile?.id ?? parsed.data.userId);
  return success(
    parsed.data.status === "SUSPENDED"
      ? "superAdmin.accountSuspended"
      : "superAdmin.accountActivated",
  );
}

export async function updateStaffProfileBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const parsed = staffProfileSchema.safeParse({
    userId: formData.get("userId"),
    title: optional(formData.get("title")),
    department: optional(formData.get("department")),
    phone: optional(formData.get("phone")),
    bio: optional(formData.get("bio")),
  });
  if (!parsed.success) return failure("forms.validationError");

  const authorized = await authorizeEntity(parsed.data.userId, "staff", session);
  if (!authorized.ok) return authorized;

  const data = parsed.data;
  const result = await inSerializableTransaction(async (tx) => {
    const target = await recheckTarget(tx, authorized.session.user.id, data.userId, "staff");
    const profile = {
      title: data.title,
      department: data.department,
      phone: data.phone,
      bio: data.bio,
    };
    await tx.employeeProfile.upsert({
      where: { userId: target.id },
      update: profile,
      create: { userId: target.id, ...profile },
    });

    await writeAuditEvent(
      {
        actorId: authorized.session.user.id,
        action: "staff.profile.update",
        entity: "staff",
        entityId: target.id,
        details: "employee profile updated",
      },
      tx,
    );
  });
  if (!result.ok) return result;

  revalidateStaffSurfaces(parsed.data.userId);
  return success("superAdmin.userUpdated");
}

export async function setStaffStatusBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const parsed = statusSchema.safeParse({
    userId: formData.get("userId"),
    status: formData.get("status"),
  });
  if (!parsed.success) return failure("forms.validationError");

  const authorized = await authorizeEntity(parsed.data.userId, "staff", session);
  if (!authorized.ok) return authorized;

  let restored = false;
  const result = await inSerializableTransaction(async (tx) => {
    restored = false;
    const target = await recheckTarget(tx, authorized.session.user.id, parsed.data.userId, "staff");

    if (parsed.data.status === "SUSPENDED" && normaliseRole(target.role) === "SUPER_ADMIN") {
      const activeSuperAdmins = await tx.user.count({
        where: { role: "SUPER_ADMIN", status: "ACTIVE" },
      });
      if (!canSuspendSuperAdmin(activeSuperAdmins, target.role)) {
        throw new Error("LAST_SUPER_ADMIN");
      }
    }

    await tx.user.update({
      where: { id: target.id },
      data: { status: parsed.data.status },
    });
    if (parsed.data.status === "SUSPENDED") {
      await tx.session.deleteMany({ where: { userId: target.id } });
    }
    restored = target.status === "SUSPENDED" && parsed.data.status === "ACTIVE";

    await writeAuditEvent(
      {
        actorId: authorized.session.user.id,
        action: "staff.status.change",
        entity: "staff",
        entityId: target.id,
        details: `${target.status} -> ${parsed.data.status}`,
      },
      tx,
    );
  });
  if (!result.ok) return result;

  revalidateStaffSurfaces(parsed.data.userId);
  return success(
    parsed.data.status === "SUSPENDED"
      ? "superAdmin.accountSuspended"
      : restored
        ? "superAdmin.accountRestored"
        : "superAdmin.accountActivated",
  );
}

export async function revokeEntitySessionsBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const parsed = idSchema.safeParse({ userId: formData.get("userId") });
  if (!parsed.success) return failure("forms.validationError");

  const authorized = await authorizeEntity(parsed.data.userId, "either", session);
  if (!authorized.ok) return authorized;

  const isStaff = staffRoles.includes(normaliseRole(authorized.target.role));
  const result = await inSerializableTransaction(async (tx) => {
    const target = await recheckTarget(
      tx,
      authorized.session.user.id,
      parsed.data.userId,
      "either",
    );
    const revoked = await tx.session.deleteMany({ where: { userId: target.id } });
    const staffTarget = staffRoles.includes(normaliseRole(target.role));

    await writeAuditEvent(
      {
        actorId: authorized.session.user.id,
        action: staffTarget ? "staff.sessions.revoke" : "customer.sessions.revoke",
        entity: staffTarget ? "staff" : "customer",
        entityId: staffTarget ? target.id : (target.customerProfile?.id ?? target.id),
        details: `${revoked.count} session(s) revoked`,
      },
      tx,
    );
  });
  if (!result.ok) return result;

  if (isStaff) revalidateStaffSurfaces(parsed.data.userId);
  else revalidateCustomerSurfaces(authorized.target.customerProfile?.id ?? parsed.data.userId);
  return success("superAdmin.sessionRevoked");
}
