import type { TicketStatus } from "@prisma/client";
import Link from "next/link";
import { StatusBadge } from "@/components/workspace/status-badge";
import { translateKey } from "@/lib/dictionaries";
import { formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import type { TicketCardData } from "@/lib/ticket-card";

export type TriageColumn = {
  status: TicketStatus;
  tickets: TicketCardData[];
};

export async function TriageBoard({
  columns,
  ariaLabel,
}: {
  columns: TriageColumn[];
  ariaLabel?: string;
}) {
  const [t, locale] = await Promise.all([getServerDictionary(), getServerLocale()]);

  return (
    <div role="group" aria-label={ariaLabel} className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
      {columns.map((column) => {
        const label = translateKey(t, `statuses.${column.status}`) ?? column.status;

        return (
          <section
            key={column.status}
            aria-label={label}
            className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm dark:border-white/10 dark:bg-[#24272D]"
          >
            <header className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 dark:border-white/10">
              <h2 className="text-sm font-semibold text-foreground dark:text-white">{label}</h2>
              <span
                className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
                aria-label={`${t.sections.results}: ${column.tickets.length}`}
              >
                {column.tickets.length}
              </span>
            </header>

            {column.tickets.length === 0 ? (
              <p role="status" className="px-4 py-6 text-sm text-muted-foreground">
                {t.empty.tickets}
              </p>
            ) : (
              <ul className="divide-y divide-border dark:divide-white/10">
                {column.tickets.map((ticket) => (
                  <li key={ticket.id}>
                    <Link
                      href={`/support/tickets/${ticket.id}`}
                      className="block rounded-lg px-4 py-3 transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
                    >
                      <span className="block truncate text-sm font-medium text-foreground dark:text-white">
                        {ticket.subject}
                      </span>
                      {ticket.ticketNumber && (
                        <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                          {ticket.ticketNumber}
                        </span>
                      )}
                      <span className="mt-2 flex flex-wrap items-center gap-2">
                        <StatusBadge value={ticket.priority} kind="priority" />
                        <time dateTime={ticket.createdAt} className="text-xs text-muted-foreground">
                          {formatDateTime(ticket.createdAt, locale)}
                        </time>
                      </span>
                      {ticket.customer && (
                        <span className="mt-1 block truncate text-xs text-muted-foreground">
                          {ticket.customer.name ?? ticket.customer.email}
                        </span>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

export default TriageBoard;
