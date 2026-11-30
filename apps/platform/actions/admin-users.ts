"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { Role } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { canModifySuperAdminTarget, normaliseRole, staffRoles } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";

const roleValues = [
  "SUPER_ADMIN",
  "ADMIN",
  "SUPPORT_AGENT",
  "CONTENT_MANAGER",
  "CUSTOMER",
] as const;

const createSchema = z.object({
  name: z.string().trim().min(2),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
  role: z.enum(roleValues),
  title: z.string().trim().max(120).optional(),
  department: z.string().trim().max(120).optional(),
  phone: z.string().trim().max(50).optional(),
});

const roleSchema = z.object({
  userId: z.string().min(1),
  role: z.enum(roleValues),
});

function failure(errorKey: string) {
  return { ok: false as const, errorKey };
}

function grantError(actorRole: string | null | undefined, requestedRole: Role) {
  if (requestedRole === "SUPER_ADMIN" && normaliseRole(actorRole) !== "SUPER_ADMIN") {
    return "admin.cannotGrantSuperAdmin";
  }
  return null;
}

function isSerializationFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  if (code === "P2034" || code === "P2031") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /serialization|deadlock|could not serialize|write conflict/i.test(message);
}

export async function createUserByAdmin(formData: FormData) {
  const session = await requirePermission("users.manage", "admin");
  const actorRole = (session.user as { role?: string }).role;

  const parsed = createSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
    title: String(formData.get("title") ?? "").trim() || undefined,
    department: String(formData.get("department") ?? "").trim() || undefined,
    phone: String(formData.get("phone") ?? "").trim() || undefined,
  });
  if (!parsed.success) return failure("forms.validationError");

  const denied = grantError(actorRole, parsed.data.role);
  if (denied) return failure(denied);

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    select: { id: true },
  });
  if (existing) return failure("admin.userExists");

  const id = randomUUID();
  const password = await hashPassword(parsed.data.password);
  const isStaff = staffRoles.includes(parsed.data.role);

  await prisma.user.create({
    data: {
      id,
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
      accounts: {
        create: {
          id: randomUUID(),
          accountId: id,
          providerId: "credential",
          password,
        },
      },
      customerProfile: { create: {} },
      ...(isStaff
        ? {
            employeeProfile: {
              create: {
                title: parsed.data.title,
                department: parsed.data.department,
                phone: parsed.data.phone,
              },
            },
          }
        : {}),
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      action: "user.create",
      entity: "user",
      entityId: id,
      details: `${parsed.data.email} -> ${parsed.data.role}`,
    },
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin/team");
  revalidatePath("/super-admin/users");
  return { ok: true as const, errorKey: "admin.userCreated" };
}

export async function changeUserRole(formData: FormData) {
  const session = await requirePermission("users.manage", "admin");
  const actorRole = (session.user as { role?: string }).role;

  const parsed = roleSchema.safeParse({
    userId: formData.get("userId"),
    role: formData.get("role"),
  });
  if (!parsed.success) return failure("forms.validationError");
  if (parsed.data.userId === session.user.id) return failure("admin.cannotChangeOwnRole");

  const denied = grantError(actorRole, parsed.data.role);
  if (denied) return failure(denied);

  const target = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: { id: true, email: true, role: true },
  });
  if (!target) return failure("errors.notFound");

  // A non-super-admin actor may never modify an existing SUPER_ADMIN account.
  // The UI disables this control, but disabled HTML is not an authorization
  // boundary, so the check must live in the Server Action.
  if (!canModifySuperAdminTarget(actorRole, target.role)) {
    return failure("admin.cannotModifySuperAdmin");
  }

  const isSuperAdminActor = normaliseRole(actorRole) === "SUPER_ADMIN";

  const MAX_SERIALIZABLE_RETRIES = 3;
  let attempt = 0;

  while (true) {
    try {
      await prisma.$transaction(
        async (tx) => {
          // Re-validate the actor inside the transaction. A role change that
          // happened between the initial check and the commit must not grant
          // (or revoke) the ability to perform this mutation.
          const actor = await tx.user.findUnique({
            where: { id: session.user.id },
            select: { role: true },
          });
          if (!actor) throw new Error("ACTOR_NOT_FOUND");

          const actorNow = normaliseRole(actor.role);
          if (isSuperAdminActor) {
            if (actorNow !== "SUPER_ADMIN") throw new Error("ACTOR_UNAUTHORIZED");
          } else if (actorNow !== "ADMIN" && actorNow !== "SUPER_ADMIN") {
            throw new Error("ACTOR_UNAUTHORIZED");
          }

          // Re-read the target inside the transaction so a concurrent change
          // cannot bypass the authorization or last-admin checks.
          const currentTarget = await tx.user.findUnique({
            where: { id: target.id },
            select: { id: true, role: true },
          });
          if (!currentTarget) throw new Error("TARGET_NOT_FOUND");

          if (!canModifySuperAdminTarget(actor.role, currentTarget.role)) {
            throw new Error("TARGET_UNAUTHORIZED");
          }

          // Only a SUPER_ADMIN may grant SUPER_ADMIN. grantError already covers
          // the requested role before the transaction; this is the in-transaction
          // equivalent.
          if (
            parsed.data.role === "SUPER_ADMIN" &&
            actorNow !== "SUPER_ADMIN"
          ) {
            throw new Error("GRANT_UNAUTHORIZED");
          }

          // Atomic last-SUPER_ADMIN guard. The count and the update must happen
          // in the same serializable transaction; otherwise two concurrent
          // demotions can both observe a safe count and remove every
          // SUPER_ADMIN.
          if (
            currentTarget.role === "SUPER_ADMIN" &&
            parsed.data.role !== "SUPER_ADMIN"
          ) {
            const superAdminCount = await tx.user.count({
              where: { role: "SUPER_ADMIN", status: "ACTIVE" },
            });
            if (superAdminCount <= 1) throw new Error("LAST_SUPER_ADMIN");
          }

          await tx.user.update({
            where: { id: currentTarget.id },
            data: { role: parsed.data.role },
          });

          if (staffRoles.includes(parsed.data.role)) {
            await tx.employeeProfile.upsert({
              where: { userId: currentTarget.id },
              update: {},
              create: { userId: currentTarget.id },
            });
          }

          await tx.session.deleteMany({ where: { userId: currentTarget.id } });

          await tx.auditLog.create({
            data: {
              actorId: session.user.id,
              action: "user.role.change",
              entity: "user",
              entityId: currentTarget.id,
              details: `${currentTarget.role} -> ${parsed.data.role}`,
            },
          });
        },
        { isolationLevel: "Serializable" },
      );

      break;
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === "ACTOR_NOT_FOUND") {
          return failure("errors.notFound");
        }
        if (error.message === "TARGET_NOT_FOUND") {
          return failure("errors.notFound");
        }
        if (
          error.message === "ACTOR_UNAUTHORIZED" ||
          error.message === "TARGET_UNAUTHORIZED"
        ) {
          return failure("admin.cannotModifySuperAdmin");
        }
        if (error.message === "GRANT_UNAUTHORIZED") {
          return failure("admin.cannotGrantSuperAdmin");
        }
        if (error.message === "LAST_SUPER_ADMIN") {
          return failure("admin.lastSuperAdmin");
        }
      }

      if (isSerializationFailure(error) && attempt < MAX_SERIALIZABLE_RETRIES) {
        attempt += 1;
        continue;
      }

      return failure("common.error");
    }
  }

  revalidatePath("/admin/users");
  revalidatePath("/admin/team");
  revalidatePath("/super-admin/users");
  revalidatePath("/dashboard");
  return { ok: true as const, errorKey: "admin.roleUpdated" };
}
