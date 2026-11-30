import Link from "next/link";
import { Button } from "@/components/ui/button";
import { DetailsGrid } from "@/components/workspace/details-grid";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { translateKey } from "@/lib/dictionaries";
import { getServerDictionary } from "@/lib/server-i18n";
import { getSession } from "@/lib/session";
import { requireControlCenterAccess } from "@/lib/super-admin";
import { redirect } from "next/navigation";

export default async function SuperAdminProfilePage() {
  await requireControlCenterAccess();
  const session = await getSession();
  if (!session) redirect("/auth/admin/login");

  const t = await getServerDictionary();
  const account = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      twoFactorEnabled: true,
    },
  });
  if (!account) redirect("/auth/admin/login");

  const activeSessions = await prisma.session.count({
    where: { userId: account.id, expiresAt: { gt: new Date() } },
  });

  const roleLabel = translateKey(t, `roles.${account.role}`) ?? account.role;
  const statusLabel = account.status === "ACTIVE" ? t.admin.active : t.admin.suspended;

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.profile" descriptionKey="sections.overview" />

      <SectionCard titleKey="sections.details">
        <DetailsGrid
          items={[
            { labelKey: "forms.name", value: account.name ?? "—" },
            { labelKey: "forms.email", value: <span dir="ltr">{account.email}</span> },
            { labelKey: "forms.role", value: roleLabel },
            { labelKey: "forms.status", value: statusLabel },
            {
              labelKey: "auth.twoFactorTitle",
              value: account.twoFactorEnabled ? t.common.yes : t.common.no,
            },
            { labelKey: "superAdmin.sessionCount", value: activeSessions },
          ]}
        />
      </SectionCard>

      <SectionCard titleKey="sections.quickActions">
        <div className="flex flex-wrap gap-2">
          <Button nativeButton={false} render={<Link href="/super-admin/security" />} variant="outline">
            {t.superAdmin.securityCenter}
          </Button>
          <Button nativeButton={false} render={<Link href="/super-admin/settings" />} variant="outline">
            {t.common.settings}
          </Button>
        </div>
      </SectionCard>
    </div>
  );
}
