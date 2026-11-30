import Link from "next/link";
import { notFound } from "next/navigation";
import {
  CustomerProfileForm,
  CustomerSessionsForm,
  CustomerStatusForm,
} from "@/components/super-admin/customer-forms";
import { Badge } from "@/components/ui/badge";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { DetailsGrid } from "@/components/workspace/details-grid";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDate, formatDateTime } from "@/lib/format";
import { normaliseRole } from "@/lib/permissions";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

const ACTIVITY_LIMIT = 20;

export default async function SuperAdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireControlCenterPermission("customers.view");
  const { id } = await params;

  // The customer record is the CustomerProfile; no tenant keys are introduced.
  const profile = await prisma.customerProfile.findUnique({
    where: { id },
    select: {
      id: true,
      userId: true,
      phone: true,
      company: true,
      address: true,
      city: true,
      country: true,
      locale: true,
      theme: true,
      createdAt: true,
      updatedAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          status: true,
          twoFactorEnabled: true,
          emailVerified: true,
          createdAt: true,
        },
      },
    },
  });
  if (!profile || normaliseRole(profile.user.role) !== "CUSTOMER") notFound();

  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);
  const [sessionCount, tickets, serviceRequests, activity] = await Promise.all([
    prisma.session.count({
      where: { userId: profile.userId, expiresAt: { gt: new Date() } },
    }),
    prisma.supportTicket.findMany({
      where: { customer: { userId: profile.userId } },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_LIMIT,
      select: {
        id: true,
        ticketNumber: true,
        subject: true,
        status: true,
        priority: true,
        createdAt: true,
        assignedTo: { select: { name: true, email: true } },
      },
    }),
    prisma.serviceRequest.findMany({
      where: { customerId: profile.id },
      orderBy: { createdAt: "desc" },
      take: ACTIVITY_LIMIT,
      select: {
        id: true,
        status: true,
        message: true,
        createdAt: true,
        service: { select: { name: true, slug: true } },
      },
    }),
    prisma.auditLog.findMany({
      where: {
        OR: [{ actorId: profile.userId }, { entityId: profile.userId }, { entityId: profile.id }],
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
  ]);

  const ticketColumns: Column<(typeof tickets)[number]>[] = [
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
      key: "assignee",
      headerKey: "common.assignee",
      cell: (row) =>
        row.assignedTo ? (
          <span className="text-sm">{row.assignedTo.name ?? row.assignedTo.email}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
      searchValue: (row) => `${row.assignedTo?.name ?? ""} ${row.assignedTo?.email ?? ""}`,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
  ];

  const isSelf = profile.userId === session.user.id;

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.userDetails" descriptionKey="superAdmin.customerInfo">
        <Link
          href="/super-admin/customers"
          className="text-sm text-[#a95610] underline-offset-4 hover:underline"
        >
          {t.common.back}
        </Link>
      </PageHeader>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span dir="ltr">{profile.user.email}</span>
        <Badge variant={profile.user.status === "ACTIVE" ? "default" : "outline"}>
          {profile.user.status === "ACTIVE" ? t.admin.active : t.admin.suspended}
        </Badge>
        <Badge variant="outline">
          {translateKey(t, `roles.${profile.user.role}`) ?? profile.user.role}
        </Badge>
        <Badge variant={profile.user.twoFactorEnabled ? "default" : "outline"}>
          {t.auth.twoFactorTitle}: {profile.user.twoFactorEnabled ? t.common.yes : t.common.no}
        </Badge>
        <Badge variant="outline">
          {t.superAdmin.sessionCount}: <span className="tabular-nums">{sessionCount}</span>
        </Badge>
      </div>

      <SectionCard titleKey="superAdmin.fullProfile" descriptionKey="superAdmin.customerInfo">
        <DetailsGrid
          items={[
            { labelKey: "forms.name", value: profile.user.name ?? "—" },
            { labelKey: "forms.email", value: <span dir="ltr">{profile.user.email}</span> },
            { labelKey: "forms.phone", value: profile.phone ?? "—" },
            { labelKey: "forms.company", value: profile.company ?? "—" },
            { labelKey: "admin.address", value: profile.address ?? "—" },
            { labelKey: "admin.city", value: profile.city ?? "—" },
            { labelKey: "admin.country", value: profile.country ?? "—" },
            { labelKey: "common.language", value: profile.locale },
            {
              labelKey: "common.theme",
              value:
                translateKey(t, `common.${profile.theme.toLowerCase()}`) ?? profile.theme,
            },
            {
              labelKey: "auth.emailVerified",
              value: profile.user.emailVerified ? t.superAdmin.verified : t.superAdmin.unverified,
            },
            { labelKey: "common.createdAt", value: formatDate(profile.user.createdAt, locale) },
            { labelKey: "common.updatedAt", value: formatDate(profile.updatedAt, locale) },
          ]}
        />
      </SectionCard>

      {isSelf ? (
        <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground dark:border-white/10">
          {t.superAdmin.cannotModifySelf}
        </div>
      ) : (
        <>
          <SectionCard titleKey="superAdmin.editUser" descriptionKey="superAdmin.customerInfo">
            <CustomerProfileForm
              userId={profile.userId}
              phone={profile.phone}
              company={profile.company}
              address={profile.address}
              city={profile.city}
              country={profile.country}
              locale={profile.locale}
              theme={profile.theme}
            />
          </SectionCard>
          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard titleKey="admin.statusControl">
              <CustomerStatusForm
                userId={profile.userId}
                status={profile.user.status === "ACTIVE" ? "ACTIVE" : "SUSPENDED"}
              />
            </SectionCard>
            <SectionCard titleKey="superAdmin.securityCenter">
              <CustomerSessionsForm userId={profile.userId} sessionCount={sessionCount} />
            </SectionCard>
          </div>
        </>
      )}

      <SectionCard titleKey="superAdmin.associatedTickets" descriptionKey="superAdmin.customerRecords">
        <DataTable
          rows={tickets}
          columns={ticketColumns}
          emptyKey="superAdmin.noTickets"
          pageSize={ACTIVITY_LIMIT}
        />
      </SectionCard>

      <SectionCard titleKey="superAdmin.serviceHistory" descriptionKey="superAdmin.customerRecords">
        {serviceRequests.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.superAdmin.noServices}</p>
        ) : (
          <ul className="divide-y divide-border dark:divide-white/10">
            {serviceRequests.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                <div className="space-y-0.5">
                  <p className="font-medium">{request.service.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {translateKey(t, `statuses.${request.status}`) ?? request.status}
                    {request.message ? ` · ${request.message}` : ""}
                  </p>
                </div>
                <time dir="ltr" dateTime={request.createdAt.toISOString()} className="text-xs text-muted-foreground">
                  {formatDate(request.createdAt, locale)}
                </time>
              </li>
            ))}
          </ul>
        )}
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
