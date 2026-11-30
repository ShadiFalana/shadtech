import { type Prisma } from "@prisma/client";
import { CreateUserForm } from "@/components/super-admin/user-control-forms";
import { UserCardGrid, type UserCard } from "@/components/super-admin/user-card-grid";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDate } from "@/lib/format";
import { normaliseRole } from "@/lib/permissions";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

const PAGE_SIZE = 24;
const roleValues = [
  "SUPER_ADMIN",
  "ADMIN",
  "SUPPORT_AGENT",
  "CONTENT_MANAGER",
  "CUSTOMER",
] as const;
const statusValues = ["ACTIVE", "SUSPENDED"] as const;

function firstValue(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export default async function SuperAdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string | string[];
    page?: string | string[];
    role?: string | string[];
    status?: string | string[];
  }>;
}) {
  const session = await requireControlCenterPermission("users.manage");
  const canManage = normaliseRole((session.user as { role?: string }).role) === "SUPER_ADMIN";
  const locale = await getServerLocale();
  const t = await getServerDictionary();

  const params = await searchParams;
  const query = firstValue(params.q).trim();
  const needle = query.toLocaleLowerCase();
  const roleFilter = firstValue(params.role).trim();
  const statusFilter = firstValue(params.status).trim();
  const requestedPage = Number.parseInt(firstValue(params.page), 10);
  const safeRequestedPage = Number.isFinite(requestedPage) && requestedPage > 0 ? requestedPage : 1;

  const matchingRoles = roleValues.filter((role) => {
    const label = translateKey(t, `roles.${role}`) ?? role;
    return (
      role.toLocaleLowerCase().includes(needle) ||
      label.toLocaleLowerCase().includes(needle)
    );
  });
  const matchingStatuses = statusValues.filter((status) => {
    const label = status === "ACTIVE" ? t.admin.active : t.admin.suspended;
    return (
      status.toLocaleLowerCase().includes(needle) ||
      label.toLocaleLowerCase().includes(needle)
    );
  });

  // Search and filters are evaluated by Prisma so pagination stays consistent.
  const where: Prisma.UserWhereInput = {};
  if (needle) {
    where.OR = [
      { name: { contains: needle, mode: "insensitive" } },
      { email: { contains: needle, mode: "insensitive" } },
      { role: { in: [...matchingRoles] } },
      { status: { in: [...matchingStatuses] } },
    ];
  }
  if (roleValues.some((role) => role === roleFilter)) {
    where.role = roleFilter as (typeof roleValues)[number];
  }
  if (statusValues.some((status) => status === statusFilter)) {
    where.status = statusFilter as (typeof statusValues)[number];
  }

  const total = await prisma.user.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(safeRequestedPage, totalPages);

  // Explicit select: no Account.password, TwoFactor.secret or other credentials
  // are ever fetched or rendered in this surface.
  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      twoFactorEnabled: true,
      createdAt: true,
    },
  });

  const hasDemoRecords = users.some((user) => user.id.startsWith("demo_"));

  const cards: UserCard[] = users.map((user) => {
    const roleLabel = translateKey(t, `roles.${user.role}`) ?? user.role;
    const statusLabel = user.status === "ACTIVE" ? t.admin.active : t.admin.suspended;
    return {
      id: user.id,
      name: user.name ?? "—",
      email: user.email,
      role: roleLabel,
      twoFactor: user.twoFactorEnabled ? t.common.yes : t.common.no,
      status: statusLabel,
      createdAt: formatDate(user.createdAt, locale),
      isDemo: user.id.startsWith("demo_"),
      canEdit: canManage && user.id !== session.user.id,
      canSuspend: canManage && user.id !== session.user.id && user.status === "ACTIVE",
      canRestore: canManage && user.id !== session.user.id && user.status === "SUSPENDED",
    };
  });

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.platformUsers" />
      {hasDemoRecords && <DemoNotice />}
      <SectionCard titleKey="superAdmin.createUser" descriptionKey="superAdmin.createUser">
        <CreateUserForm />
      </SectionCard>
      <UserCardGrid
        key={`${page}-${query}-${roleFilter}-${statusFilter}`}
        users={cards}
        query={query}
        roleFilter={roleFilter}
        statusFilter={statusFilter}
        roleOptions={roleValues.map((role) => ({
          value: role,
          label: translateKey(t, `roles.${role}`) ?? role,
        }))}
        statusOptions={statusValues.map((status) => ({
          value: status,
          label: status === "ACTIVE" ? t.admin.active : t.admin.suspended,
        }))}
        page={page}
        pageSize={PAGE_SIZE}
        total={total}
        labels={{
          search: t.common.search,
          name: t.forms.name,
          email: t.forms.email,
          role: t.forms.role,
          twoFactor: t.auth.twoFactorTitle,
          status: t.common.status,
          createdAt: t.common.createdAt,
          edit: t.common.edit,
          demo: t.common.demo,
          noResults: t.empty.search,
          bulkSuspend: t.superAdmin.bulkSuspend,
          bulkActions: t.superAdmin.bulkActions,
          restore: t.superAdmin.restoreAccount,
          selectAll: t.superAdmin.selectAll,
          selectedCount: t.superAdmin.selectedCount,
          confirmDestructive: t.superAdmin.confirmDestructive,
          previous: t.common.previous,
          next: t.common.next,
          pagination: t.common.pagination,
          applyFilters: t.superAdmin.applyFilters,
          clearFilters: t.superAdmin.clearFilters,
          allRoles: t.superAdmin.allRoles,
          allStatuses: t.superAdmin.allStatuses,
        }}
      />
    </div>
  );
}
