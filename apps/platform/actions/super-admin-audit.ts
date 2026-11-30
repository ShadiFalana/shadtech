"use server";

import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { writeAuditEvent } from "@/lib/audit";
import { prisma } from "@/lib/db";
import { requireControlCenterPermission } from "@/lib/super-admin";

/** Append-only audit export: caller supplies filters, the server constrains everything. */

const MAX_FILTER_LENGTH = 200;
const MAX_ROWS = 5000;
const MAX_RANGE_DAYS = 3650;
const MAX_DETAIL_LENGTH = 2000;
const MAX_TEXT_LENGTH = 500;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Invalid date");

const filterText = z.string().trim().min(1).max(MAX_FILTER_LENGTH);

const exportFiltersSchema = z
  .object({
    action: filterText.optional(),
    entity: filterText.optional(),
    actorId: filterText.optional(),
    entityId: filterText.optional(),
    from: isoDate.optional(),
    to: isoDate.optional(),
  })
  .strict()
  .refine((filters) => !filters.from || !filters.to || filters.from <= filters.to, "Invalid range")
  .refine((filters) => {
    if (!filters.from || !filters.to) return true;
    const span =
      Date.parse(`${filters.to}T00:00:00.000Z`) - Date.parse(`${filters.from}T00:00:00.000Z`);
    return span <= MAX_RANGE_DAYS * 86_400_000;
  }, "Range too large");

type ExportFilters = z.infer<typeof exportFiltersSchema>;

function formText(formData: FormData, key: string): string | undefined {
  const raw = formData.get(key);
  if (raw === null) return undefined;
  const value = String(raw).trim();
  return value || undefined;
}

function buildWhere(filters: ExportFilters): Prisma.AuditLogWhereInput {
  const where: Prisma.AuditLogWhereInput = {};
  if (filters.action) where.action = { contains: filters.action, mode: "insensitive" };
  if (filters.entity) where.entity = { contains: filters.entity, mode: "insensitive" };
  if (filters.actorId) where.actorId = filters.actorId;
  if (filters.entityId) where.entityId = filters.entityId;
  if (filters.from || filters.to) {
    where.createdAt = {
      ...(filters.from ? { gte: new Date(`${filters.from}T00:00:00.000Z`) } : {}),
      ...(filters.to ? { lte: new Date(`${filters.to}T23:59:59.999Z`) } : {}),
    };
  }
  return where;
}

// Legacy audit rows may predate the strict writer; never copy credential
// material from their details into a downloadable file.
const sensitiveDetailPattern =
  /(password|passwd|secret|token|api[_-]?key|authorization|credential|cookie|otp|backup[_-]?code|two[_-]?factor)/i;

function safeDetails(value: string | null): string {
  if (!value) return "";
  if (sensitiveDetailPattern.test(value)) return "[redacted]";
  return value.slice(0, MAX_DETAIL_LENGTH);
}

function boundedText(value: string | null | undefined): string {
  return value ? value.slice(0, MAX_TEXT_LENGTH) : "";
}

function csvCell(value: string): string {
  // Neutralise spreadsheet formulas before applying standard CSV quoting.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function exportAuditLogCsv(formData: FormData) {
  const session = await requireControlCenterPermission("audit.view");

  const parsed = exportFiltersSchema.safeParse({
    action: formText(formData, "action"),
    entity: formText(formData, "entity"),
    actorId: formText(formData, "actorId"),
    entityId: formText(formData, "entityId"),
    from: formText(formData, "from"),
    to: formText(formData, "to"),
  });
  if (!parsed.success) {
    return {
      ok: false as const,
      csv: "",
      filename: "",
      rowCount: 0,
      errorKey: "forms.validationError",
    };
  }

  const filters = parsed.data;
  const logs = await prisma.auditLog.findMany({
    where: buildWhere(filters),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: MAX_ROWS,
    select: {
      id: true,
      actorId: true,
      action: true,
      entity: true,
      entityId: true,
      details: true,
      ipAddress: true,
      createdAt: true,
      actor: { select: { name: true, email: true } },
    },
  });

  const lines: string[][] = [
    ["createdAt", "id", "action", "entity", "entityId", "actorId", "actorName", "actorEmail", "ipAddress", "details"],
    ...logs.map((row) => [
      row.createdAt.toISOString(),
      boundedText(row.id),
      boundedText(row.action),
      boundedText(row.entity),
      boundedText(row.entityId),
      boundedText(row.actorId),
      boundedText(row.actor?.name),
      boundedText(row.actor?.email),
      boundedText(row.ipAddress),
      safeDetails(row.details),
    ]),
  ];
  const csv = lines.map((line) => line.map(csvCell).join(",")).join("\r\n");

  const rowCount = logs.length;
  const truncated = rowCount === MAX_ROWS;
  const filename = `audit-log-${filters.from ?? "all"}-to-${filters.to ?? "all"}.csv`;
  const filterCount = Object.values(filters).filter(Boolean).length;

  await writeAuditEvent({
    actorId: session.user.id,
    action: "audit.export",
    entity: "audit",
    entityId: filename,
    details: `rows=${rowCount}; truncated=${String(truncated)}; filters=${filterCount}`,
  });

  return { ok: true as const, csv, filename, rowCount };
}
