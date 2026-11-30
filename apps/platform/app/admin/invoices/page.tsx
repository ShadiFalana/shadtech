import { requirePermission } from "@/lib/session";
import { hasPermission, type PermissionSubject } from "@/lib/permissions";
import { prisma } from "@/lib/db";
import { cancelInvoice, reconcileInvoicePaid } from "@/actions/admin-invoices";
import { AdminActionForm } from "@/components/admin/admin-form";
import { AdminResourcePage } from "@/components/admin/admin-resource-page";
import { StatusBadge } from "@/components/workspace/status-badge";
import { formatDate, formatMoney } from "@/lib/format";
import { getServerLocale } from "@/lib/server-i18n";

const RECONCILABLE_STATUSES = new Set(["DRAFT", "PENDING", "OVERDUE"]);

export default async function AdminInvoicesPage() {
  const session = await requirePermission("customers.view", "admin");
  const canReconcile = hasPermission(session.user as PermissionSubject, "settings.manage");
  const [items, total, outstanding, locale] = await Promise.all([
    prisma.invoice.findMany({
      include: { customer: { include: { user: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.invoice.count(),
    prisma.invoice.count({ where: { status: { in: ["PENDING", "OVERDUE"] } } }),
    getServerLocale(),
  ]);

  return (
    <AdminResourcePage
      titleKey="admin.invoices"
      stats={[
        { labelKey: "sections.records", value: total },
        { labelKey: "admin.outstandingInvoices", value: outstanding },
      ]}
      emptyKey="empty.invoices"
      rows={items}
      columns={[
        { key: "number", headerKey: "common.number", cell: (row) => row.number },
        {
          key: "customer",
          headerKey: "common.customer",
          cell: (row) => row.customer.user.name ?? row.customer.user.email,
        },
        { key: "amount", headerKey: "common.amount", cell: (row) => formatMoney(row.amount, locale, row.currency) },
        { key: "status", headerKey: "common.status", cell: (row) => <StatusBadge value={row.status} /> },
        { key: "dueDate", headerKey: "common.dueDate", cell: (row) => formatDate(row.dueDate, locale) },
        { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDate(row.createdAt, locale) },
        {
          key: "actions",
          headerKey: "common.actions",
          cell: (row) =>
            canReconcile && RECONCILABLE_STATUSES.has(row.status) ? (
              <div className="flex flex-wrap gap-2">
                <AdminActionForm
                  action={reconcileInvoicePaid}
                  id={row.id}
                  labelKey="actions.reconcileInvoicePaid"
                />
                <AdminActionForm action={cancelInvoice} id={row.id} labelKey="statuses.CANCELLED" />
              </div>
            ) : null,
        },
      ]}
    />
  );
}
