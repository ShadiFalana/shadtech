import { type Prisma } from "@prisma/client";
import Link from "next/link";
import { AuditExportButton } from "@/components/super-admin/audit-export-button";
import { DemoBadge } from "@/components/super-admin/badges";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";

const PAGE_SIZE = 50;

type AuditRow = {
  id: string;
  action: string;
  entity: string | null;
  entityId: string | null;
  details: string | null;
  ipAddress: string | null;
  createdAt: Date;
  actor: { name: string | null; email: string } | null;
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function bounded(value: string | string[] | undefined, max = 200) {
  return (first(value) ?? "").trim().slice(0, max);
}

function toPage(value: string | undefined) {
  const parsed = Number(value ?? "1");
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

function parseDay(value: string, endOfDay: boolean): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(
    Date.UTC(year, month - 1, day, endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0),
  );
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

// Legacy rows can predate the strict audit writer; do not surface credential
// material in this view (the CSV export applies the same guard).
const sensitiveDetailPattern =
  /(password|passwd|secret|token|api[_-]?key|authorization|credential|cookie|otp|backup[_-]?code|two[_-]?factor)/i;

function safeDetails(value: string | null) {
  if (!value) return "—";
  if (sensitiveDetailPattern.test(value)) return "[redacted]";
  return value.slice(0, 2000);
}

export default async function SuperAdminAuditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireControlCenterPermission("audit.view");
  const t = await getServerDictionary();
  const locale = await getServerLocale();
  const query = await searchParams;

  const action = bounded(query.action);
  const entity = bounded(query.entity);
  const actorId = bounded(query.actorId);
  const entityId = bounded(query.entityId);
  const from = bounded(query.from, 10);
  const to = bounded(query.to, 10);
  const fromDate = from ? parseDay(from, false) : null;
  const toDate = to ? parseDay(to, true) : null;

  const where: Prisma.AuditLogWhereInput = {};
  if (action) where.action = { contains: action, mode: "insensitive" };
  if (entity) where.entity = { contains: entity, mode: "insensitive" };
  if (actorId) where.actorId = actorId;
  if (entityId) where.entityId = entityId;
  if (fromDate || toDate) {
    where.createdAt = {
      ...(fromDate ? { gte: fromDate } : {}),
      ...(toDate ? { lte: toDate } : {}),
    };
  }

  const total = await prisma.auditLog.count({ where });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(toPage(first(query.page)), totalPages);
  const logs = await prisma.auditLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: PAGE_SIZE,
    skip: (currentPage - 1) * PAGE_SIZE,
    include: { actor: { select: { name: true, email: true } } },
  });

  const hasDemoRecords = logs.some((row) => row.id.startsWith("demo_"));

  function pageHref(page: number) {
    const params = new URLSearchParams();
    if (action) params.set("action", action);
    if (entity) params.set("entity", entity);
    if (actorId) params.set("actorId", actorId);
    if (entityId) params.set("entityId", entityId);
    if (fromDate) params.set("from", fromDate.toISOString().slice(0, 10));
    if (toDate) params.set("to", toDate.toISOString().slice(0, 10));
    params.set("page", String(page));
    return `/super-admin/audit?${params.toString()}`;
  }

  const columns: Column<AuditRow>[] = [
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => <span className="whitespace-nowrap text-xs">{formatDateTime(row.createdAt, locale)}</span>,
    },
    {
      key: "actor",
      headerKey: "superAdmin.actor",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span>{row.actor?.name ?? row.actor?.email ?? "—"}</span>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          {row.actor && (
            <p className="text-xs text-muted-foreground" dir="ltr">
              {row.actor.email}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "action",
      headerKey: "common.actions",
      cell: (row) => <code className="text-xs">{row.action}</code>,
    },
    {
      key: "entity",
      headerKey: "superAdmin.entity",
      cell: (row) => <span className="text-xs">{row.entity ?? "—"}</span>,
    },
    {
      key: "entityId",
      headerKey: "superAdmin.targetResource",
      cell: (row) => (
        <code className="text-xs" dir="ltr">
          {row.entityId ?? "—"}
        </code>
      ),
    },
    {
      key: "details",
      headerKey: "common.description",
      cell: (row) => <p className="max-w-md text-xs text-muted-foreground">{safeDetails(row.details)}</p>,
    },
    {
      key: "record",
      headerKey: "superAdmin.detailedRecord",
      sortable: false,
      filterable: false,
      searchable: false,
      cell: (row) => (
        <details className="rounded-lg border border-border p-2 text-xs dark:border-white/10">
          <summary className="cursor-pointer font-medium">{t.superAdmin.viewDetails}</summary>
          <dl className="mt-2 space-y-1 text-muted-foreground">
            <div>
              <dt className="font-semibold text-foreground">ID:</dt> <dd className="inline" dir="ltr">{row.id}</dd>
            </div>
            <div>
              <dt className="font-semibold text-foreground">{t.superAdmin.actor}:</dt>{" "}
              <dd className="inline">{row.actor?.name ?? row.actor?.email ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-semibold text-foreground">{t.common.actions}:</dt>{" "}
              <dd className="inline" dir="ltr">{row.action}</dd>
            </div>
            <div>
              <dt className="font-semibold text-foreground">{t.superAdmin.entity}:</dt>{" "}
              <dd className="inline">{row.entity ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-semibold text-foreground">{t.superAdmin.targetResource}:</dt>{" "}
              <dd className="inline" dir="ltr">{row.entityId ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-semibold text-foreground">{t.superAdmin.ipAddress}:</dt>{" "}
              <dd className="inline" dir="ltr">{row.ipAddress ?? "—"}</dd>
            </div>
            <div>
              <dt className="font-semibold text-foreground">{t.common.createdAt}:</dt>{" "}
              <dd className="inline">{formatDateTime(row.createdAt, locale)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-foreground">{t.common.description}:</dt>{" "}
              <dd className="inline break-words">{safeDetails(row.details)}</dd>
            </div>
          </dl>
        </details>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.auditLogs" descriptionKey="sections.history" />
      {hasDemoRecords && <DemoNotice />}

      <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm text-muted-foreground dark:border-white/10">
        <span className="font-semibold">{t.sections.dataPolicy}:</span>{" "}
        {t.superAdmin.auditedActionsOnly} Audit log entries are append-only by policy; no deletion is offered here.
      </p>

      <form
        method="get"
        aria-label={t.superAdmin.advancedSearch}
        className="grid gap-4 rounded-xl border border-border bg-card p-4 dark:border-white/10 dark:bg-[#24272D] md:grid-cols-3 xl:grid-cols-6"
      >
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground" htmlFor="audit-action">
            {t.common.actions}
          </label>
          <Input id="audit-action" name="action" defaultValue={action} maxLength={200} dir="ltr" />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground" htmlFor="audit-entity">
            {t.superAdmin.entity}
          </label>
          <Input id="audit-entity" name="entity" defaultValue={entity} maxLength={200} dir="ltr" />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground" htmlFor="audit-target">
            {t.superAdmin.targetResource}
          </label>
          <Input id="audit-target" name="entityId" defaultValue={entityId} maxLength={200} dir="ltr" />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground" htmlFor="audit-actor">
            {t.superAdmin.actor}
          </label>
          <Input id="audit-actor" name="actorId" defaultValue={actorId} maxLength={200} dir="ltr" />
        </div>
        <fieldset className="space-y-1.5 md:col-span-2 xl:col-span-1">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t.superAdmin.dateRange}
          </legend>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="sr-only" htmlFor="audit-from">
                {t.superAdmin.from}
              </label>
              <Input id="audit-from" name="from" type="date" defaultValue={fromDate ? from : ""} />
            </div>
            <div>
              <label className="sr-only" htmlFor="audit-to">
                {t.superAdmin.to}
              </label>
              <Input id="audit-to" name="to" type="date" defaultValue={toDate ? to : ""} />
            </div>
          </div>
        </fieldset>
        <div className="flex items-end gap-2 md:col-span-2 xl:col-span-1">
          <Button type="submit">{t.common.search}</Button>
          <Button nativeButton={false} render={<Link href="/super-admin/audit" />} variant="outline">
            {t.common.refresh}
          </Button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {t.sections.results}: {total}
        </p>
        <AuditExportButton
          filters={{
            action,
            entity,
            actorId,
            entityId,
            from: fromDate?.toISOString().slice(0, 10) ?? "",
            to: toDate?.toISOString().slice(0, 10) ?? "",
          }}
        />
      </div>
      <DataTable
        rows={logs}
        columns={columns}
        pageSize={PAGE_SIZE}
        emptyKey="superAdmin.noEvents"
        ariaLabel={t.superAdmin.auditLogs}
      />

      {total > PAGE_SIZE && (
        <nav aria-label={t.common.pagination} className="flex flex-wrap items-center justify-between gap-3">
          {currentPage > 1 ? (
            <Button
              nativeButton={false}
              render={<Link href={pageHref(currentPage - 1)} />}
              variant="outline"
              size="sm"
            >
              {t.common.previous}
            </Button>
          ) : (
            <span />
          )}
          <span className="text-sm text-muted-foreground">
            {currentPage} / {totalPages}
          </span>
          {currentPage < totalPages ? (
            <Button
              nativeButton={false}
              render={<Link href={pageHref(currentPage + 1)} />}
              variant="outline"
              size="sm"
            >
              {t.common.next}
            </Button>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
