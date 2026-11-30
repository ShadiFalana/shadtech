import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";

/** Server-rendered, read-only audit feed. Every entry comes from an AuditLog row. */
export async function ActivityTimeline({ limit = 8 }: { limit?: number }) {
  const safeLimit = Number.isFinite(limit) ? Math.min(50, Math.max(1, Math.trunc(limit))) : 8;
  const [logs, t, locale] = await Promise.all([
    prisma.auditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: safeLimit,
      select: {
        id: true,
        action: true,
        entity: true,
        createdAt: true,
        actor: { select: { name: true, email: true } },
      },
    }),
    getServerDictionary(),
    getServerLocale(),
  ]);

  if (logs.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground" role="status">
        {t.common.noData}
      </p>
    );
  }

  return (
    <ol className="space-y-4">
      {logs.map((log) => (
        <li
          key={log.id}
          className="flex flex-col gap-1 border-b border-border/60 pb-3 last:border-0 last:pb-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-foreground dark:text-white">
                {log.actor?.name ?? "—"}
              </span>
              {log.actor?.email && (
                <span className="text-xs text-muted-foreground" dir="ltr">
                  {log.actor.email}
                </span>
              )}
            </div>
            <time className="text-xs text-muted-foreground" dateTime={log.createdAt.toISOString()}>
              {formatDateTime(log.createdAt, locale)}
            </time>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-foreground">
              {log.action}
            </code>
            <span>{log.entity ?? "—"}</span>
          </div>
        </li>
      ))}
    </ol>
  );
}
