import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { DetailsGrid } from "@/components/workspace/details-grid";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatusBadge } from "@/components/workspace/status-badge";
import { prisma } from "@/lib/db";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireRole } from "@/lib/session";

export default async function SupportCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole(["SUPER_ADMIN", "ADMIN", "SUPPORT_AGENT"], "staff");
  const { id } = await params;
  const t = await getServerDictionary();
  const locale = await getServerLocale();

  const customer = await prisma.customerProfile.findUnique({
    where: { id },
    include: {
      user: true,
      tickets: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { assignedTo: true },
      },
      serviceRequests: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { service: true },
      },
      assets: { orderBy: { createdAt: "desc" }, take: 10 },
      invoices: { orderBy: { createdAt: "desc" }, take: 10 },
      subscriptions: {
        orderBy: { createdAt: "desc" },
        take: 10,
        include: { plan: true },
      },
    },
  });

  if (!customer) notFound();

  const ticketColumns: Column<(typeof customer.tickets)[number]>[] = [
    {
      key: "subject",
      headerKey: "common.subject",
      cell: (row) => (
        <Link href={`/support/tickets/${row.id}`} className="font-medium hover:underline focus-visible:underline">
          {row.subject}
        </Link>
      ),
    },
    { key: "status", headerKey: "common.status", cell: (row) => <StatusBadge value={row.status} /> },
    {
      key: "priority",
      headerKey: "common.priority",
      cell: (row) => <StatusBadge value={row.priority} kind="priority" />,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDateTime(row.createdAt, locale),
    },
  ];

  const serviceRequestColumns: Column<(typeof customer.serviceRequests)[number]>[] = [
    {
      key: "service",
      headerKey: "forms.service",
      cell: (row) => row.service.name,
    },
    { key: "status", headerKey: "common.status", cell: (row) => <StatusBadge value={row.status} /> },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDateTime(row.createdAt, locale),
    },
  ];

  const assetColumns: Column<(typeof customer.assets)[number]>[] = [
    { key: "assetTag", headerKey: "common.number", cell: (row) => row.assetTag },
    { key: "name", headerKey: "forms.name", cell: (row) => row.name },
    { key: "type", headerKey: "common.category", cell: (row) => row.type },
    { key: "status", headerKey: "common.status", cell: (row) => <StatusBadge value={row.status} /> },
  ];

  const invoiceColumns: Column<(typeof customer.invoices)[number]>[] = [
    { key: "number", headerKey: "common.number", cell: (row) => row.number },
    {
      key: "amount",
      headerKey: "common.amount",
      cell: (row) => formatMoney(row.amount, locale, row.currency),
    },
    { key: "status", headerKey: "common.status", cell: (row) => <StatusBadge value={row.status} /> },
    { key: "dueDate", headerKey: "common.dueDate", cell: (row) => formatDate(row.dueDate, locale) },
  ];

  const subscriptionColumns: Column<(typeof customer.subscriptions)[number]>[] = [
    { key: "plan", headerKey: "forms.name", cell: (row) => row.plan.name },
    {
      key: "status",
      headerKey: "common.status",
      cell: (row) => <StatusBadge value={row.status} />,
    },
    {
      key: "endDate",
      headerKey: "forms.endDate",
      cell: (row) => formatDate(row.endDate, locale),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="support.customers" descriptionKey="superAdmin.customerInfo">
        <Button nativeButton={false} render={<Link href="/support/customers" />} variant="outline">
          {t.common.back}
        </Button>
      </PageHeader>

      <SectionCard titleKey="common.customer">
        <DetailsGrid
          items={[
            { labelKey: "forms.name", value: customer.user.name ?? "—" },
            { labelKey: "forms.email", value: customer.user.email },
            { labelKey: "forms.phone", value: customer.phone ?? "—" },
            { labelKey: "forms.company", value: customer.company ?? "—" },
            {
              labelKey: "forms.location",
              value: [customer.address, customer.city, customer.country].filter(Boolean).join(", ") || "—",
            },
            { labelKey: "common.createdAt", value: formatDateTime(customer.createdAt, locale) },
          ]}
        />
      </SectionCard>

      <SectionCard titleKey="support.tickets">
        <DataTable
          rows={customer.tickets}
          columns={ticketColumns}
          emptyKey="empty.tickets"
          ariaLabel={t.support.tickets}
        />
      </SectionCard>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard titleKey="navItems.serviceRequests">
          <DataTable
            rows={customer.serviceRequests}
            columns={serviceRequestColumns}
            emptyKey="common.noData"
            ariaLabel={t.navItems.serviceRequests}
          />
        </SectionCard>
        <SectionCard titleKey="support.relatedAssets">
          <DataTable
            rows={customer.assets}
            columns={assetColumns}
            emptyKey="empty.assets"
            ariaLabel={t.support.relatedAssets}
          />
        </SectionCard>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard titleKey="navItems.invoices">
          <DataTable
            rows={customer.invoices}
            columns={invoiceColumns}
            emptyKey="empty.invoices"
            ariaLabel={t.navItems.invoices}
          />
        </SectionCard>
        <SectionCard titleKey="navItems.subscriptions">
          <DataTable
            rows={customer.subscriptions}
            columns={subscriptionColumns}
            emptyKey="common.noData"
            ariaLabel={t.navItems.subscriptions}
          />
        </SectionCard>
      </div>
    </div>
  );
}
