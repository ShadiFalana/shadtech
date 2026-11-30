import Link from "next/link";
import { AdminResourcePage } from "@/components/admin/admin-resource-page";
import { Button } from "@/components/ui/button";
import { adminListScope, getAdminNotifications } from "@/lib/dal/admin-pages";
import { formatDateTime } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { firstParam, hubHref } from "@/lib/super-admin/data";

function AdminPageNav({
  page,
  pageCount,
  href,
  paginationLabel,
  previousLabel,
  nextLabel,
}: {
  page: number;
  pageCount: number;
  href: (page: number) => string;
  paginationLabel: string;
  previousLabel: string;
  nextLabel: string;
}) {
  return (
    <nav
      aria-label={paginationLabel}
      className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm dark:border-white/10 dark:bg-[#24272D]"
    >
      <span className="text-muted-foreground">
        {paginationLabel}: {page} / {pageCount}
      </span>
      <div className="flex gap-2">
        {page > 1 ? (
          <Button nativeButton={false} render={<Link href={href(page - 1)} />} variant="outline" size="sm">
            {previousLabel}
          </Button>
        ) : (
          <span className="rounded-lg border border-border px-2.5 py-1 text-sm opacity-50">{previousLabel}</span>
        )}
        {page < pageCount ? (
          <Button nativeButton={false} render={<Link href={href(page + 1)} />} variant="outline" size="sm">
            {nextLabel}
          </Button>
        ) : (
          <span className="rounded-lg border border-border px-2.5 py-1 text-sm opacity-50">{nextLabel}</span>
        )}
      </div>
    </nav>
  );
}

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, session] = await Promise.all([searchParams, requirePermission("content.manage", "admin")]);
  const scope = adminListScope(session.user);
  const q = firstParam(query.q)?.trim() ?? "";
  const [data, locale, t] = await Promise.all([
    getAdminNotifications({ page: firstParam(query.page), filters: { q }, scope }),
    getServerLocale(),
    getServerDictionary(),
  ]);

  return (
    <>
      <AdminResourcePage
        titleKey="admin.notifications"
        stats={[
          { labelKey: "sections.records", value: data.total },
          { labelKey: "common.status", value: data.unread },
        ]}
        emptyKey="empty.notifications"
        rows={data.rows}
        columns={[
          { key: "title", headerKey: "forms.title", cell: (row) => row.title },
          { key: "body", headerKey: "forms.message", cell: (row) => row.body },
          { key: "type", headerKey: "forms.category", cell: (row) => row.type ?? "—" },
          { key: "user", headerKey: "common.customer", cell: (row) => row.user.name ?? row.user.email },
          { key: "isRead", headerKey: "common.status", cell: (row) => (row.isRead ? t.common.yes : t.common.no) },
          { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDateTime(row.createdAt, locale) },
        ]}
      />
      <AdminPageNav
        page={data.page}
        pageCount={data.pageCount}
        href={(target) => hubHref("/admin/notifications", target, { q: q || undefined })}
        paginationLabel={t.common.pagination}
        previousLabel={t.common.previous}
        nextLabel={t.common.next}
      />
    </>
  );
}
