import Link from "next/link";
import { markMessageRead } from "@/actions/admin-content";
import { AdminActionForm } from "@/components/admin/admin-form";
import { AdminResourcePage } from "@/components/admin/admin-resource-page";
import { Button } from "@/components/ui/button";
import { adminListScope, getAdminMessages } from "@/lib/dal/admin-pages";
import { formatDate } from "@/lib/format";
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

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [query, session] = await Promise.all([searchParams, requirePermission("content.manage", "admin")]);
  const scope = adminListScope(session.user);
  const q = firstParam(query.q)?.trim() ?? "";
  const [data, locale, t] = await Promise.all([
    getAdminMessages({ page: firstParam(query.page), filters: { q }, scope }),
    getServerLocale(),
    getServerDictionary(),
  ]);

  return (
    <>
      <AdminResourcePage
        titleKey="admin.contactMessages"
        stats={[{ labelKey: "admin.notifications", value: data.unread }]}
        rows={data.rows}
        columns={[
          { key: "name", headerKey: "forms.name", cell: (row) => row.name },
          { key: "email", headerKey: "forms.email", cell: (row) => row.email },
          { key: "subject", headerKey: "forms.subject", cell: (row) => row.subject ?? "—" },
          { key: "message", headerKey: "forms.message", cell: (row) => row.message },
          { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDate(row.createdAt, locale) },
          {
            key: "actions",
            headerKey: "common.actions",
            cell: (row) =>
              row.isRead ? (
                "—"
              ) : (
                <AdminActionForm action={markMessageRead} id={row.id} labelKey="actions.markRead" variant="default" />
              ),
          },
        ]}
      />
      <AdminPageNav
        page={data.page}
        pageCount={data.pageCount}
        href={(target) => hubHref("/admin/messages", target, { q: q || undefined })}
        paginationLabel={t.common.pagination}
        previousLabel={t.common.previous}
        nextLabel={t.common.next}
      />
    </>
  );
}
