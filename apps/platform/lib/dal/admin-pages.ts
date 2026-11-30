import "server-only";

import { type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { hasPermission } from "@/lib/permissions";
import { firstParam, normalizePage, type HubScope } from "@/lib/super-admin/data";

/**
 * Bounded reads for admin list pages. Every query uses an explicit select, an
 * explicit where/orderBy, and a capped `take`. Caller-supplied viewer context is
 * never inferred from URL params or from organization rows.
 */

export const ADMIN_PAGE_SIZE = 10;
export const ADMIN_MAX_PAGE_SIZE = 50;

export type AdminPageArg = {
  page?: number | string | string[] | null;
};

export type AdminListScope = HubScope & {
  grantedPermissions?: readonly string[] | null;
  revokedPermissions?: readonly string[] | null;
};

export type PagedRows<T> = {
  rows: T[];
  total: number;
  page: number;
  pageCount: number;
};

export type AdminListFilters = {
  q?: string | string[] | null;
};

export type AdminListInput = AdminPageArg & {
  scope?: AdminListScope;
  filters?: AdminListFilters;
};

/** Build the DAL scope from an already-authorized session user. */
export function adminListScope(viewer: {
  id?: string | null;
  role?: string | null;
  grantedPermissions?: readonly string[] | null;
  revokedPermissions?: readonly string[] | null;
}): AdminListScope {
  return {
    role: viewer.role,
    userId: viewer.id ?? null,
    grantedPermissions: viewer.grantedPermissions,
    revokedPermissions: viewer.revokedPermissions,
  };
}

function boundedTake(value?: number | null): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return ADMIN_PAGE_SIZE;
  return Math.min(ADMIN_MAX_PAGE_SIZE, Math.max(1, Math.floor(value)));
}

function pageValue(value: AdminPageArg["page"]): string | undefined {
  return typeof value === "number" ? String(value) : firstParam(value);
}

/**
 * Generic page helper. `where`, `orderBy`, and `select` must be passed by the
 * caller, and `take` can never exceed ADMIN_MAX_PAGE_SIZE.
 */
export async function pagedAdminQuery<T, TSelect, TWhere, TOrderBy>({
  page,
  where,
  orderBy,
  select,
  take,
  count,
  findMany,
}: {
  page?: AdminPageArg["page"];
  where: TWhere;
  orderBy: TOrderBy;
  select: TSelect;
  take?: number | null;
  count: (args: { where: TWhere }) => Promise<number>;
  findMany: (args: {
    where: TWhere;
    orderBy: TOrderBy;
    select: TSelect;
    skip: number;
    take: number;
  }) => Promise<T[]>;
}): Promise<PagedRows<T>> {
  const pageSize = boundedTake(take);
  const total = await count({ where });
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(normalizePage(pageValue(page)), pageCount);

  const rows = await findMany({
    where,
    orderBy,
    select,
    skip: (currentPage - 1) * pageSize,
    take: pageSize,
  });

  return { rows, total, page: currentPage, pageCount };
}

function searchTerm(filters?: AdminListFilters): string {
  return firstParam(filters?.q)?.trim() ?? "";
}

function canRead(scope: AdminListScope | undefined, permission: "content.manage" | "audit.view"): boolean {
  // An omitted scope means a trusted server caller already authorized access.
  // A supplied scope is re-checked here; URL parameters are never trusted.
  return !scope || hasPermission(scope, permission);
}

function emptyWhere(): { id: string } {
  return { id: "" };
}

const messageSelect = {
  id: true,
  name: true,
  email: true,
  subject: true,
  message: true,
  isRead: true,
  createdAt: true,
} satisfies Prisma.ContactMessageSelect;

const messageOrderBy: Prisma.ContactMessageOrderByWithRelationInput = { createdAt: "desc" };

export type AdminMessageRow = Prisma.ContactMessageGetPayload<{ select: typeof messageSelect }>;
export type AdminMessagesResult = PagedRows<AdminMessageRow> & { unread: number };

export async function getAdminMessages(input: AdminListInput): Promise<AdminMessagesResult> {
  const { scope, filters } = input;
  const allowed = canRead(scope, "content.manage");
  const baseWhere: Prisma.ContactMessageWhereInput = allowed ? {} : emptyWhere();
  const where: Prisma.ContactMessageWhereInput = { ...baseWhere };
  const term = searchTerm(filters);

  if (term) {
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { email: { contains: term, mode: "insensitive" } },
      { subject: { contains: term, mode: "insensitive" } },
      { message: { contains: term, mode: "insensitive" } },
    ];
  }

  const [page, unread] = await Promise.all([
    pagedAdminQuery<
      AdminMessageRow,
      typeof messageSelect,
      Prisma.ContactMessageWhereInput,
      Prisma.ContactMessageOrderByWithRelationInput
    >({
      page: input.page,
      where,
      orderBy: messageOrderBy,
      select: messageSelect,
      count: (args) => prisma.contactMessage.count(args),
      findMany: (args) => prisma.contactMessage.findMany(args),
    }),
    prisma.contactMessage.count({ where: { ...baseWhere, isRead: false } }),
  ]);

  return { ...page, unread };
}

const workflowSelect = {
  id: true,
  name: true,
  trigger: true,
  conditions: true,
  actions: true,
  isEnabled: true,
  createdAt: true,
} satisfies Prisma.WorkflowSelect;

const workflowOrderBy: Prisma.WorkflowOrderByWithRelationInput = { createdAt: "desc" };

export type AdminWorkflowRow = Prisma.WorkflowGetPayload<{ select: typeof workflowSelect }>;

export async function getAdminWorkflows(input: AdminListInput): Promise<PagedRows<AdminWorkflowRow>> {
  const { scope, filters } = input;
  const allowed = canRead(scope, "content.manage");
  const where: Prisma.WorkflowWhereInput = allowed ? {} : emptyWhere();
  const term = searchTerm(filters);

  if (term) {
    where.OR = [
      { name: { contains: term, mode: "insensitive" } },
      { trigger: { contains: term, mode: "insensitive" } },
      { conditions: { contains: term, mode: "insensitive" } },
      { actions: { contains: term, mode: "insensitive" } },
    ];
  }

  return pagedAdminQuery<
    AdminWorkflowRow,
    typeof workflowSelect,
    Prisma.WorkflowWhereInput,
    Prisma.WorkflowOrderByWithRelationInput
  >({
    page: input.page,
    where,
    orderBy: workflowOrderBy,
    select: workflowSelect,
    count: (args) => prisma.workflow.count(args),
    findMany: (args) => prisma.workflow.findMany(args),
  });
}

const auditLogSelect = {
  id: true,
  action: true,
  entity: true,
  entityId: true,
  details: true,
  createdAt: true,
  actor: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} satisfies Prisma.AuditLogSelect;

const auditLogOrderBy: Prisma.AuditLogOrderByWithRelationInput = { createdAt: "desc" };

export type AdminAuditLogRow = Prisma.AuditLogGetPayload<{ select: typeof auditLogSelect }>;

export async function getAdminAuditLogs(input: AdminListInput): Promise<PagedRows<AdminAuditLogRow>> {
  const { scope, filters } = input;
  const allowed = canRead(scope, "audit.view");
  const where: Prisma.AuditLogWhereInput = allowed ? {} : emptyWhere();
  const term = searchTerm(filters);

  if (term) {
    where.OR = [
      { action: { contains: term, mode: "insensitive" } },
      { entity: { contains: term, mode: "insensitive" } },
      { entityId: { contains: term, mode: "insensitive" } },
      { details: { contains: term, mode: "insensitive" } },
      { actor: { name: { contains: term, mode: "insensitive" } } },
      { actor: { email: { contains: term, mode: "insensitive" } } },
    ];
  }

  return pagedAdminQuery<
    AdminAuditLogRow,
    typeof auditLogSelect,
    Prisma.AuditLogWhereInput,
    Prisma.AuditLogOrderByWithRelationInput
  >({
    page: input.page,
    where,
    orderBy: auditLogOrderBy,
    select: auditLogSelect,
    count: (args) => prisma.auditLog.count(args),
    findMany: (args) => prisma.auditLog.findMany(args),
  });
}

const notificationSelect = {
  id: true,
  title: true,
  body: true,
  type: true,
  isRead: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
    },
  },
} satisfies Prisma.NotificationSelect;

const notificationOrderBy: Prisma.NotificationOrderByWithRelationInput = { createdAt: "desc" };

export type AdminNotificationRow = Prisma.NotificationGetPayload<{ select: typeof notificationSelect }>;
export type AdminNotificationsResult = PagedRows<AdminNotificationRow> & { unread: number };

export async function getAdminNotifications(input: AdminListInput): Promise<AdminNotificationsResult> {
  const { scope, filters } = input;
  const allowed = canRead(scope, "content.manage");
  // Mirror the super-admin DAL: platform staff see the queue; any other
  // caller-supplied scope is narrowed to their own user-keyed records.
  const baseWhere: Prisma.NotificationWhereInput = allowed ? {} : { userId: scope?.userId ?? "" };
  const where: Prisma.NotificationWhereInput = { ...baseWhere };
  const term = searchTerm(filters);

  if (term) {
    where.OR = [
      { title: { contains: term, mode: "insensitive" } },
      { body: { contains: term, mode: "insensitive" } },
      { type: { contains: term, mode: "insensitive" } },
      { user: { name: { contains: term, mode: "insensitive" } } },
      { user: { email: { contains: term, mode: "insensitive" } } },
    ];
  }

  const [page, unread] = await Promise.all([
    pagedAdminQuery<
      AdminNotificationRow,
      typeof notificationSelect,
      Prisma.NotificationWhereInput,
      Prisma.NotificationOrderByWithRelationInput
    >({
      page: input.page,
      where,
      orderBy: notificationOrderBy,
      select: notificationSelect,
      count: (args) => prisma.notification.count(args),
      findMany: (args) => prisma.notification.findMany(args),
    }),
    prisma.notification.count({ where: { ...baseWhere, isRead: false } }),
  ]);

  return { ...page, unread };
}
