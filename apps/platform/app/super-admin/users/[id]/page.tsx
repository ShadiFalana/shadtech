import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ChangeUserRoleForm,
  EditUserAccountForm,
  PermissionOverridesForm,
  ResetUserPasswordForm,
  RevokeSessionButton,
  RevokeSessionsForm,
  SetUserStatusForm,
  VerificationForm,
} from "@/components/super-admin/user-control-forms";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDate, formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireSuperAdmin } from "@/lib/session";
import { requireControlCenterPermission } from "@/lib/super-admin";

export default async function SuperAdminUserControlPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireControlCenterPermission("users.manage");
  const session = await requireSuperAdmin("admin");
  const { id } = await params;

  // Explicit select: credential hashes, session tokens and 2FA secrets are
  // never read or rendered in this surface.
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      email: true,
      bio: true,
      image: true,
      emailVerified: true,
      twoFactorEnabled: true,
      role: true,
      status: true,
      grantedPermissions: true,
      revokedPermissions: true,
      createdAt: true,
      customerProfile: {
        select: {
          id: true,
          phone: true,
          company: true,
          address: true,
          city: true,
          country: true,
          locale: true,
          theme: true,
        },
      },
      employeeProfile: {
        select: { title: true, department: true, phone: true, bio: true },
      },
    },
  });
  if (!user) notFound();

  const t = await getServerDictionary();
  const locale = await getServerLocale();

  const [loginEvents, activityEvents, sessions, tickets, serviceHistory] =
    await Promise.all([
      prisma.auditLog.findMany({
        where: {
          actorId: id,
          OR: [
            { action: { startsWith: "/sign-in" } },
            { action: { startsWith: "/sign-up" } },
            { action: { startsWith: "/sign-out" } },
            { action: { startsWith: "error:" } },
            { action: { contains: "revoke" } },
          ],
        },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, action: true, ipAddress: true, createdAt: true },
      }),
      prisma.auditLog.findMany({
        where: { actorId: id },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          action: true,
          entity: true,
          entityId: true,
          details: true,
          createdAt: true,
        },
      }),
      prisma.session.findMany({
        where: { userId: id },
        orderBy: { createdAt: "desc" },
        take: 30,
        select: {
          id: true,
          ipAddress: true,
          userAgent: true,
          createdAt: true,
          expiresAt: true,
        },
      }),
      prisma.supportTicket.findMany({
        where: {
          OR: [{ assignedToId: id }, { customer: { userId: id } }],
        },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          ticketNumber: true,
          subject: true,
          status: true,
          priority: true,
          createdAt: true,
          customer: { select: { user: { select: { email: true } } } },
        },
      }),
      prisma.serviceRequest.findMany({
        where: { customer: { userId: id } },
        orderBy: { createdAt: "desc" },
        take: 20,
        select: {
          id: true,
          status: true,
          message: true,
          createdAt: true,
          service: { select: { name: true } },
        },
      }),
    ]);

  const isStaff = ["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT", "CONTENT_MANAGER"].includes(
    user.role,
  );
  const isSelf = user.id === session.user.id;
  const roleLabel = translateKey(t, `roles.${user.role}`) ?? user.role;

  return (
    <div className="space-y-6">
      <PageHeader titleKey="admin.accountControls" />

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <Link
          href="/super-admin/users"
          className="text-[#a95610] underline-offset-4 hover:underline"
        >
          {t.common.back}
        </Link>
        <span className="text-muted-foreground">/</span>
        <span dir="ltr">{user.email}</span>
        <Badge variant={user.status === "ACTIVE" ? "default" : "destructive"}>
          {user.status === "ACTIVE" ? t.admin.active : t.admin.suspended}
        </Badge>
        <Badge variant="outline">{roleLabel}</Badge>
        <Badge variant={user.emailVerified ? "default" : "secondary"}>
          {user.emailVerified ? t.superAdmin.verified : t.superAdmin.unverified}
        </Badge>
        {user.twoFactorEnabled && (
          <Badge variant="secondary">{t.auth.twoFactorTitle}</Badge>
        )}
      </div>

      <SectionCard
        titleKey="superAdmin.fullProfile"
        descriptionKey="superAdmin.userDetails"
      >
        <dl className="grid gap-3 text-sm md:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.auth.fullName}
            </dt>
            <dd>{user.name ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.forms.email}
            </dt>
            <dd dir="ltr" className="break-all">
              {user.email}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.forms.phone}
            </dt>
            <dd dir="ltr">{user.customerProfile?.phone ?? user.employeeProfile?.phone ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.admin.company}
            </dt>
            <dd>{user.customerProfile?.company ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.admin.address}
            </dt>
            <dd>{user.customerProfile?.address ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.admin.city}
            </dt>
            <dd>{user.customerProfile?.city ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.admin.country}
            </dt>
            <dd>{user.customerProfile?.country ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.admin.jobTitle}
            </dt>
            <dd>{user.employeeProfile?.title ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.admin.department}
            </dt>
            <dd>{user.employeeProfile?.department ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wider text-muted-foreground">
              {t.common.createdAt}
            </dt>
            <dd>{formatDate(user.createdAt, locale)}</dd>
          </div>
          {user.bio && (
            <div className="md:col-span-2">
              <dt className="text-xs uppercase tracking-wider text-muted-foreground">
                {t.admin.bio}
              </dt>
              <dd className="whitespace-pre-wrap">{user.bio}</dd>
            </div>
          )}
        </dl>
      </SectionCard>

      {isSelf ? (
        <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground dark:border-white/10">
          {t.admin.cannotModifySelf}
        </div>
      ) : (
        <>
          <SectionCard titleKey="admin.accountInfo">
            <EditUserAccountForm
              userId={user.id}
              name={user.name ?? ""}
              email={user.email}
              bio={user.bio}
              image={user.image}
              phone={user.customerProfile?.phone ?? user.employeeProfile?.phone ?? null}
              company={user.customerProfile?.company ?? null}
              address={user.customerProfile?.address ?? null}
              city={user.customerProfile?.city ?? null}
              country={user.customerProfile?.country ?? null}
              title={user.employeeProfile?.title ?? null}
              department={user.employeeProfile?.department ?? null}
              isStaff={isStaff}
            />
          </SectionCard>

          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard titleKey="admin.securityControls">
              <ResetUserPasswordForm userId={user.id} />
            </SectionCard>
            <SectionCard titleKey="admin.statusControl">
              <SetUserStatusForm
                userId={user.id}
                status={user.status === "ACTIVE" ? "ACTIVE" : "SUSPENDED"}
              />
            </SectionCard>
            <SectionCard titleKey="superAdmin.roleCatalog">
              <ChangeUserRoleForm userId={user.id} role={user.role} />
            </SectionCard>
            <SectionCard titleKey="superAdmin.verified">
              <VerificationForm
                userId={user.id}
                verified={user.emailVerified}
              />
            </SectionCard>
          </div>

          <SectionCard
            titleKey="admin.rolePermissions"
            descriptionKey="admin.permissionOverrideHint"
          >
            <PermissionOverridesForm
              userId={user.id}
              granted={user.grantedPermissions}
              revoked={user.revokedPermissions}
            />
          </SectionCard>

          <SectionCard
            titleKey="superAdmin.securityCenter"
            descriptionKey="superAdmin.sessionCount"
          >
            <div className="space-y-4">
              <RevokeSessionsForm
                userId={user.id}
                sessionCount={sessions.length}
              />
              {sessions.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t.superAdmin.noEvents}
                </p>
              ) : (
                <ul className="divide-y divide-border dark:divide-white/10">
                  {sessions.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <code dir="ltr" className="text-foreground">
                          {item.id.slice(0, 12)}
                        </code>
                        <p dir="ltr" className="text-muted-foreground">
                          {item.ipAddress ?? "—"} · {item.userAgent ?? "—"}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <time
                          dir="ltr"
                          dateTime={item.expiresAt.toISOString()}
                          className="text-muted-foreground"
                        >
                          {formatDateTime(item.expiresAt, locale)}
                        </time>
                        <RevokeSessionButton
                          userId={user.id}
                          sessionId={item.id}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </SectionCard>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard titleKey="superAdmin.associatedTickets">
          {tickets.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.superAdmin.noTickets}
            </p>
          ) : (
            <ul className="divide-y divide-border dark:divide-white/10">
              {tickets.map((ticket) => (
                <li
                  key={ticket.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <Link
                      href={`/super-admin/tickets/${ticket.id}`}
                      className="font-medium text-[#a95610] underline-offset-4 hover:underline"
                    >
                      {ticket.ticketNumber ?? ticket.id.slice(0, 8)} · {ticket.subject}
                    </Link>
                    <p dir="ltr" className="text-muted-foreground">
                      {ticket.customer.user.email}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">
                      {translateKey(t, `statuses.${ticket.status}`) ?? ticket.status}
                    </Badge>
                    <Badge variant="secondary">
                      {translateKey(t, `priorities.${ticket.priority}`) ?? ticket.priority}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard titleKey="superAdmin.serviceHistory">
          {serviceHistory.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.superAdmin.noServices}
            </p>
          ) : (
            <ul className="divide-y divide-border dark:divide-white/10">
              {serviceHistory.map((request) => (
                <li
                  key={request.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-medium">{request.service.name}</p>
                    {request.message && (
                      <p className="text-muted-foreground">{request.message}</p>
                    )}
                  </div>
                  <time
                    dir="ltr"
                    dateTime={request.createdAt.toISOString()}
                    className="text-muted-foreground"
                  >
                    {formatDate(request.createdAt, locale)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>
      </div>

      <SectionCard titleKey="superAdmin.userActivity">
        {activityEvents.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t.superAdmin.noActivity}
          </p>
        ) : (
          <ul className="divide-y divide-border dark:divide-white/10">
            {activityEvents.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
              >
                <div className="space-y-0.5">
                  <code dir="ltr" className="text-foreground">
                    {event.action}
                  </code>
                  <p className="text-muted-foreground">
                    {[event.entity, event.entityId, event.details]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <time
                  dir="ltr"
                  dateTime={event.createdAt.toISOString()}
                  className="text-muted-foreground"
                >
                  {formatDateTime(event.createdAt, locale)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      <SectionCard titleKey="superAdmin.loginHistory">
        {loginEvents.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.common.noData}</p>
        ) : (
          <ul className="divide-y divide-border dark:divide-white/10">
            {loginEvents.map((event) => (
              <li
                key={event.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
              >
                <div className="space-y-0.5">
                  <code dir="ltr" className="text-foreground">
                    {event.action}
                  </code>
                  {event.ipAddress && (
                    <p dir="ltr" className="text-muted-foreground">
                      {event.ipAddress}
                    </p>
                  )}
                </div>
                <time
                  dir="ltr"
                  dateTime={event.createdAt.toISOString()}
                  className="text-muted-foreground"
                >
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
