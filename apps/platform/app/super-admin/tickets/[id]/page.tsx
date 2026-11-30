import Link from "next/link";
import { notFound } from "next/navigation";
import { ManageSuperAdminTicketForm } from "@/components/super-admin/manage-super-admin-ticket-form";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/workspace/data-table";
import { DetailsGrid } from "@/components/workspace/details-grid";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatusBadge } from "@/components/workspace/status-badge";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { staffRoles } from "@/lib/permissions";
import { safeExternalUrl } from "@/lib/safe-url";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

function activityTitle(action: string, t: Awaited<ReturnType<typeof getServerDictionary>>) {
  if (action === "REPLY") return t.support.reply;
  if (action === "UPDATED") return t.common.updatedAt;
  if (action === "CREATED") return t.common.create;
  if (action === "ATTACHMENT_REFERENCE_ADDED") return t.actions.addReference;
  return action;
}

export default async function SuperAdminTicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireControlCenterPermission("tickets.view");
  const { id } = await params;
  const [ticket, assignees, t, locale] = await Promise.all([
    prisma.supportTicket.findUnique({
      where: { id },
      include: {
        customer: { include: { user: true } },
        assignedTo: { select: { id: true, name: true, email: true } },
        service: { select: { id: true, name: true, slug: true } },
        messages: {
          include: { author: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: "asc" },
        },
        attachments: { orderBy: { createdAt: "desc" } },
        activityLogs: { orderBy: { createdAt: "desc" } },
      },
    }),
    prisma.user.findMany({
      where: { role: { in: [...staffRoles] } },
      select: { id: true, name: true, email: true },
      orderBy: { email: "asc" },
    }),
    getServerDictionary(),
    getServerLocale(),
  ]);

  if (!ticket) notFound();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <PageHeader titleKey="superAdmin.tickets" />
          <p className="text-sm font-medium text-foreground">{ticket.subject}</p>
          {ticket.ticketNumber ? (
            <p className="text-xs text-muted-foreground">{ticket.ticketNumber}</p>
          ) : null}
        </div>
        <Button nativeButton={false} variant="outline" render={<Link href="/super-admin/tickets" />}>
          {t.common.back}
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <SectionCard titleKey="sections.details" descriptionKey="superAdmin.tickets">
            <DetailsGrid
              items={[
                { labelKey: "common.number", value: ticket.ticketNumber ?? "—" },
                { labelKey: "common.subject", value: ticket.subject },
                { labelKey: "common.status", value: <StatusBadge value={ticket.status} /> },
                { labelKey: "common.priority", value: <StatusBadge value={ticket.priority} kind="priority" /> },
                { labelKey: "common.category", value: ticket.category ?? "—" },
                { labelKey: "common.createdAt", value: formatDateTime(ticket.createdAt, locale) },
                {
                  labelKey: "common.resolution",
                  value: formatDateTime(ticket.resolvedAt ?? ticket.closedAt, locale),
                },
              ]}
            />
            <div className="mt-4 rounded-xl border border-border p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                {t.common.description}
              </p>
              <p className="whitespace-pre-wrap break-words text-sm">{ticket.description}</p>
            </div>
          </SectionCard>

          <SectionCard titleKey="sections.messages" descriptionKey="superAdmin.tickets">
            {ticket.messages.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t.common.noData}</p>
            ) : (
              <ol className="space-y-3">
                {ticket.messages.map((message) => (
                  <li key={message.id} className="rounded-xl border border-border p-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-foreground">
                        {message.author.name ?? message.author.email}
                        {message.isInternal ? ` — ${t.support.internalNote}` : ""}
                      </span>
                      <time dateTime={message.createdAt.toISOString()} className="text-muted-foreground">
                        {formatDateTime(message.createdAt, locale)}
                      </time>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm">{message.body}</p>
                  </li>
                ))}
              </ol>
            )}
          </SectionCard>

          <SectionCard titleKey="superAdmin.attachments" descriptionKey="superAdmin.tickets">
            <DataTable
              emptyKey="common.noData"
              rows={ticket.attachments}
              ariaLabel={t.superAdmin.attachments}
              columns={[
                {
                  key: "fileName",
                  headerKey: "forms.fileName",
                  cell: (row) => {
                    const href = safeExternalUrl(row.fileUrl);
                    return href ? (
                      <a
                        href={href}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="font-medium text-primary hover:underline focus-visible:underline"
                      >
                        {row.fileName}
                      </a>
                    ) : (
                      <span className="font-medium">{row.fileName}</span>
                    );
                  },
                },
                { key: "mimeType", headerKey: "forms.mimeType", cell: (row) => row.mimeType ?? "—" },
                {
                  key: "createdAt",
                  headerKey: "common.createdAt",
                  cell: (row) => formatDateTime(row.createdAt, locale),
                },
              ]}
            />
          </SectionCard>

          <SectionCard titleKey="superAdmin.ticketHistory" descriptionKey="superAdmin.tickets">
            <DataTable
              emptyKey="common.noData"
              rows={ticket.activityLogs}
              ariaLabel={t.superAdmin.ticketHistory}
              columns={[
                {
                  key: "action",
                  headerKey: "common.actions",
                  cell: (row) => activityTitle(row.action, t),
                },
                {
                  key: "details",
                  headerKey: "common.description",
                  cell: (row) => row.details ?? "—",
                },
                {
                  key: "createdAt",
                  headerKey: "common.createdAt",
                  cell: (row) => formatDateTime(row.createdAt, locale),
                },
              ]}
            />
          </SectionCard>
        </div>

        <aside className="space-y-6" aria-label={t.sections.details}>
          <SectionCard titleKey="superAdmin.customerInfo" descriptionKey="superAdmin.tickets">
            <DetailsGrid
              items={[
                { labelKey: "common.name", value: ticket.customer.user.name ?? "—" },
                { labelKey: "common.email", value: ticket.customer.user.email },
                { labelKey: "common.company", value: ticket.customer.company ?? "—" },
                { labelKey: "common.phone", value: ticket.customer.phone ?? "—" },
                { labelKey: "common.city", value: ticket.customer.city ?? "—" },
                { labelKey: "common.country", value: ticket.customer.country ?? "—" },
              ]}
            />
          </SectionCard>

          <SectionCard titleKey="sections.details" descriptionKey="superAdmin.tickets">
            <DetailsGrid
              items={[
                {
                  labelKey: "common.assignee",
                  value: ticket.assignedTo?.name ?? ticket.assignedTo?.email ?? "—",
                },
                { labelKey: "common.service", value: ticket.service?.name ?? "—" },
              ]}
            />
          </SectionCard>

          <SectionCard titleKey="superAdmin.saveChanges" descriptionKey="superAdmin.tickets">
            <ManageSuperAdminTicketForm
              ticketId={ticket.id}
              status={ticket.status}
              priority={ticket.priority}
              assignedToId={ticket.assignedToId}
              assignees={assignees}
            />
          </SectionCard>
        </aside>
      </div>
    </div>
  );
}
