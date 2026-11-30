import { prisma } from "@/lib/db";

type AuditInput = {
  actorId?: string | null;
  action: string;
  entity?: string | null;
  entityId?: string | null;
  details?: string | null;
  ipAddress?: string | null;
};

/** Minimal delegate shape so callers can pass either `prisma` or a transaction client. */
type AuditWriter = Pick<typeof prisma, "auditLog">;

/** Write a single audit record. Returns the Prisma promise so it can be used in `$transaction([...])`. */
export function writeAudit(data: AuditInput, writer: AuditWriter = prisma) {
  return writer.auditLog.create({
    data: {
      actorId: data.actorId ?? null,
      action: data.action,
      entity: data.entity ?? null,
      entityId: data.entityId ?? null,
      details: data.details ?? null,
      ipAddress: data.ipAddress ?? null,
    },
  });
}

const sensitiveDetailPattern =
  /(password|passwd|secret|token|api[_-]?key|authorization|credential|cookie|otp|backup[_-]?code|two[_-]?factor)/i;

/**
 * Strict writer for new flows. It validates input, refuses to store credential
 * material in `details`, and propagates database errors instead of swallowing
 * them. Use `writeAudit` only for legacy call sites that still need the old
 * behaviour.
 */
export async function writeAuditEvent(data: AuditInput, writer: AuditWriter = prisma) {
  const action = data.action?.trim();
  if (!action) throw new Error("Audit action is required.");
  if (data.details && sensitiveDetailPattern.test(data.details)) {
    throw new Error("Audit details must not contain passwords, tokens, or other credentials.");
  }

  return writer.auditLog.create({
    data: {
      actorId: data.actorId ?? null,
      action,
      entity: data.entity ?? null,
      entityId: data.entityId ?? null,
      details: data.details ?? null,
      ipAddress: data.ipAddress ?? null,
    },
  });
}
