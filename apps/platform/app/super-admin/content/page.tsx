import Link from "next/link";
import { ActiveBadge, DemoBadge } from "@/components/super-admin/badges";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DataTable, type Column } from "@/components/workspace/data-table";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { StatGrid } from "@/components/workspace/stat-grid";
import { formatDate, formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requireControlCenterPermission } from "@/lib/super-admin";
import {
  firstParam,
  getContentHub,
  hasDemoRows,
  hubHref,
  normalizePage,
  type AnnouncementHubRow,
  type ArticleHubRow,
  type BlogPostHubRow,
  type FaqHubRow,
  type TestimonialHubRow,
} from "@/lib/super-admin/data";

export default async function SuperAdminContentPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireControlCenterPermission("content.manage");
  const query = await searchParams;
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);
  const rawPage = firstParam(query.page);
  const data = await getContentHub({ page: rawPage });
  const currentPage = Math.min(normalizePage(rawPage), data.pageCount);

  const faqColumns: Column<FaqHubRow>[] = [
    {
      key: "question",
      headerKey: "common.subject",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.question}</span>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          <p className="text-xs text-muted-foreground">{row.category ?? "—"}</p>
        </div>
      ),
      searchValue: (row) => `${row.question} ${row.category ?? ""}`,
    },
    {
      key: "isActive",
      headerKey: "common.status",
      cell: (row) => <ActiveBadge active={row.isActive} />,
      sortValue: (row) => row.isActive,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
  ];

  const announcementColumns: Column<AnnouncementHubRow>[] = [
    {
      key: "title",
      headerKey: "common.subject",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{row.title}</span>
          {row.id.startsWith("demo_") && <DemoBadge />}
        </div>
      ),
    },
    {
      key: "isActive",
      headerKey: "common.status",
      cell: (row) => <ActiveBadge active={row.isActive} />,
      sortValue: (row) => row.isActive,
    },
    {
      key: "startsAt",
      headerKey: "superAdmin.from",
      cell: (row) => formatDate(row.startsAt, locale),
    },
    {
      key: "endsAt",
      headerKey: "superAdmin.to",
      cell: (row) => formatDate(row.endsAt, locale),
    },
  ];

  const articleColumns: Column<ArticleHubRow>[] = [
    {
      key: "title",
      headerKey: "forms.title",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.title}</span>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          <p className="text-xs text-muted-foreground">{row.category ?? "—"}</p>
        </div>
      ),
      searchValue: (row) => `${row.title} ${row.category ?? ""}`,
    },
    {
      key: "published",
      headerKey: "common.status",
      cell: (row) => (
        <Badge variant={row.isPublished ? "default" : "outline"}>
          {row.isPublished ? t.common.active : t.common.inactive}
        </Badge>
      ),
      sortValue: (row) => row.isPublished,
    },
    {
      key: "author",
      headerKey: "common.agent",
      cell: (row) => row.author?.name ?? row.author?.email ?? "—",
    },
    {
      key: "updatedAt",
      headerKey: "common.updatedAt",
      cell: (row) => formatDate(row.updatedAt, locale),
    },
  ];

  const postColumns: Column<BlogPostHubRow>[] = [
    {
      key: "title",
      headerKey: "forms.title",
      cell: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{row.title}</span>
          {row.id.startsWith("demo_") && <DemoBadge />}
        </div>
      ),
    },
    {
      key: "published",
      headerKey: "common.status",
      cell: (row) => (
        <Badge variant={row.isPublished ? "default" : "outline"}>
          {row.isPublished ? t.common.active : t.common.inactive}
        </Badge>
      ),
      sortValue: (row) => row.isPublished,
    },
    {
      key: "publishedAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDateTime(row.publishedAt ?? row.createdAt, locale),
    },
  ];

  const testimonialColumns: Column<TestimonialHubRow>[] = [
    {
      key: "name",
      headerKey: "forms.name",
      cell: (row) => (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{row.name}</span>
            {row.id.startsWith("demo_") && <DemoBadge />}
          </div>
          <p className="text-xs text-muted-foreground">{row.company ?? "—"}</p>
        </div>
      ),
      searchValue: (row) => `${row.name} ${row.company ?? ""}`,
    },
    {
      key: "rating",
      headerKey: "sections.summary",
      cell: (row) => <span className="tabular-nums">{row.rating}/5</span>,
      sortValue: (row) => row.rating,
    },
    {
      key: "isActive",
      headerKey: "common.status",
      cell: (row) => <ActiveBadge active={row.isActive} />,
      sortValue: (row) => row.isActive,
    },
    {
      key: "createdAt",
      headerKey: "common.createdAt",
      cell: (row) => formatDate(row.createdAt, locale),
    },
  ];

  const hasDemo =
    hasDemoRows(data.faqs.rows) ||
    hasDemoRows(data.announcements.rows) ||
    hasDemoRows(data.articles.rows) ||
    hasDemoRows(data.posts.rows) ||
    hasDemoRows(data.testimonials.rows);

  const pageHref = (page: number) => hubHref("/super-admin/content", page);

  return (
    <div className="space-y-6">
      <PageHeader titleKey="superAdmin.content" />

      {hasDemo && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "admin.faqs", value: data.faqs.total },
          { labelKey: "sections.activity", value: data.announcements.total },
          { labelKey: "admin.knowledgeBase", value: data.articles.total },
          { labelKey: "admin.blog", value: data.posts.total },
          { labelKey: "admin.testimonials", value: data.testimonials.total },
        ]}
      />

      <SectionCard titleKey="admin.faqs" descriptionKey="sections.records">
        <DataTable rows={data.faqs.rows} columns={faqColumns} emptyKey="common.noData" pageSize={10} />
      </SectionCard>

      <SectionCard titleKey="sections.activity" descriptionKey="sections.records">
        <DataTable
          rows={data.announcements.rows}
          columns={announcementColumns}
          emptyKey="common.noData"
          pageSize={10}
        />
      </SectionCard>

      <SectionCard titleKey="admin.knowledgeBase" descriptionKey="sections.records">
        <DataTable
          rows={data.articles.rows}
          columns={articleColumns}
          emptyKey="empty.articles"
          pageSize={10}
        />
      </SectionCard>

      <SectionCard titleKey="admin.blog" descriptionKey="sections.records">
        <DataTable rows={data.posts.rows} columns={postColumns} emptyKey="common.noData" pageSize={10} />
      </SectionCard>

      <SectionCard titleKey="admin.testimonials" descriptionKey="sections.records">
        <DataTable
          rows={data.testimonials.rows}
          columns={testimonialColumns}
          emptyKey="common.noData"
          pageSize={10}
        />
      </SectionCard>

      <nav
        aria-label={t.common.pagination}
        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm"
      >
        <span className="text-muted-foreground">
          {t.common.pagination}: {currentPage} / {data.pageCount}
        </span>
        <div className="flex gap-2">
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
            <span className="rounded-lg border border-border px-2.5 py-1 text-sm opacity-50">
              {t.common.previous}
            </span>
          )}
          {currentPage < data.pageCount ? (
            <Button
              nativeButton={false}
              render={<Link href={pageHref(currentPage + 1)} />}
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
    </div>
  );
}
