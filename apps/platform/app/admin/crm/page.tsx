import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/lib/session";
import { getServerDictionary } from "@/lib/server-i18n";

export default async function AdminCrmPage() {
  await requirePermission("customers.view", "admin");
  const [t, leads, clients, partners, opportunities, products] = await Promise.all([
    getServerDictionary(),
    prisma.lead.count(),
    prisma.client.count(),
    prisma.partner.count(),
    prisma.opportunity.count(),
    prisma.product.count(),
  ]);

  const links = [
    { href: "/admin/leads", label: t.admin.leads },
    { href: "/admin/clients", label: t.admin.clients },
    { href: "/admin/partners", label: t.admin.partners },
    { href: "/admin/opportunities", label: t.admin.opportunities },
    { href: "/admin/products", label: t.admin.products },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.crm" />

      <StatGrid
        items={[
          { labelKey: "admin.leads", value: leads },
          { labelKey: "admin.clients", value: clients },
          { labelKey: "admin.partners", value: partners },
          { labelKey: "admin.opportunities", value: opportunities },
          { labelKey: "admin.products", value: products },
        ]}
      />

      <SectionCard titleKey="sections.overview">
        <nav aria-label={t.navItems.crm} className="flex flex-wrap gap-2">
          {links.map((link) => (
            <Button
              key={link.href}
              nativeButton={false}
              render={<Link href={link.href} />}
              variant="outline"
              size="sm"
            >
              {link.label}
            </Button>
          ))}
        </nav>
      </SectionCard>
    </div>
  );
}
