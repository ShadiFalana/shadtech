import Link from "next/link";
import { notFound } from "next/navigation";
import {
  StaffProfileForm,
  StaffSessionsForm,
  StaffStatusForm,
} from "@/components/super-admin/staff-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { DetailsGrid } from "@/components/workspace/details-grid";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDate, formatDateTime } from "@/lib/format";
import { canSuspendSuperAdmin, normaliseRole, staffRoles } from "@/lib/permissions";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

const ACTIVITY_LIMIT = 20;

export default async function SuperAdminStaffDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireControlCenterPermission("users.manage");
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      bio: true,
      role: true,
      status: true,
      twoFactorEnabled: true,
      emailVerified: true,
      createdAt: true,
      updatedAt: true,
      employeeProfile: { select: { title: true, department: true, phone: true, bio: true } },
    },
  });
  if (!user || !staffRoles.includes(normaliseRole(user.role))) notFound();

  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);
  const [sessionCount, assignedTickets, activity, activeSuperAdmins] = await Promise.all([
    prisma.session.count({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
    }),
    prisma.supportTicket.findMany({
      where: { assignedToId: user.id },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_LIMIT,
      select: {
        id: true,
        ticketNumber: true,
        subject: true,
        status: true,
        priority: true,
        createdAt: true,
        customer: { select: { user: { select: { name: true, email: true } } } },
      },
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [{ actorId: user.id }, { entityId: user.id }],
      },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_LIMIT,
      select: {
        id: true,
        action: true,
        entity: true,
        entityId: true,
        details: true,
        createdAt: true,
      },
    }),
    prisma.user.count({ where: { role: "SUPER_ADMIN", status: "ACTIVE" } }),
  ]);

  const canSuspend =
    normaliseRole(user.role) !== "SUPER_ADMIN" ||
    user.status === "SUSPENDED" ||
    canSuspendSuperAdmin(activeSuperAdmins, user.role);

  const ticketColumns: Column<(typeof assignedTickets)[number]>[] = [
    {
      key: "subject",
      headerKey: "common.subject",
      cell: (row) => (
        <div className="space-y-1">
          <Link
            href={`/support/tickets/${row.id}`}
            className="font-medium text-[#a95610] underline-offset-4 hover:underline"
          >
            {row.subject}
          </Link>
          {row.ticketNumber && (
            <p dir="ltr" className="text-xs text-muted-foreground">
              {row.ticketNumber}
            </p>
          )}
        </div>
      ),
      searchValue: (row) => `${row.subject} ${row.ticketNumber ?? ""}`,
    },
    {
      key: "status",
      headerKey: "common.status",
      cell: (row) => (
        <Badge variant="secondary">{translateKey(t, `statuses.${row.status}`) ?? row.status}</Badge>
      ),
    },
    {
      key: "customer",
      headerKey: "common.customer",
      cell: (row) => (
        <div className="space-y-1">
          <p className="text-sm">{row.customer.user.name ?? "—"}</p>
          <p dir="ltr" className="text-xs text-muted-foreground">
            {row.customer.user.email}
          </p>
        </div>
      ),
      searchValue: (row) => `${row.customer.user.name ?? ""} ${row.customer.user.email}`,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
  ];

  const isSelf = user.id === session.user.id;
  const employeeBio = user.employeeProfile?.bio ?? user.bio;

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.userDetails" descriptionKey="superAdmin.staff">
        <Link
          href="/super-admin/staff"
          className="text-sm text-[#a95610] underline-offset-4 hover:underline"
        >
          {t.common.back}
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span dir="ltr">{user.email}</span>
        <Badge variant={user.status === "ACTIVE" ? "default" : "outline"}>
          {user.status === "ACTIVE" ? t.admin.active : t.admin.suspended}
        </Badge>
        <Badge variant="outline">{translateKey(t, `roles.${user.role}`) ?? user.role}</Badge>
        <Badge variant={user.twoFactorEnabled ? "default" : "outline"}>
          {t.auth.twoFactorTitle}: {user.twoFactorEnabled ? t.common.yes : t.common.no}
        </Badge>
        <Badge variant="outline">
          {t.superAdmin.sessionCount}: <span className="tabular-nums">{sessionCount}</span>
        </Badge>
      </div>

      <SectionCard titleKey="superAdmin.fullProfile" descriptionKey="superAdmin.userDetails">
        <DetailsGrid
          items={[
            { labelKey: "forms.name", value: user.name ?? "—" },
            { labelKey: "forms.email", value: <span dir="ltr">{user.email}</span> },
            {
              labelKey: "forms.role",
              value: translateKey(t, `roles.${user.role}`) ?? user.role,
            },
            { labelKey: "admin.jobTitle", value: user.employeeProfile?.title ?? "—" },
            { labelKey: "admin.department", value: user.employeeProfile?.department ?? "—" },
            { labelKey: "forms.phone", value: user.employeeProfile?.phone ?? "—" },
            { labelKey: "admin.bio", value: employeeBio ?? "—" },
            {
              labelKey: "auth.emailVerified",
              value: user.emailVerified ? t.superAdmin.verified : t.superAdmin.unverified,
            },
            { labelKey: "common.createdAt", value: formatDate(user.createdAt, locale) },
            { labelKey: "common.updatedAt", value: formatDate(user.updatedAt, locale) },
          ]}
        />
      </SectionCard>

      {isSelf ? (
        <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground dark:border-white/10">
          {t.superAdmin.cannotModifySelf}
        </div>
      ) : (
        <>
          <SectionCard titleKey="superAdmin.editUser" descriptionKey="superAdmin.userDetails">
            <StaffProfileForm
              userId={user.id}
              title={user.employeeProfile?.title ?? null}
              department={user.employeeProfile?.department ?? null}
              phone={user.employeeProfile?.phone ?? null}
              bio={employeeBio}
            />
          </SectionCard>
          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard titleKey="admin.statusControl">
              <StaffStatusForm
                userId={user.id}
                status={user.status === "ACTIVE" ? "ACTIVE" : "SUSPENDED"}
                canSuspend={canSuspend}
              />
            </SectionCard>
            <SectionCard titleKey="superAdmin.securityCenter">
              <StaffSessionsForm userId={user.id} sessionCount={sessionCount} />
            </SectionCard>
          </div>
        </>
      )}

      <SectionCard titleKey="superAdmin.associatedTickets" descriptionKey="superAdmin.manageAssignments">
        <DataTable
          rows={assignedTickets}
          columns={ticketColumns}
          emptyKey="superAdmin.noTickets"
          pageSize={ACTIVITY_LIMIT}
        />
      </SectionCard>

      <SectionCard titleKey="superAdmin.userActivity" descriptionKey="superAdmin.auditedActionsOnly">
        {activity.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.superAdmin.noActivity}</p>
        ) : (
          <ul className="divide-y divide-border dark:divide-white/10">
            {activity.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                <div className="space-y-0.5">
                  <code dir="ltr" className="text-foreground">
                    {event.action}
                  </code>
                  <p className="text-muted-foreground">
                    {[event.entity, event.entityId].filter(Boolean).join(" · ") || "—"}
                    {event.details ? ` · ${event.details}` : ""}
                  </p>
                </div>
                <time dir="ltr" dateTime={event.createdAt.toISOString()} className="text-muted-foreground">
                  {formatDateTime(event.createdAt, locale)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  );
}
