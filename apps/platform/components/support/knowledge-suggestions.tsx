import type { Prisma } from "@prisma/client";
import Link from "next/link";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";

/** Published knowledge articles matching words in a ticket subject/description. */
export async function KnowledgeSuggestions({ query }: { query: string }) {
  const terms = Array.from(
    new Set(
      query
        .split(/\s+/)
        .map((term) => term.replace(/[^A-Za-z0-9\u0600-\u06FF]+/g, "").trim())
        .filter((term) => term.length >= 3),
    ),
  ).slice(0, 8);

  if (terms.length === 0) return null;

  const where: Prisma.KnowledgeArticleWhereInput = {
    isPublished: true,
    OR: [
      ...terms.flatMap((term) => [
        { title: { contains: term, mode: "insensitive" as const } },
        { content: { contains: term, mode: "insensitive" as const } },
      ]),
      { tags: { hasSome: terms } },
    ],
  };

  const articles = await prisma.knowledgeArticle.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    take: 3,
  });

  if (articles.length === 0) return null;

  return (
    <SectionCard titleKey="support.suggestedArticles">
      <ul className="space-y-3">
        {articles.map((article) => (
          <li key={article.id} className="rounded-lg border border-border p-3 dark:border-white/10">
            <Link
              href={`/knowledge/${article.slug}`}
              className="font-medium hover:underline focus-visible:underline"
            >
              {article.title}
            </Link>
            {article.category && <p className="mt-1 text-xs text-muted-foreground">{article.category}</p>}
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}

export default KnowledgeSuggestions;
