import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { AvatarUpload } from "@/components/portal/avatar-upload";
import { PasswordForm } from "@/components/portal/password-form";
import { ProfileForm } from "@/components/portal/profile-form";
import { SessionControls } from "@/components/portal/session-controls";
import { DetailsGrid, type DetailItem } from "@/components/workspace/details-grid";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { formatDate } from "@/lib/format";
import { normaliseRole } from "@/lib/permissions";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireAuth } from "@/lib/session";
import { getWorkspaceShellData, workspaceForRole } from "@/lib/workspace";
import {
  CalendarDays,
  CheckCircle2,
  LockKeyhole,
  MailCheck,
  MonitorSmartphone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { redirect } from "next/navigation";

export default async function ProfilePage() {
  const session = await requireAuth();
  const role = normaliseRole((session.user as { role?: string }).role);
  const locale = await getServerLocale();
  const t = await getServerDictionary();

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      name: true,
      email: true,
      image: true,
      bio: true,
      role: true,
      emailVerified: true,
      twoFactorEnabled: true,
      createdAt: true,
      customerProfile: {
        select: {
          phone: true,
          company: true,
          address: true,
          city: true,
          country: true,
        },
      },
    },
  });
  if (!user) redirect("/auth/customer/login");

  const initials = (user.name ?? user.email).slice(0, 2).toUpperCase();
  const location = [user.customerProfile?.address, user.customerProfile?.city, user.customerProfile?.country]
    .filter(Boolean)
    .join(", ");
  const shellData = await getWorkspaceShellData(session.user);

  const details: DetailItem[] = [
    { labelKey: "forms.email", value: user.email },
    { labelKey: "forms.role", value: translateKey(t, `roles.${user.role}`) ?? user.role },
    { labelKey: "portal.memberSince", value: formatDate(user.createdAt, locale) },
    { labelKey: "portal.emailVerified", value: user.emailVerified ? t.common.yes : t.common.no },
    { labelKey: "auth.twoFactorTitle", value: user.twoFactorEnabled ? t.common.yes : t.common.no },
    { labelKey: "forms.phone", value: user.customerProfile?.phone ?? "—" },
    { labelKey: "forms.company", value: user.customerProfile?.company ?? "—" },
    { labelKey: "forms.location", value: location || "—" },
  ];

  return (
    <DashboardShell
      workspace={workspaceForRole(role)}
      titleKey="portal.profile"
      user={shellData.user}
      notifications={shellData.notifications}
    >
      <div className="grid gap-6 lg:grid-cols-12">
        <aside className="space-y-6 lg:col-span-4">
          <Card className="overflow-hidden border-border shadow-sm dark:border-white/10">
            <div className="h-24 bg-gradient-to-r from-[#F79432]/20 via-[#F79432]/10 to-transparent" />
            <CardContent className="-mt-12 space-y-5 p-6">
              <AvatarUpload
                image={user.image}
                initials={initials}
                hasImage={Boolean(user.image)}
                configured={true}
              />

              <div className="space-y-2 text-center">
                <h1 className="text-2xl font-bold tracking-tight text-foreground dark:text-white">
                  {user.name ?? t.portal.profile}
                </h1>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Badge variant="secondary">{translateKey(t, `roles.${user.role}`) ?? user.role}</Badge>
                  {user.emailVerified ? (
                    <Badge variant="outline" className="gap-1 text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="size-3" />
                      {t.common.yes}
                    </Badge>
                  ) : null}
                </div>
                <p className="break-all text-sm text-muted-foreground" dir="ltr">
                  {user.email}
                </p>
                {user.bio ? <p className="text-sm leading-6 text-muted-foreground">{user.bio}</p> : null}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg border border-border p-3 dark:border-white/10">
                  <MailCheck className="mb-2 size-4 text-[#F79432]" />
                  <p className="text-xs font-medium text-muted-foreground">{t.portal.emailVerified}</p>
                  <p className="mt-0.5 text-sm font-semibold">{user.emailVerified ? t.common.yes : t.common.no}</p>
                </div>
                <div className="rounded-lg border border-border p-3 dark:border-white/10">
                  <ShieldCheck className="mb-2 size-4 text-[#F79432]" />
                  <p className="text-xs font-medium text-muted-foreground">{t.auth.twoFactorTitle}</p>
                  <p className="mt-0.5 text-sm font-semibold">{user.twoFactorEnabled ? t.common.yes : t.common.no}</p>
                </div>
                <div className="col-span-2 rounded-lg border border-border p-3 dark:border-white/10">
                  <CalendarDays className="mb-2 size-4 text-[#F79432]" />
                  <p className="text-xs font-medium text-muted-foreground">{t.portal.memberSince}</p>
                  <p className="mt-0.5 text-sm font-semibold">{formatDate(user.createdAt, locale)}</p>
                </div>
              </div>

              <a
                href="#personal-information"
                className="flex h-10 items-center justify-center rounded-md bg-[#F79432] px-4 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#e8851f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F79432] focus-visible:ring-offset-2"
              >
                {t.portal.editProfile}
              </a>
            </CardContent>
          </Card>

          <SectionCard titleKey="portal.profileOverview" descriptionKey="portal.profileOverviewHelp">
            <DetailsGrid items={details} />
          </SectionCard>
        </aside>

        <div className="space-y-6 lg:col-span-8">
          <Card id="personal-information" className="border-border scroll-mt-6 shadow-sm dark:border-white/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <UserRound className="size-4 text-[#F79432]" />
                {t.portal.personalInformation}
              </CardTitle>
              <p className="text-sm text-muted-foreground">{t.portal.personalInformationHelp}</p>
            </CardHeader>
            <CardContent>
              <ProfileForm
                initial={{
                  name: user.name,
                  bio: user.bio,
                  phone: user.customerProfile?.phone,
                  company: user.customerProfile?.company,
                  address: user.customerProfile?.address,
                }}
              />
            </CardContent>
          </Card>

          <Card id="security-settings" className="border-border scroll-mt-6 shadow-sm dark:border-white/10">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="size-4 text-[#F79432]" />
                {t.portal.securitySettings}
              </CardTitle>
              <p className="text-sm text-muted-foreground">{t.portal.securitySettingsHelp}</p>
            </CardHeader>
            <CardContent className="space-y-8">
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-[#F79432]/10">
                    <LockKeyhole className="size-4 text-[#F79432]" />
                  </span>
                  <h2 className="text-sm font-semibold text-foreground dark:text-white">
                    {t.portal.changePassword}
                  </h2>
                </div>
                <PasswordForm />
              </section>

              <Separator />

              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-[#F79432]/10">
                    <ShieldCheck className="size-4 text-[#F79432]" />
                  </span>
                  <h2 className="text-sm font-semibold text-foreground dark:text-white">
                    {t.auth.twoFactorTitle}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3 dark:border-white/10">
                  <Badge variant={user.twoFactorEnabled ? "default" : "outline"}>
                    {user.twoFactorEnabled ? t.common.yes : t.common.no}
                  </Badge>
                  <p className="text-sm text-muted-foreground">
                    {t.portal.twoFactorHelp ?? t.auth.twoFactorTitle}
                  </p>
                </div>
              </section>

              <Separator />

              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <span className="flex size-8 items-center justify-center rounded-lg bg-[#F79432]/10">
                    <MonitorSmartphone className="size-4 text-[#F79432]" />
                  </span>
                  <h2 className="text-sm font-semibold text-foreground dark:text-white">
                    {t.portal.activeSessions}
                  </h2>
                </div>
                <SessionControls />
              </section>
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardShell>
  );
}
