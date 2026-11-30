"use server";

import { z } from "zod";
import { prisma } from "@/lib/db";
import { translateKey, type Dictionary } from "@/lib/dictionaries";
import { getServerDictionary } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

/** Platform reports. The range is caller-supplied; every aggregate is server-side. */

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid date")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Invalid date");

const reportSection = z.enum([
  "all",
  "users",
  "customers",
  "staff",
  "tickets",
  "services",
  "admin",
  "security",
]);

const reportRangeSchema = z
  .object({
    from: isoDate,
    to: isoDate,
    section: reportSection.optional(),
  })
  .refine((range) => range.from <= range.to, "Invalid range");

type ReportSection = z.infer<typeof reportSection>;
type ReportInput = { from: string; to: string; section?: ReportSection };
type ReportRange = { from: string; to: string };
type ReportRow = { metric: string; value: number };
type ChartDatum = { label: string; value: number };
type ReportChart = { titleKey: string; data: ChartDatum[] };
type ReportData = { rows: ReportRow[]; charts: ReportChart[] };

const ticketStatuses = ["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "RESOLVED", "CLOSED"] as const;
const ticketPriorities = ["LOW", "MEDIUM", "HIGH", "CRITICAL"] as const;
const adminRoles = ["ADMIN", "SUPER_ADMIN"] as const;
const staffRoles = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT", "CONTENT_MANAGER"] as const;
const customerLocales = ["EN", "AR"] as const;
const customerThemes = ["LIGHT", "DARK", "SYSTEM"] as const;
const userStatuses = ["ACTIVE", "SUSPENDED"] as const;
const TOP_N = 8;

function rangeBounds(range: ReportRange) {
  return {
    createdAt: {
      gte: new Date(`${range.from}T00:00:00.000Z`),
      lte: new Date(`${range.to}T23:59:59.999Z`),
    },
  };
}

type RangeBounds = ReturnType<typeof rangeBounds>;

function csvCell(value: string | number) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildCsv(rows: ReportRow[]) {
  const lines = [
    ["metric", "value"],
    ...rows.map((row) => [row.metric, row.value] as const),
  ];
  return lines.map((line) => line.map(csvCell).join(",")).join("\r\n");
}

function toRows(prefix: string, entries: ReadonlyArray<readonly [string, number]>): ReportRow[] {
  return entries.map(([key, value]) => ({ metric: `${prefix}.${key}`, value }));
}

function toChart(titleKey: string, entries: ReadonlyArray<readonly [string, number]>): ReportChart {
  return { titleKey, data: entries.map(([label, value]) => ({ label, value })) };
}

/**
 * All queries below are counts or groupBy over low-cardinality enum/boolean
 * fields; free-text groupBy results are explicitly capped. Only aggregate
 * numbers and action labels leave this function - never audit details, IP
 * addresses, credentials, tokens or raw user records.
 */
async function collectReportData(
  section: ReportSection,
  where: RangeBounds,
  t: Dictionary,
): Promise<ReportData> {
  switch (section) {
    case "users": {
      const [total, active, suspended, verified, unverified, roleGroups] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.count({ where: { ...where, status: "ACTIVE" } }),
        prisma.user.count({ where: { ...where, status: "SUSPENDED" } }),
        prisma.user.count({ where: { ...where, emailVerified: true } }),
        prisma.user.count({ where: { ...where, emailVerified: false } }),
        prisma.user.groupBy({ by: ["role"], where, _count: { _all: true } }),
      ]);

      const roleEntries: Array<readonly [string, number]> = roleGroups.map((group) => [
        translateKey(t, `roles.${group.role}`) ?? group.role,
        group._count._all,
      ]);
      const statusEntries: Array<readonly [string, number]> = userStatuses.map((status) => [
        translateKey(t, `statuses.${status}`) ?? status,
        status === "ACTIVE" ? active : suspended,
      ]);

      return {
        rows: [
          { metric: "users.total", value: total },
          ...toRows("users.role", roleEntries),
          ...toRows("users.status", statusEntries),
          { metric: "users.verified", value: verified },
          { metric: "users.unverified", value: unverified },
        ],
        charts: [toChart("superAdmin.userReport", roleEntries), toChart("common.status", statusEntries)],
      };
    }

    case "customers": {
      const [total, withCompany, withPhone, localeGroups, themeGroups] = await Promise.all([
        prisma.customerProfile.count({ where }),
        prisma.customerProfile.count({ where: { ...where, company: { not: null } } }),
        prisma.customerProfile.count({ where: { ...where, phone: { not: null } } }),
        prisma.customerProfile.groupBy({ by: ["locale"], where, _count: { _all: true } }),
        prisma.customerProfile.groupBy({ by: ["theme"], where, _count: { _all: true } }),
      ]);

      const localeEntries: Array<readonly [string, number]> = customerLocales.map((locale) => [
        locale,
        localeGroups.find((group) => group.locale === locale)?._count._all ?? 0,
      ]);
      const themeEntries: Array<readonly [string, number]> = customerThemes.map((theme) => [
        theme,
        themeGroups.find((group) => group.theme === theme)?._count._all ?? 0,
      ]);

      return {
        rows: [
          { metric: "customers.total", value: total },
          ...toRows("customers.locale", localeEntries),
          ...toRows("customers.theme", themeEntries),
          { metric: "customers.withCompany", value: withCompany },
          { metric: "customers.withPhone", value: withPhone },
        ],
        charts: [toChart("superAdmin.customerReport", localeEntries), toChart("sections.details", themeEntries)],
      };
    }

    case "staff": {
      const staffWhere = { ...where, role: { in: [...staffRoles] } };
      const [total, employeeProfiles, withTwoFactor, suspended, roleGroups] = await Promise.all([
        prisma.user.count({ where: staffWhere }),
        prisma.employeeProfile.count({ where }),
        prisma.user.count({ where: { ...staffWhere, twoFactorEnabled: true } }),
        prisma.user.count({ where: { ...staffWhere, status: "SUSPENDED" } }),
        prisma.user.groupBy({ by: ["role"], where: staffWhere, _count: { _all: true } }),
      ]);

      const roleEntries: Array<readonly [string, number]> = roleGroups.map((group) => [
        translateKey(t, `roles.${group.role}`) ?? group.role,
        group._count._all,
      ]);
      const statusEntries: Array<readonly [string, number]> = [
        ["active", total - suspended],
        ["suspended", suspended],
      ];

      return {
        rows: [
          { metric: "staff.total", value: total },
          ...toRows("staff.role", roleEntries),
          { metric: "staff.employeeProfiles", value: employeeProfiles },
          { metric: "staff.twoFactorEnabled", value: withTwoFactor },
          { metric: "staff.suspended", value: suspended },
        ],
        charts: [toChart("superAdmin.staffReport", roleEntries), toChart("common.status", statusEntries)],
      };
    }

    case "tickets": {
      const [total, resolved, closed, assigned, statusGroups, priorityGroups] = await Promise.all([
        prisma.supportTicket.count({ where }),
        prisma.supportTicket.count({ where: { ...where, resolvedAt: { not: null } } }),
        prisma.supportTicket.count({ where: { ...where, closedAt: { not: null } } }),
        prisma.supportTicket.count({ where: { ...where, assignedToId: { not: null } } }),
        prisma.supportTicket.groupBy({ by: ["status"], where, _count: { _all: true } }),
        prisma.supportTicket.groupBy({ by: ["priority"], where, _count: { _all: true } }),
      ]);

      const statusEntries: Array<readonly [string, number]> = ticketStatuses.map((status) => [
        translateKey(t, `statuses.${status}`) ?? status,
        statusGroups.find((group) => group.status === status)?._count._all ?? 0,
      ]);
      const priorityEntries: Array<readonly [string, number]> = ticketPriorities.map((priority) => [
        translateKey(t, `priorities.${priority}`) ?? priority,
        priorityGroups.find((group) => group.priority === priority)?._count._all ?? 0,
      ]);

      return {
        rows: [
          { metric: "tickets.total", value: total },
          ...toRows("tickets.status", statusEntries),
          ...toRows("tickets.priority", priorityEntries),
          { metric: "tickets.resolved", value: resolved },
          { metric: "tickets.closed", value: closed },
          { metric: "tickets.assigned", value: assigned },
        ],
        charts: [
          toChart("superAdmin.ticketReport", statusEntries),
          toChart("admin.ticketsByPriority", priorityEntries),
        ],
      };
    }

    case "services": {
      const [total, active, inactive, featured, categories, requests] = await Promise.all([
        prisma.service.count({ where }),
        prisma.service.count({ where: { ...where, isActive: true } }),
        prisma.service.count({ where: { ...where, isActive: false } }),
        prisma.service.count({ where: { ...where, isFeatured: true } }),
        prisma.serviceCategory.count({ where }),
        prisma.serviceRequest.count({ where }),
      ]);

      const visibilityEntries: Array<readonly [string, number]> = [
        ["active", active],
        ["inactive", inactive],
        ["featured", featured],
        ["requests", requests],
      ];

      return {
        rows: [
          { metric: "services.total", value: total },
          ...toRows("services.visibility", visibilityEntries),
          { metric: "services.categories", value: categories },
        ],
        charts: [toChart("superAdmin.serviceReport", visibilityEntries)],
      };
    }

    case "admin": {
      const adminWhere = {
        ...where,
        actor: { is: { role: { in: [...adminRoles] } } },
      };
      const [auditEvents, adminActions, actionGroups] = await Promise.all([
        prisma.auditLog.count({ where }),
        prisma.auditLog.count({ where: adminWhere }),
        prisma.auditLog.groupBy({
          by: ["action"],
          where: adminWhere,
          _count: { _all: true },
          orderBy: { _count: { action: "desc" } },
          take: TOP_N,
        }),
      ]);

      const actionEntries: Array<readonly [string, number]> = actionGroups.map((group) => [
        group.action,
        group._count._all,
      ]);

      return {
        rows: [
          { metric: "admin.auditEvents", value: auditEvents },
          { metric: "admin.actions", value: adminActions },
          ...toRows("admin.action", actionEntries),
        ],
        charts: [toChart("superAdmin.adminActivityReport", actionEntries)],
      };
    }

    case "security": {
      const authWhere = { ...where, entity: "auth" };
      const [authEvents, twoFactorUsers, suspendedUsers, actionGroups] = await Promise.all([
        prisma.auditLog.count({ where: authWhere }),
        prisma.user.count({ where: { ...where, twoFactorEnabled: true } }),
        prisma.user.count({ where: { ...where, status: "SUSPENDED" } }),
        prisma.auditLog.groupBy({
          by: ["action"],
          where: authWhere,
          _count: { _all: true },
          orderBy: { _count: { action: "desc" } },
          take: TOP_N,
        }),
      ]);

      const actionEntries: Array<readonly [string, number]> = actionGroups.map((group) => [
        group.action,
        group._count._all,
      ]);

      return {
        rows: [
          { metric: "security.authEvents", value: authEvents },
          { metric: "security.twoFactorUsers", value: twoFactorUsers },
          { metric: "security.suspendedUsers", value: suspendedUsers },
          ...toRows("security.action", actionEntries),
        ],
        charts: [toChart("superAdmin.securityReport", actionEntries)],
      };
    }

    case "all":
    default: {
      // Keep the legacy "all" export shape (and its filename) unchanged while
      // still giving the overview page one bounded chart per report section.
      const [
        users,
        customers,
        tickets,
        services,
        auditEvents,
        adminActions,
        statusGroups,
        roleGroups,
        actionGroups,
        localeGroups,
        staffRoleGroups,
        inactiveServices,
        authActionGroups,
      ] = await Promise.all([
        prisma.user.count({ where }),
        prisma.customerProfile.count({ where }),
        prisma.supportTicket.count({ where }),
        prisma.service.count({ where: { ...where, isActive: true } }),
        prisma.auditLog.count({ where }),
        prisma.auditLog.count({
          where: { ...where, actor: { is: { role: { in: [...adminRoles] } } } },
        }),
        prisma.supportTicket.groupBy({ by: ["status"], where, _count: { _all: true } }),
        prisma.user.groupBy({ by: ["role"], where, _count: { _all: true } }),
        prisma.auditLog.groupBy({
          by: ["action"],
          where,
          _count: { _all: true },
          orderBy: { _count: { action: "desc" } },
          take: TOP_N,
        }),
        prisma.customerProfile.groupBy({ by: ["locale"], where, _count: { _all: true } }),
        prisma.user.groupBy({
          by: ["role"],
          where: { ...where, role: { in: [...staffRoles] } },
          _count: { _all: true },
        }),
        prisma.service.count({ where: { ...where, isActive: false } }),
        prisma.auditLog.groupBy({
          by: ["action"],
          where: { ...where, entity: "auth" },
          _count: { _all: true },
          orderBy: { _count: { action: "desc" } },
          take: TOP_N,
        }),
      ]);

      const rows: ReportRow[] = [
        { metric: "users", value: users },
        { metric: "customers", value: customers },
        { metric: "tickets", value: tickets },
        { metric: "services", value: services },
        { metric: "auditEvents", value: auditEvents },
        { metric: "adminActions", value: adminActions },
      ];

      const statusEntries: Array<readonly [string, number]> = ticketStatuses.map((status) => [
        translateKey(t, `statuses.${status}`) ?? status,
        statusGroups.find((group) => group.status === status)?._count._all ?? 0,
      ]);
      const roleEntries: Array<readonly [string, number]> = roleGroups.map((group) => [
        translateKey(t, `roles.${group.role}`) ?? group.role,
        group._count._all,
      ]);
      const actionEntries: Array<readonly [string, number]> = actionGroups.map((group) => [
        group.action,
        group._count._all,
      ]);
      const localeEntries: Array<readonly [string, number]> = customerLocales.map((locale) => [
        locale,
        localeGroups.find((group) => group.locale === locale)?._count._all ?? 0,
      ]);
      const staffRoleEntries: Array<readonly [string, number]> = staffRoleGroups.map((group) => [
        translateKey(t, `roles.${group.role}`) ?? group.role,
        group._count._all,
      ]);
      const serviceEntries: Array<readonly [string, number]> = [
        ["active", services],
        ["inactive", inactiveServices],
      ];
      const authActionEntries: Array<readonly [string, number]> = authActionGroups.map((group) => [
        group.action,
        group._count._all,
      ]);

      return {
        rows,
        charts: [
          toChart("superAdmin.userReport", roleEntries),
          toChart("superAdmin.customerReport", localeEntries),
          toChart("superAdmin.staffReport", staffRoleEntries),
          toChart("superAdmin.ticketReport", statusEntries),
          toChart("superAdmin.serviceReport", serviceEntries),
          toChart("superAdmin.adminActivityReport", actionEntries),
          toChart("superAdmin.securityReport", authActionEntries),
        ],
      };
    }
  }
}

/** Read-only aggregate snapshot used by the reports page. */
export async function getSuperAdminReportData(input: ReportInput) {
  await requireControlCenterPermission("reports.view");

  const parsed = reportRangeSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, errorKey: "forms.validationError" };

  const section = parsed.data.section ?? "all";
  const t = await getServerDictionary();
  const data = await collectReportData(section, rangeBounds(parsed.data), t);

  return {
    ok: true as const,
    section,
    from: parsed.data.from,
    to: parsed.data.to,
    rows: data.rows,
    charts: data.charts,
  };
}

export async function exportSuperAdminReport(input: ReportInput) {
  const session = await requireControlCenterPermission("reports.view");
  const parsed = reportRangeSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, errorKey: "forms.validationError" };

  const section = parsed.data.section ?? "all";
  const t = await getServerDictionary();
  const { rows } = await collectReportData(section, rangeBounds(parsed.data), t);
  const csv = buildCsv(rows);

  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      action: "report.export",
      entity: "report",
      details: `from=${parsed.data.from}; to=${parsed.data.to}; section=${section}; rows=${rows.length}`,
    },
  });

  const filename =
    section === "all"
      ? `super-admin-report-${parsed.data.from}-to-${parsed.data.to}.csv`
      : `super-admin-report-${section}-${parsed.data.from}-to-${parsed.data.to}.csv`;

  return {
    ok: true as const,
    csv,
    filename,
    rowCount: rows.length,
  };
}
