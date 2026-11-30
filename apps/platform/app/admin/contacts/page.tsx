import type { Prisma } from "@prisma/client";
import { DataTable } from "@/components/workspace/data-table";
import { FilterBar } from "@/components/workspace/filter-bar";
import { PageHeader } from "@/components/workspace/page-header";
import { prisma } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { requirePermission } from "@/lib/session";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { firstParam } from "@/lib/support-queue";

export default async function AdminContactsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("content.manage", "admin");
  const [query, locale, t] = await Promise.all([
    searchParams,
    getServerLocale(),
    getServerDictionary(),
  ]);
  const q = firstParam(query.q)?.trim() ?? "";
  const where: Prisma.ContactMessageWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { email: { contains: q, mode: "insensitive" } },
          { company: { contains: q, mode: "insensitive" } },
          { subject: { contains: q, mode: "insensitive" } },
          { message: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

  const [messages, unread] = await Promise.all([
    prisma.contactMessage.findMany({
      where,
      orderBy: [{ isRead: "asc" }, { createdAt: "desc" }],
      take: 200,
    }),
    prisma.contactMessage.count({ where: { isRead: false } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.contacts" />

      <FilterBar
        action="/admin/contacts"
        searchValue={q}
        labels={{ searchLabel: t.common.search, applyLabel: t.common.search, clearLabel: t.common.refresh }}
        clearHref="/admin/contacts"
      />

      <p className="text-sm text-muted-foreground">
        {t.sections.results}: {messages.length} · {t.shell.unreadCount.replace("{count}", String(unread))}
      </p>

      <DataTable
        rows={messages}
        columns={[
          { key: "name", headerKey: "forms.name", cell: (row) => row.name },
          { key: "email", headerKey: "forms.email", cell: (row) => row.email },
          { key: "company", headerKey: "forms.company", cell: (row) => row.company ?? "—" },
          { key: "subject", headerKey: "forms.subject", cell: (row) => row.subject ?? "—" },
          { key: "message", headerKey: "forms.message", cell: (row) => row.message },
          {
            key: "isRead",
            headerKey: "common.status",
            cell: (row) => (row.isRead ? t.common.yes : t.common.no),
          },
          { key: "createdAt", headerKey: "common.createdAt", cell: (row) => formatDate(row.createdAt, locale) },
        ]}
      />
    </div>
  );
}
