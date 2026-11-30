import "server-only";

import { TicketPriority, TicketStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { staffRoles } from "@/lib/permissions";
import {
  canReadTicket,
  isTicketStaff,
  ownsCustomerRecord,
} from "@/lib/tenant-access";

/** Hard ceiling for every Control Center query. */
export const SUPER_ADMIN_PAGE_SIZE = 50;
const CONTENT_PAGE_SIZE = 10;

/** Caller-supplied viewer context. Never infer a tenant key from organization rows. */
export type HubScope = {
  role?: string | null;
  customerProfileId?: string | null;
  userId?: string | null;
};

export type PageArg = { page?: number | string | null };

export type Paged<T> = {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export function firstParam(value: string | string[] | undefined | null): string | undefined {
  return Array.isArray(value) ? value[0] : value ?? undefined;
}

export function normalizePage(value: number | string | null | undefined): number {
  const parsed = typeof value === "number" ? value : Number(value ?? 1);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 1;
}

export function hubHref(
  base: string,
  page: number,
  params: Record<string, string | undefined> = {},
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, value);
  }
  search.set("page", String(page));
  return `${base}?${search.toString()}`;
}

export function hasDemoRows(rows: Array<{ id: string }>): boolean {
  return rows.some((row) => row.id.startsWith("demo_"));
}

function isPlatformScope(scope: HubScope): boolean {
  return scope.role === "SUPER_ADMIN";
}

async function pagedQuery<T>(
  pageValue: number | string | null | undefined,
  count: () => Promise<number>,
  find: (args: { skip: number; take: number }) => Promise<T[]>,
  pageSize: number = SUPER_ADMIN_PAGE_SIZE,
): Promise<Paged<T>> {
  const total = await count();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(normalizePage(pageValue), pageCount);
  const rows = await find({ skip: (page - 1) * pageSize, take: pageSize });
  return { rows, total, page, pageSize, pageCount };
}

const customerSelect = {
  id: true,
  company: true,
  city: true,
  country: true,
  createdAt: true,
  user: {
    select: {
      id: true,
      name: true,
      email: true,
      status: true,
      createdAt: true,
    },
  },
  _count: { select: { tickets: true } },
} satisfies Prisma.CustomerProfileSelect;

export type CustomerHubRow = Prisma.CustomerProfileGetPayload<{
  select: typeof customerSelect;
}>;

/** Customer profiles scoped through the shared customer-record predicate. */
export async function getCustomerHub(
  input: PageArg & { scope: HubScope },
): Promise<Paged<CustomerHubRow> & { activeCount: number; ticketCount: number }> {
  const { scope } = input;
  const where: Prisma.CustomerProfileWhereInput = isPlatformScope(scope)
    ? {}
    : { id: scope.customerProfileId ?? "" };
  const ticketWhere: Prisma.SupportTicketWhereInput = isTicketStaff(scope.role)
    ? {}
    : { customerId: scope.customerProfileId ?? "" };

  const result = await pagedQuery(
    input.page,
    () => prisma.customerProfile.count({ where }),
    ({ skip, take }) =>
      prisma.customerProfile.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: customerSelect,
      }),
  );

  const [activeCount, ticketCount] = await Promise.all([
    prisma.customerProfile.count({
      where: { ...where, user: { status: "ACTIVE" } },
    }),
    prisma.supportTicket.count({ where: ticketWhere }),
  ]);

  return {
    ...result,
    rows: result.rows.filter(
      (row) =>
        isPlatformScope(scope) || ownsCustomerRecord(scope.customerProfileId, row.id),
    ),
    activeCount,
    ticketCount,
  };
}

const staffSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  status: true,
  twoFactorEnabled: true,
  createdAt: true,
  employeeProfile: {
    select: {
      id: true,
      title: true,
      department: true,
      phone: true,
    },
  },
} satisfies Prisma.UserSelect;

export type StaffHubRow = Prisma.UserGetPayload<{ select: typeof staffSelect }>;

export async function getStaffHub(
  input: PageArg,
): Promise<Paged<StaffHubRow> & { activeCount: number; twoFactorCount: number }> {
  const where: Prisma.UserWhereInput = { role: { in: [...staffRoles] } };

  const result = await pagedQuery(
    input.page,
    () => prisma.user.count({ where }),
    ({ skip, take }) =>
      prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: staffSelect,
      }),
  );

  const [activeCount, twoFactorCount] = await Promise.all([
    prisma.user.count({ where: { ...where, status: "ACTIVE" } }),
    prisma.user.count({ where: { ...where, twoFactorEnabled: true } }),
  ]);

  return { ...result, activeCount, twoFactorCount };
}

const ticketSelect = {
  id: true,
  ticketNumber: true,
  subject: true,
  status: true,
  priority: true,
  customerId: true,
  createdAt: true,
  assignedTo: {
    select: { id: true, name: true, email: true },
  },
  customer: {
    select: {
      user: { select: { id: true, name: true, email: true } },
    },
  },
} satisfies Prisma.SupportTicketSelect;

export type TicketHubRow = Prisma.SupportTicketGetPayload<{
  select: typeof ticketSelect;
}>;

export type TicketHubFilters = {
  status?: string | null;
  priority?: string | null;
  assignee?: string | null;
  q?: string | null;
};

/** Global queue for Control Center, still passed through canReadTicket. */
export async function getTicketHub(
  input: PageArg & { scope: HubScope; filters?: TicketHubFilters },
): Promise<Paged<TicketHubRow> & { openCount: number }> {
  const { scope, filters = {} } = input;
  const where: Prisma.SupportTicketWhereInput = isTicketStaff(scope.role)
    ? {}
    : { customerId: scope.customerProfileId ?? "" };

  if (filters.status && Object.values(TicketStatus).includes(filters.status as TicketStatus)) {
    where.status = filters.status as TicketStatus;
  }
  if (
    filters.priority &&
    Object.values(TicketPriority).includes(filters.priority as TicketPriority)
  ) {
    where.priority = filters.priority as TicketPriority;
  }

  const assignee = filters.assignee?.trim() ?? "";
  if (assignee === "unassigned") where.assignedToId = null;
  else if (assignee === "me") where.assignedToId = scope.userId ?? "";
  else if (assignee) where.assignedToId = assignee;

  const term = filters.q?.trim() ?? "";
  if (term) {
    where.OR = [
      { subject: { contains: term, mode: "insensitive" } },
      { description: { contains: term, mode: "insensitive" } },
      { ticketNumber: { contains: term, mode: "insensitive" } },
      { customer: { user: { name: { contains: term, mode: "insensitive" } } } },
      { customer: { user: { email: { contains: term, mode: "insensitive" } } } },
    ];
  }

  const result = await pagedQuery(
    input.page,
    () => prisma.supportTicket.count({ where }),
    ({ skip, take }) =>
      prisma.supportTicket.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take,
        select: ticketSelect,
      }),
  );

  const openWhere: Prisma.SupportTicketWhereInput = {
    ...where,
    status: { in: ["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER"] },
  };
  const openCount = await prisma.supportTicket.count({ where: openWhere });

  return {
    ...result,
    rows: result.rows.filter((ticket) =>
      canReadTicket({
        role: scope.role,
        customerProfileId: scope.customerProfileId,
        ticket: { customerId: ticket.customerId },
      }),
    ),
    openCount,
  };
}

const serviceSelect = {
  id: true,
  name: true,
  slug: true,
  isActive: true,
  isFeatured: true,
  createdAt: true,
  category: { select: { id: true, name: true, slug: true } },
  _count: { select: { serviceRequests: true, tickets: true } },
} satisfies Prisma.ServiceSelect;

const serviceCategorySelect = {
  id: true,
  name: true,
  slug: true,
  isActive: true,
  createdAt: true,
  _count: { select: { services: true } },
} satisfies Prisma.ServiceCategorySelect;

export type ServiceHubRow = Prisma.ServiceGetPayload<{ select: typeof serviceSelect }>;
export type ServiceCategoryHubRow = Prisma.ServiceCategoryGetPayload<{
  select: typeof serviceCategorySelect;
}>;

export async function getServiceHub(input: PageArg) {
  const [services, categories, activeServices, totalRequests] = await Promise.all([
    pagedQuery(
      input.page,
      () => prisma.service.count(),
      ({ skip, take }) =>
        prisma.service.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: serviceSelect,
        }),
    ),
    pagedQuery(
      input.page,
      () => prisma.serviceCategory.count(),
      ({ skip, take }) =>
        prisma.serviceCategory.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: serviceCategorySelect,
        }),
    ),
    prisma.service.count({ where: { isActive: true } }),
    prisma.serviceRequest.count(),
  ]);

  return { services, categories, activeServices, totalRequests };
}

const organizationSelect = {
  id: true,
  name: true,
  slug: true,
  domain: true,
  isActive: true,
  createdAt: true,
  _count: {
    select: {
      memberships: true,
      departments: true,
      locations: true,
    },
  },
} satisfies Prisma.OrganizationSelect;

const departmentSelect = {
  id: true,
  name: true,
  createdAt: true,
  organization: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.DepartmentSelect;

const locationSelect = {
  id: true,
  name: true,
  address: true,
  city: true,
  country: true,
  createdAt: true,
  organization: { select: { id: true, name: true, slug: true } },
} satisfies Prisma.LocationSelect;

export type OrganizationHubRow = Prisma.OrganizationGetPayload<{
  select: typeof organizationSelect;
}>;
export type DepartmentHubRow = Prisma.DepartmentGetPayload<{
  select: typeof departmentSelect;
}>;
export type LocationHubRow = Prisma.LocationGetPayload<{ select: typeof locationSelect }>;

export async function getOrganizationHub(input: PageArg) {
  const [organizations, departments, locations, memberCount] = await Promise.all([
    pagedQuery(
      input.page,
      () => prisma.organization.count(),
      ({ skip, take }) =>
        prisma.organization.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: organizationSelect,
        }),
    ),
    pagedQuery(
      input.page,
      () => prisma.department.count(),
      ({ skip, take }) =>
        prisma.department.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: departmentSelect,
        }),
    ),
    pagedQuery(
      input.page,
      () => prisma.location.count(),
      ({ skip, take }) =>
        prisma.location.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: locationSelect,
        }),
    ),
    prisma.organizationMembership.count(),
  ]);

  return { organizations, departments, locations, memberCount };
}

const faqSelect = {
  id: true,
  question: true,
  category: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.FAQSelect;

const announcementSelect = {
  id: true,
  title: true,
  isActive: true,
  startsAt: true,
  endsAt: true,
  createdAt: true,
} satisfies Prisma.AnnouncementSelect;

const articleSelect = {
  id: true,
  title: true,
  category: true,
  isPublished: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, name: true, email: true } },
} satisfies Prisma.KnowledgeArticleSelect;

const blogPostSelect = {
  id: true,
  title: true,
  isPublished: true,
  publishedAt: true,
  createdAt: true,
  author: { select: { id: true, name: true, email: true } },
} satisfies Prisma.BlogPostSelect;

const testimonialSelect = {
  id: true,
  name: true,
  company: true,
  rating: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.TestimonialSelect;

export type FaqHubRow = Prisma.FAQGetPayload<{ select: typeof faqSelect }>;
export type AnnouncementHubRow = Prisma.AnnouncementGetPayload<{
  select: typeof announcementSelect;
}>;
export type ArticleHubRow = Prisma.KnowledgeArticleGetPayload<{
  select: typeof articleSelect;
}>;
export type BlogPostHubRow = Prisma.BlogPostGetPayload<{
  select: typeof blogPostSelect;
}>;
export type TestimonialHubRow = Prisma.TestimonialGetPayload<{
  select: typeof testimonialSelect;
}>;

export async function getContentHub(input: PageArg) {
  const [faqs, announcements, articles, posts, testimonials] = await Promise.all([
    pagedQuery(
      input.page,
      () => prisma.fAQ.count(),
      ({ skip, take }) =>
        prisma.fAQ.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: faqSelect,
        }),
      CONTENT_PAGE_SIZE,
    ),
    pagedQuery(
      input.page,
      () => prisma.announcement.count(),
      ({ skip, take }) =>
        prisma.announcement.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: announcementSelect,
        }),
      CONTENT_PAGE_SIZE,
    ),
    pagedQuery(
      input.page,
      () => prisma.knowledgeArticle.count(),
      ({ skip, take }) =>
        prisma.knowledgeArticle.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: articleSelect,
        }),
      CONTENT_PAGE_SIZE,
    ),
    pagedQuery(
      input.page,
      () => prisma.blogPost.count(),
      ({ skip, take }) =>
        prisma.blogPost.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: blogPostSelect,
        }),
      CONTENT_PAGE_SIZE,
    ),
    pagedQuery(
      input.page,
      () => prisma.testimonial.count(),
      ({ skip, take }) =>
        prisma.testimonial.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: testimonialSelect,
        }),
      CONTENT_PAGE_SIZE,
    ),
  ]);

  return {
    faqs,
    announcements,
    articles,
    posts,
    testimonials,
    pageCount: Math.max(
      faqs.pageCount,
      announcements.pageCount,
      articles.pageCount,
      posts.pageCount,
      testimonials.pageCount,
    ),
  };
}

const attachmentSelect = {
  id: true,
  fileName: true,
  fileUrl: true,
  fileSize: true,
  mimeType: true,
  uploadedBy: true,
  createdAt: true,
  ticket: {
    select: {
      id: true,
      subject: true,
      customer: {
        select: {
          user: { select: { id: true, name: true, email: true } },
        },
      },
    },
  },
} satisfies Prisma.TicketAttachmentSelect;

const avatarSelect = {
  id: true,
  name: true,
  email: true,
  image: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export type AttachmentHubRow = Prisma.TicketAttachmentGetPayload<{
  select: typeof attachmentSelect;
}>;
export type AvatarHubRow = Prisma.UserGetPayload<{ select: typeof avatarSelect }>;

/** Read-only inventory: ticket attachments plus avatar URLs already stored on users. */
export async function getFilesHub(input: { attachmentPage?: number | string | null; avatarPage?: number | string | null }) {
  const [attachments, avatars, sizeAggregate] = await Promise.all([
    pagedQuery(
      input.attachmentPage,
      () => prisma.ticketAttachment.count(),
      ({ skip, take }) =>
        prisma.ticketAttachment.findMany({
          orderBy: { createdAt: "desc" },
          skip,
          take,
          select: attachmentSelect,
        }),
    ),
    pagedQuery(
      input.avatarPage,
      () => prisma.user.count({ where: { image: { not: null } } }),
      ({ skip, take }) =>
        prisma.user.findMany({
          where: { image: { not: null } },
          orderBy: { updatedAt: "desc" },
          skip,
          take,
          select: avatarSelect,
        }),
    ),
    prisma.ticketAttachment.aggregate({ _sum: { fileSize: true } }),
  ]);

  return {
    attachments,
    avatars,
    totalFiles: attachments.total + avatars.total,
    totalBytes: sizeAggregate._sum.fileSize ?? 0,
  };
}
