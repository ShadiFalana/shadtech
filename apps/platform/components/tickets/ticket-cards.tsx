"use client";

import { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ClaimTicketButton } from "@/components/support/claim-ticket-button";
import { formatDateTime } from "@/lib/format";
import { isOpenTicketStatus } from "@/lib/support-queue";
import type { TicketCardData } from "@/lib/ticket-card";
import { cn } from "@/lib/utils";
import { ChevronLeft, ChevronRight, Ticket as TicketIcon, AlertTriangle } from "lucide-react";

type Props = {
  tickets: TicketCardData[];
  emptyKey?: string;
  ariaLabel?: string;
  pageSize?: number;
  showCustomer?: boolean;
  showAssignee?: boolean;
  showSla?: boolean;
  slaMinutes?: number | null;
  now?: number;
  showClaim?: boolean;
  detailBase: string;
  showService?: boolean;
};

function resolve(dict: unknown, key: string): string | undefined {
  return key.split(".").reduce<unknown>((acc, part) => {
    if (acc && typeof acc === "object" && part in (acc as Record<string, unknown>)) {
      return (acc as Record<string, unknown>)[part];
    }
    return undefined;
  }, dict) as string | undefined;
}

function badgeVariant(value: string | null | undefined): "destructive" | "default" | "outline" {
  const v = value ?? "";
  if (["OPEN", "CRITICAL", "HIGH", "OVERDUE", "FAILED"].includes(v)) return "destructive";
  if (["RESOLVED", "PAID", "SUCCESS", "ACTIVE"].includes(v)) return "default";
  return "outline";
}

function priorityAccent(priority: string | null | undefined): string {
  switch (priority) {
    case "CRITICAL":
      return "bg-destructive";
    case "HIGH":
      return "bg-brand-orange";
    case "MEDIUM":
      return "bg-amber-500";
    case "LOW":
      return "bg-slate-400";
    default:
      return "bg-border";
  }
}

export function TicketCards({
  tickets,
  emptyKey,
  ariaLabel,
  pageSize = 12,
  showCustomer = false,
  showAssignee = false,
  showSla = false,
  slaMinutes = null,
  now,
  showClaim = false,
  detailBase,
  showService = false,
}: Props) {
  const { t, dir } = useLanguage();
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(tickets.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const start = (currentPage - 1) * pageSize;
  const visible = tickets.slice(start, start + pageSize);

  const emptyText = emptyKey ? (resolve(t, emptyKey) ?? emptyKey) : (t.common?.noData ?? "—");
  const locale = dir === "rtl" ? "ar" : "en";

  if (tickets.length === 0) {
    return (
      <div
        role="status"
        aria-label={ariaLabel}
        className="rounded-xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground dark:border-white/10"
      >
        {emptyText}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div aria-label={ariaLabel} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visible.map((ticket) => {
          const href = `${detailBase}/${ticket.id}`;
          const statusLabel = (t.statuses as Record<string, string>)?.[ticket.status] ?? ticket.status;
          const priorityLabel = (t.priorities as Record<string, string>)?.[ticket.priority] ?? ticket.priority;
          const assigneeName = ticket.assignee?.name ?? ticket.assignee?.email ?? t.support?.unassigned ?? "—";
          const customerName = ticket.customer?.name ?? ticket.customer?.email ?? "—";
          const isUnassigned = showClaim && !ticket.assignedToId;

          let slaDue: Date | null = null;
          let overdue = false;
          if (showSla && slaMinutes) {
            slaDue = new Date(new Date(ticket.createdAt).getTime() + slaMinutes * 60_000);
            overdue = isOpenTicketStatus(ticket.status) && slaDue.getTime() < (now ?? new Date().getTime());
          }

          const title = showService && ticket.serviceName ? ticket.serviceName : ticket.subject;

          return (
            <article
              key={ticket.id}
              className={cn(
                "group relative flex min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-orange/40 hover:shadow-md dark:border-white/10 dark:bg-[#24272D]",
              )}
            >
              <Link href={href} aria-label={ticket.subject} className="absolute inset-0 z-0" />
              <span className={cn("absolute inset-y-0 start-0 w-1", priorityAccent(ticket.priority))} aria-hidden="true" />

              <div className="relative z-10 pointer-events-none flex flex-1 flex-col gap-3 p-4 ps-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {ticket.ticketNumber && (
                      <p className="mb-0.5 font-mono text-xs text-muted-foreground">{ticket.ticketNumber}</p>
                    )}
                    <h3 className="truncate text-base font-semibold leading-snug text-foreground dark:text-white">
                      {title}
                    </h3>
                    {showService && ticket.serviceName && ticket.subject && ticket.subject !== ticket.serviceName && (
                      <p className="mt-0.5 truncate text-xs text-muted-foreground">{ticket.subject}</p>
                    )}
                  </div>
                  <TicketIcon className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-brand-orange" aria-hidden="true" />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={badgeVariant(ticket.status)}>{statusLabel}</Badge>
                  <Badge variant={badgeVariant(ticket.priority)}>{priorityLabel}</Badge>
                  {overdue && (
                    <Badge variant="destructive" className="gap-1">
                      <AlertTriangle className="size-3" aria-hidden="true" />
                      {t.support?.overdue ?? "Overdue"}
                    </Badge>
                  )}
                </div>

                {showCustomer && ticket.customer && (
                  <div className="rounded-lg border border-border/50 bg-muted/30 px-3 py-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t.common?.customer ?? "Customer"}
                    </p>
                    <p className="truncate text-sm font-medium">{customerName}</p>
                    {ticket.customer.email && ticket.customer.email !== ticket.customer.name && (
                      <p className="truncate text-xs text-muted-foreground">{ticket.customer.email}</p>
                    )}
                  </div>
                )}

                <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                  {showAssignee && (
                    <div className="min-w-0">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t.common?.assignee ?? "Assignee"}
                      </dt>
                      <dd className="truncate text-foreground/80 dark:text-white/80">{assigneeName}</dd>
                    </div>
                  )}
                  <div className="min-w-0">
                    <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {t.common?.createdAt ?? "Created"}
                    </dt>
                    <dd className="truncate">{formatDateTime(ticket.createdAt, locale)}</dd>
                  </div>
                  {ticket.updatedAt && (
                    <div className="min-w-0">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t.common?.updatedAt ?? "Updated"}
                      </dt>
                      <dd className="truncate">{formatDateTime(ticket.updatedAt, locale)}</dd>
                    </div>
                  )}
                  {showSla && slaDue && (
                    <div className="min-w-0">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t.support?.slaDue ?? "SLA due"}
                      </dt>
                      <dd className={cn("truncate", overdue ? "font-semibold text-destructive" : "")}>
                        {formatDateTime(slaDue, locale)}
                      </dd>
                    </div>
                  )}
                  {ticket.category && (
                    <div className="min-w-0 col-span-2">
                      <dt className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {t.common?.category ?? "Category"}
                      </dt>
                      <dd className="truncate">{ticket.category}</dd>
                    </div>
                  )}
                </dl>

                <div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs">
                  <span className="inline-flex items-center gap-1 font-medium text-brand-orange">
                    {t.common?.view ?? "View"}
                    {dir === "rtl" ? (
                      <ChevronLeft className="size-3 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" />
                    ) : (
                      <ChevronRight className="size-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    )}
                  </span>
                  {isUnassigned && (
                    <span className="pointer-events-auto">
                      <ClaimTicketButton ticketId={ticket.id} />
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {totalPages > 1 && (
        <nav aria-label={resolve(t, "common.pagination") ?? "Pagination"} className="flex items-center justify-center gap-3">
          <Button type="button" variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
            {resolve(t, "common.previous") ?? "Previous"}
          </Button>
          <span className="text-sm text-muted-foreground">
            {currentPage} / {totalPages}
          </span>
          <Button type="button" variant="outline" size="sm" disabled={currentPage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
            {t.common?.next ?? "Next"}
          </Button>
        </nav>
      )}
    </div>
  );
}

export default TicketCards;
