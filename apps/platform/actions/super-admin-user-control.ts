"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { hashPassword } from "better-auth/crypto";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  canGrantPermissionToRole,
  canModifySuperAdminTarget,
  canSuspendSuperAdmin,
  isOverridablePermission,
  normaliseRole,
  type Permission,
} from "@/lib/permissions";
import { requireSuperAdmin } from "@/lib/session";
import { requireControlCenterAccess, requireControlCenterPermission } from "@/lib/super-admin";
import { isAllowedRemoteAvatarUrl } from "@/lib/avatar-store";
import { changeUserRole, createUserByAdmin } from "./admin-users";

const userIdSchema = z.object({ userId: z.string().min(1) });

const profileSchema = userIdSchema.extend({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  bio: z.string().trim().max(500).nullish(),
  image: z.string().trim().max(2048).nullish(),
  phone: z.string().trim().max(50).nullish(),
  company: z.string().trim().max(120).nullish(),
  address: z.string().trim().max(200).nullish(),
  city: z.string().trim().max(120).nullish(),
  country: z.string().trim().max(120).nullish(),
  title: z.string().trim().max(120).nullish(),
  department: z.string().trim().max(120).nullish(),
});

const passwordSchema = userIdSchema.extend({
  password: z.string().min(8).max(128),
  confirmPassword: z.string().min(8).max(128),
});

const statusSchema = userIdSchema.extend({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
});

const bulkSuspendSchema = z.object({
  userIds: z.array(z.string().min(1)).min(1).max(100),
});

function failure(errorKey: string) {
  return { ok: false as const, errorKey };
}

function success(errorKey: string) {
  return { ok: true as const, errorKey };
}

function isSerializationFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  if (code === "P2034" || code === "P2031") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /serialization|deadlock|could not serialize|write conflict/i.test(message);
}

type Target = { id: string; email: string; role: string; status: string };

/**
 * All four controls share one authorization path: SUPER_ADMIN only, never self,
 * and never a SUPER_ADMIN target unless the actor is also a SUPER_ADMIN.
 */
async function authorizeTarget(userId: string): Promise<
  | { ok: true; session: Awaited<ReturnType<typeof requireSuperAdmin>>; target: Target }
  | { ok: false; errorKey: string }
> {
  const session = await requireSuperAdmin("admin");
  if (session.user.id === userId) return { ok: false, errorKey: "admin.cannotModifySelf" };

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, role: true, status: true },
  });
  if (!target) return { ok: false, errorKey: "errors.notFound" };
  if (!canModifySuperAdminTarget((session.user as { role?: string }).role, target.role)) {
    return { ok: false, errorKey: "admin.cannotModifySuperAdmin" };
  }
  return { ok: true, session, target };
}

async function recheckActorAndTarget(
  tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0],
  actorId: string,
  targetId: string,
) {
  const actor = await tx.user.findUnique({
    where: { id: actorId },
    select: { role: true, status: true },
  });
  if (!actor || normaliseRole(actor.role) !== "SUPER_ADMIN" || actor.status !== "ACTIVE") {
    throw new Error("ACTOR_UNAUTHORIZED");
  }

  const target = await tx.user.findUnique({
    where: { id: targetId },
    select: { id: true, email: true, role: true, status: true },
  });
  if (!target) throw new Error("TARGET_NOT_FOUND");
  if (!canModifySuperAdminTarget(actor.role, target.role)) {
    throw new Error("TARGET_UNAUTHORIZED");
  }
  return target;
}

function mapAuthorizationError(error: unknown): string | null {
  if (!(error instanceof Error)) return null;
  if (error.message === "ACTOR_UNAUTHORIZED" || error.message === "TARGET_UNAUTHORIZED") {
    return "admin.cannotModifySuperAdmin";
  }
  if (error.message === "SELF_TARGET") return "admin.cannotModifySelf";
  if (error.message === "TARGET_NOT_FOUND") return "errors.notFound";
  if (error.message === "EMAIL_TAKEN") return "admin.userExists";
  if (error.message === "LAST_SUPER_ADMIN") return "admin.lastSuperAdmin";
  if (error.message === "GRANT_UNAUTHORIZED") return "admin.permissionOverrideDenied";
  if (error.message === "CONFLICTING_OVERRIDES") return "forms.validationError";
  if (error.message === "INVALID_IMAGE_URL") return "forms.validationError";
  return null;
}

const RETRY_LIMIT = 3;

type TransactionResult = { ok: true } | { ok: false; errorKey: string };

async function inSerializableTransaction(
  work: (tx: Parameters<Parameters<typeof prisma.$transaction>[0]>[0]) => Promise<void>,
): Promise<TransactionResult> {
  let attempt = 0;
  while (true) {
    try {
      await prisma.$transaction(work, { isolationLevel: "Serializable" });
      return { ok: true };
    } catch (error) {
      const mapped = mapAuthorizationError(error);
      if (mapped) return failure(mapped);
      if (isSerializationFailure(error) && attempt < RETRY_LIMIT) {
        attempt += 1;
        continue;
      }
      return failure("common.error");
    }
  }
}

function revalidateUserSurfaces() {
  revalidatePath("/admin/users");
  revalidatePath("/admin/team");
  revalidatePath("/super-admin/users");
  revalidatePath("/dashboard");
}

const optional = (value: FormDataEntryValue | null) => {
  const text = String(value ?? "").trim();
  return text ? text : null;
};

export async function updateUserAccountBySuperAdmin(formData: FormData) {
  const parsed = profileSchema.safeParse({
    userId: formData.get("userId"),
    name: formData.get("name"),
    email: formData.get("email"),
    bio: optional(formData.get("bio")),
    image: optional(formData.get("image")),
    phone: optional(formData.get("phone")),
    company: optional(formData.get("company")),
    address: optional(formData.get("address")),
    city: optional(formData.get("city")),
    country: optional(formData.get("country")),
    title: optional(formData.get("title")),
    department: optional(formData.get("department")),
  });
  if (!parsed.success) return failure("forms.validationError");

  const authorized = await authorizeTarget(parsed.data.userId);
  if (!authorized.ok) return failure(authorized.errorKey);

  const image = parsed.data.image;
  if (image && !isAllowedRemoteAvatarUrl(image)) return failure("admin.invalidAvatarUrl");

  const data = parsed.data;
  const result = await inSerializableTransaction(async (tx) => {
    const target = await recheckActorAndTarget(tx, authorized.session.user.id, data.userId);

    const duplicate = await tx.user.findFirst({
      where: { email: data.email, id: { not: target.id } },
      select: { id: true },
    });
    if (duplicate) throw new Error("EMAIL_TAKEN");

    const isStaff = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT", "CONTENT_MANAGER"].includes(
      target.role,
    );
    const emailChanged = data.email.toLowerCase() !== target.email.toLowerCase();

    await tx.user.update({
      where: { id: target.id },
      data: {
        name: data.name,
        email: data.email,
        bio: data.bio,
        image,
        ...(emailChanged ? { emailVerified: false } : {}),
      },
    });

    await tx.customerProfile.upsert({
      where: { userId: target.id },
      update: {
        phone: data.phone,
        company: data.company,
        address: data.address,
        city: data.city,
        country: data.country,
      },
      create: {
        userId: target.id,
        phone: data.phone,
        company: data.company,
        address: data.address,
        city: data.city,
        country: data.country,
      },
    });

    if (isStaff) {
      await tx.employeeProfile.upsert({
        where: { userId: target.id },
        update: {
          title: data.title,
          department: data.department,
          phone: data.phone,
          bio: data.bio,
        },
        create: {
          userId: target.id,
          title: data.title,
          department: data.department,
          phone: data.phone,
          bio: data.bio,
        },
      });
    }

    if (emailChanged) await tx.session.deleteMany({ where: { userId: target.id } });

    await tx.auditLog.create({
      data: {
        actorId: authorized.session.user.id,
        action: "user.account.update",
        entity: "user",
        entityId: target.id,
        details: emailChanged ? `profile update; email changed` : "profile update",
      },
    });
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateUserSurfaces();
  return success("admin.userUpdated");
}

export async function resetUserPasswordBySuperAdmin(formData: FormData) {
  const parsed = passwordSchema.safeParse({
    userId: formData.get("userId"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) return failure("forms.validationError");
  if (parsed.data.password !== parsed.data.confirmPassword) {
    return failure("admin.passwordMismatch");
  }

  const authorized = await authorizeTarget(parsed.data.userId);
  if (!authorized.ok) return failure(authorized.errorKey);

  const password = await hashPassword(parsed.data.password);

  const result = await inSerializableTransaction(async (tx) => {
    const target = await recheckActorAndTarget(tx, authorized.session.user.id, parsed.data.userId);

    const credential = await tx.account.findFirst({
      where: { userId: target.id, providerId: "credential" },
      select: { id: true },
    });
    if (credential) {
      await tx.account.update({ where: { id: credential.id }, data: { password } });
    } else {
      await tx.account.create({
        data: {
          id: randomUUID(),
          userId: target.id,
          accountId: target.id,
          providerId: "credential",
          password,
        },
      });
    }

    // A password set by an administrator must invalidate every existing device.
    await tx.session.deleteMany({ where: { userId: target.id } });

    await tx.auditLog.create({
      data: {
        actorId: authorized.session.user.id,
        action: "user.password.reset_by_admin",
        entity: "user",
        entityId: target.id,
        details: "administrator-set password",
      },
    });
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateUserSurfaces();
  return success("admin.passwordReset");
}

export async function setUserStatusBySuperAdmin(formData: FormData) {
  const parsed = statusSchema.safeParse({
    userId: formData.get("userId"),
    status: formData.get("status"),
  });
  if (!parsed.success) return failure("forms.validationError");

  const authorized = await authorizeTarget(parsed.data.userId);
  if (!authorized.ok) return failure(authorized.errorKey);

  const result = await inSerializableTransaction(async (tx) => {
    const target = await recheckActorAndTarget(tx, authorized.session.user.id, parsed.data.userId);

    if (parsed.data.status === "SUSPENDED" && target.role === "SUPER_ADMIN") {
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

    await tx.auditLog.create({
      data: {
        actorId: authorized.session.user.id,
        action: "user.status.change",
        entity: "user",
        entityId: target.id,
        details: `${target.status} -> ${parsed.data.status}`,
      },
    });
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateUserSurfaces();
  return success(parsed.data.status === "SUSPENDED" ? "admin.userSuspended" : "admin.userActivated");
}

export async function setUserPermissionOverridesBySuperAdmin(formData: FormData) {
  const userId = userIdSchema.safeParse({ userId: formData.get("userId") });
  if (!userId.success) return failure("forms.validationError");

  const requestedGrants = formData.getAll("granted").filter(isOverridablePermission);
  const requestedRevokes = formData.getAll("revoked").filter(isOverridablePermission);
  if (formData.getAll("granted").length !== requestedGrants.length) {
    return failure("admin.permissionOverrideDenied");
  }
  if (formData.getAll("revoked").length !== requestedRevokes.length) {
    return failure("admin.permissionOverrideDenied");
  }
  const grants = [...new Set(requestedGrants)] as Permission[];
  const revokes = [...new Set(requestedRevokes)] as Permission[];
  if (grants.some((permission) => revokes.includes(permission))) {
    return failure("admin.permissionOverrideConflict");
  }

  const authorized = await authorizeTarget(userId.data.userId);
  if (!authorized.ok) return failure(authorized.errorKey);

  // A customer must never receive a global staff-console permission through
  // the override form. The client UI is not an authorization boundary.
  if (grants.some((permission) => !canGrantPermissionToRole(authorized.target.role, permission))) {
    return failure("admin.permissionOverrideDenied");
  }

  const result = await inSerializableTransaction(async (tx) => {
    await recheckActorAndTarget(tx, authorized.session.user.id, userId.data.userId);

    await tx.user.update({
      where: { id: userId.data.userId },
      data: { grantedPermissions: grants, revokedPermissions: revokes },
    });

    // Force a fresh session so stale client-side navigation never outlives a
    // permission change.
    await tx.session.deleteMany({ where: { userId: userId.data.userId } });

    await tx.auditLog.create({
      data: {
        actorId: authorized.session.user.id,
        action: "user.permissions.update",
        entity: "user",
        entityId: userId.data.userId,
        details: `granted=${grants.join(",") || "none"}; revoked=${revokes.join(",") || "none"}`,
      },
    });
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateUserSurfaces();
  return success("admin.permissionsUpdated");
}

export async function bulkSuspendUsersBySuperAdmin(formData: FormData) {
  // Render-time gating is not an authorization boundary: the action re-checks
  // platform access and SUPER_ADMIN role before touching any account.
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");

  const parsed = bulkSuspendSchema.safeParse({
    userIds: formData.getAll("userId").map((value) => String(value)),
  });
  if (!parsed.success) return failure("forms.validationError");

  const userIds = [...new Set(parsed.data.userIds)];
  if (userIds.includes(session.user.id)) return failure("admin.cannotModifySelf");

  const result = await inSerializableTransaction(async (tx) => {
    for (const userId of userIds) {
      const target = await recheckActorAndTarget(tx, session.user.id, userId);
      if (target.id === session.user.id) throw new Error("SELF_TARGET");
      if (target.status !== "ACTIVE") continue;

      if (target.role === "SUPER_ADMIN") {
        const activeSuperAdmins = await tx.user.count({
          where: { role: "SUPER_ADMIN", status: "ACTIVE" },
        });
        if (!canSuspendSuperAdmin(activeSuperAdmins, target.role)) {
          throw new Error("LAST_SUPER_ADMIN");
        }
      }

      await tx.user.update({
        where: { id: target.id },
        data: { status: "SUSPENDED" },
      });
      await tx.session.deleteMany({ where: { userId: target.id } });
      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "user.status.change",
          entity: "user",
          entityId: target.id,
          details: "ACTIVE -> SUSPENDED (bulk)",
        },
      });
    }
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateUserSurfaces();
  return success("admin.userSuspended");
}

/** Super Admin entry point that reuses the existing admin creation logic. */
export async function createUserBySuperAdmin(formData: FormData) {
  await requireControlCenterAccess();
  await requireSuperAdmin("admin");
  return createUserByAdmin(formData);
}

/** Super Admin entry point that reuses the existing audited role-change logic. */
export async function changeUserRoleBySuperAdmin(formData: FormData) {
  await requireControlCenterAccess();
  await requireSuperAdmin("admin");
  return changeUserRole(formData);
}

const verificationSchema = userIdSchema.extend({
  verified: z.enum(["true", "false"]),
});

const sessionTargetSchema = userIdSchema.extend({
  sessionId: z.string().min(1),
});

export async function setUserVerificationBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const parsed = verificationSchema.safeParse({
    userId: formData.get("userId"),
    verified: formData.get("verified"),
  });
  if (!parsed.success) return failure("forms.validationError");
  if (parsed.data.userId === session.user.id) return failure("admin.cannotModifySelf");

  const verified = parsed.data.verified === "true";
  const result = await inSerializableTransaction(async (tx) => {
    await recheckActorAndTarget(tx, session.user.id, parsed.data.userId);
    await tx.user.update({
      where: { id: parsed.data.userId },
      data: { emailVerified: verified },
    });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "user.verification.change",
        entity: "user",
        entityId: parsed.data.userId,
        details: `emailVerified=${String(verified)}`,
      },
    });
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateUserSurfaces();
  return success("superAdmin.userUpdated");
}

export async function revokeUserSessionsBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const parsed = userIdSchema.safeParse({ userId: formData.get("userId") });
  if (!parsed.success) return failure("forms.validationError");
  if (parsed.data.userId === session.user.id) return failure("admin.cannotModifySelf");

  const result = await inSerializableTransaction(async (tx) => {
    await recheckActorAndTarget(tx, session.user.id, parsed.data.userId);
    const revoked = await tx.session.deleteMany({ where: { userId: parsed.data.userId } });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "user.sessions.revoke",
        entity: "user",
        entityId: parsed.data.userId,
        details: `${revoked.count} session(s) revoked`,
      },
    });
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateUserSurfaces();
  return success("superAdmin.sessionRevoked");
}

export async function revokeUserSessionBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const parsed = sessionTargetSchema.safeParse({
    userId: formData.get("userId"),
    sessionId: formData.get("sessionId"),
  });
  if (!parsed.success) return failure("forms.validationError");
  if (parsed.data.userId === session.user.id) return failure("admin.cannotModifySelf");

  const result = await inSerializableTransaction(async (tx) => {
    await recheckActorAndTarget(tx, session.user.id, parsed.data.userId);
    const targetSession = await tx.session.findFirst({
      where: { id: parsed.data.sessionId, userId: parsed.data.userId },
      select: { id: true },
    });
    if (!targetSession) throw new Error("TARGET_NOT_FOUND");
    await tx.session.delete({ where: { id: targetSession.id } });
    await tx.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "user.session.revoke",
        entity: "user",
        entityId: parsed.data.userId,
        details: `session ${targetSession.id.slice(0, 8)} revoked`,
      },
    });
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateUserSurfaces();
  return success("superAdmin.sessionRevoked");
}

export async function bulkRestoreUsersBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const parsed = bulkSuspendSchema.safeParse({
    userIds: formData.getAll("userId").map((value) => String(value)),
  });
  if (!parsed.success) return failure("forms.validationError");

  const userIds = [...new Set(parsed.data.userIds)];
  if (userIds.includes(session.user.id)) return failure("admin.cannotModifySelf");

  const result = await inSerializableTransaction(async (tx) => {
    for (const userId of userIds) {
      const target = await recheckActorAndTarget(tx, session.user.id, userId);
      if (target.status === "ACTIVE") continue;
      await tx.user.update({ where: { id: target.id }, data: { status: "ACTIVE" } });
      await tx.auditLog.create({
        data: {
          actorId: session.user.id,
          action: "user.status.change",
          entity: "user",
          entityId: target.id,
          details: `${target.status} -> ACTIVE (bulk restore)`,
        },
      });
    }
  });

  if (!result.ok) return failure(result.errorKey);
  revalidateUserSurfaces();
  return success("superAdmin.accountRestored");
}
