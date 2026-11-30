import Link from "next/link";
import { DemoBadge } from "@/components/super-admin/badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";
import {
  firstParam,
  getFilesHub,
  hasDemoRows,
  type AttachmentHubRow,
  type AvatarHubRow,
} from "@/lib/super-admin/data";

function formatBytes(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function SuperAdminFilesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireControlCenterPermission("assets.manage");
  const query = await searchParams;
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);
  const data = await getFilesHub({
    attachmentPage: firstParam(query.attachmentPage),
    avatarPage: firstParam(query.avatarPage),
  });

  const attachmentColumns: Column<AttachmentHubRow>[] = [
    {
      key: "fileName",
      headerKey: "forms.fileName",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.fileName}</span>
            {(row.id.startsWith("demo_") || row.ticket.id.startsWith("demo_")) && <DemoBadge />}
          </div>
          <code className="block max-w-80 truncate text-xs text-muted-foreground">
            {row.fileUrl}
          </code>
        </div>
      ),
      searchValue: (row) => `${row.fileName} ${row.fileUrl} ${row.mimeType ?? ""}`,
    },
    {
      key: "source",
      headerKey: "sections.records",
      cell: () => <Badge variant="outline">{t.common.attachments}</Badge>,
      sortable: false,
      filterable: false,
    },
    {
      key: "owner",
      headerKey: "common.customer",
      cell: (row) => (
        <div className="space-y-1">
          <p className="text-sm">{row.ticket.customer.user.name ?? "—"}</p>
          <p className="text-xs text-muted-foreground">{row.ticket.customer.user.email}</p>
          {row.uploadedBy && (
            <p className="text-xs text-muted-foreground">
              {t.common.agent}: {row.uploadedBy}
            </p>
          )}
        </div>
      ),
      searchValue: (row) =>
        `${row.ticket.customer.user.name ?? ""} ${row.ticket.customer.user.email} ${row.uploadedBy ?? ""}`,
    },
    {
      key: "fileSize",
      headerKey: "forms.fileSize",
      cell: (row) => <span className="tabular-nums">{formatBytes(row.fileSize)}</span>,
      sortValue: (row) => row.fileSize ?? 0,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDateTime(row.createdAt, locale),
    },
  ];

  const avatarColumns: Column<AvatarHubRow>[] = [
    {
      key: "user",
      headerKey: "common.profile",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.name ?? "—"}</span>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
      searchValue: (row) => `${row.name ?? ""} ${row.email} ${row.image ?? ""}`,
    },
    {
      key: "source",
      headerKey: "sections.records",
      cell: () => <Badge variant="outline">{t.common.profile}</Badge>,
      sortable: false,
      filterable: false,
    },
    {
      key: "image",
      headerKey: "forms.fileUrl",
      cell: (row) => (
        <code className="block max-w-80 truncate text-xs text-muted-foreground">
          {row.image ?? "—"}
        </code>
      ),
    },
    {
      key: "updatedAt",
      headerKey: "common.updatedAt",
      cell: (row) => formatDateTime(row.updatedAt, locale),
    },
  ];

  const fileHref = (param: "attachmentPage" | "avatarPage", page: number) =>
    `/super-admin/files?${new URLSearchParams({ [param]: String(page) }).toString()}`;

  const pager = (
    info: { page: number; pageCount: number },
    param: "attachmentPage" | "avatarPage",
  ) => (
    <nav
      aria-label={t.common.pagination}
      className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm"
    >
      <span className="text-muted-foreground">
        {t.common.pagination}: {info.page} / {info.pageCount}
      </span>
      <div className="flex gap-2">
        {info.page > 1 ? (
          <Button
            nativeButton={false}
            render={<Link href={fileHref(param, info.page - 1)} />}
            variant="outline"
            size="sm"
          >
            {t.common.previous}
          </Button>
        ) : (
          <span className="rounded-lg border border-border px-2.5 py-1 text-sm opacity-50">
            {t.common.previous}
          </span>
        )}
        {info.page < info.pageCount ? (
          <Button
            nativeButton={false}
            render={<Link href={fileHref(param, info.page + 1)} />}
            variant="outline"
            size="sm"
          >
            {t.common.next}
          </Button>
        ) : (
          <span className="rounded-lg border border-border px-2.5 py-1 text-sm opacity-50">
            {t.common.next}
          </span>
        )}
      </div>
    </nav>
  );

  const hasDemo =
    hasDemoRows(data.attachments.rows) ||
    hasDemoRows(data.avatars.rows) ||
    data.attachments.rows.some((row) => row.ticket.id.startsWith("demo_"));

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.files" />

      {hasDemo && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "superAdmin.totalFiles", value: data.totalFiles },
          { labelKey: "common.attachments", value: data.attachments.total },
          { labelKey: "common.profile", value: data.avatars.total },
          { labelKey: "forms.fileSize", value: formatBytes(data.totalBytes) },
        ]}
      />

      {data.totalFiles === 0 && (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground" role="status">
          {t.superAdmin.noFiles}
        </p>
      )}

      <SectionCard titleKey="common.attachments" descriptionKey="superAdmin.files">
        <DataTable
          rows={data.attachments.rows}
          columns={attachmentColumns}
          emptyKey="superAdmin.noFiles"
          pageSize={50}
        />
        {pager(data.attachments, "attachmentPage")}
      </SectionCard>

      <SectionCard titleKey="common.profile" descriptionKey="superAdmin.files">
        <DataTable
          rows={data.avatars.rows}
          columns={avatarColumns}
          emptyKey="superAdmin.noFiles"
          pageSize={50}
        />
        {pager(data.avatars, "avatarPage")}
      </SectionCard>
    </div>
  );
}
