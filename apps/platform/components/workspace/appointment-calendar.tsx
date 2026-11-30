"use client";

import { setAppointmentStatus } from "@/actions/appointments";
import { useLanguage } from "@/components/providers/language-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, MapPin, UserRound } from "lucide-react";
import { useMemo, useState } from "react";

export type AppointmentCalendarEvent = {
  id: string;
  title: string;
  startsAt: string;
  endsAt?: string | null;
  status?: string | null;
  location?: string | null;
  assigneeName?: string | null;
  customerName?: string | null;
};

const pad = (value: number) => String(value).padStart(2, "0");

function startOfUTCMonth(value: Date): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), 1));
}

function addUTCMonths(value: Date, amount: number): Date {
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + amount, 1));
}

function dayKey(value: Date): string {
  return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
}

function monthGrid(viewDate: Date, weekStart: number): Date[] {
  const year = viewDate.getUTCFullYear();
  const month = viewDate.getUTCMonth();
  const first = new Date(Date.UTC(year, month, 1));
  const offset = (first.getUTCDay() - weekStart + 7) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, index) =>
    new Date(Date.UTC(year, month, 1 - offset + index)),
  );
}

function statusVariant(status?: string | null): "default" | "secondary" | "destructive" | "outline" {
  if (status === "CANCELLED" || status === "FAILED") return "destructive";
  if (status === "COMPLETED" || status === "PAID" || status === "SUCCESS") return "default";
  if (status === "SCHEDULED") return "secondary";
  return "outline";
}

export function AppointmentCalendar({
  events,
  initialDate,
  canManage = false,
}: {
  events: AppointmentCalendarEvent[];
  initialDate: string;
  canManage?: boolean;
}) {
  const { t, locale } = useLanguage();
  const initial = new Date(initialDate);
  const weekStart = locale === "ar" ? 6 : 0;

  const [viewDate, setViewDate] = useState<Date>(() => startOfUTCMonth(initial));
  const [selectedKey, setSelectedKey] = useState<string>(() => dayKey(initial));

  const localeTag = locale === "ar" ? "ar" : "en-US";

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(localeTag, {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }).format(viewDate),
    [localeTag, viewDate],
  );

  const weekdays = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(localeTag, {
      weekday: "short",
      timeZone: "UTC",
    });
    // 2024-01-07 was a Sunday, so adding the weekday index gives a stable label.
    return Array.from({ length: 7 }, (_, index) =>
      formatter.format(new Date(Date.UTC(2024, 0, 7 + ((weekStart + index) % 7)))),
    );
  }, [localeTag, weekStart]);

  const selectedLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(localeTag, {
        dateStyle: "full",
        timeZone: "UTC",
      }).format(new Date(`${selectedKey}T00:00:00Z`)),
    [localeTag, selectedKey],
  );

  const eventsByDay = useMemo(() => {
    const grouped = new Map<string, AppointmentCalendarEvent[]>();
    for (const event of events) {
      const key = dayKey(new Date(event.startsAt));
      const list = grouped.get(key) ?? [];
      list.push(event);
      grouped.set(key, list);
    }
    for (const list of grouped.values()) {
      list.sort(
        (a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
      );
    }
    return grouped;
  }, [events]);

  const selectedEvents = eventsByDay.get(selectedKey) ?? [];
  const dates = monthGrid(viewDate, weekStart);

  const formatTime = (value: string | null | undefined) => {
    if (!value) return "";
    return new Intl.DateTimeFormat(localeTag, {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    }).format(new Date(value));
  };

  const statusLabel = (status?: string | null) => {
    if (!status) return "—";
    return (t.statuses as Record<string, string>)[status] ?? status;
  };

  function changeMonth(amount: number) {
    const next = addUTCMonths(viewDate, amount);
    setViewDate(next);
    setSelectedKey(dayKey(next));
  }

  function goToToday() {
    const now = new Date();
    setViewDate(startOfUTCMonth(now));
    setSelectedKey(dayKey(now));
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t.common.previous}
            onClick={() => changeMonth(-1)}
          >
            <ChevronLeft className="size-4 rtl:rotate-180" />
          </Button>
          <h2 className="min-w-44 text-center text-lg font-semibold text-foreground dark:text-white">
            {monthLabel}
          </h2>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t.common.next}
            onClick={() => changeMonth(1)}
          >
            <ChevronRight className="size-4 rtl:rotate-180" />
          </Button>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={goToToday}>
          <CalendarDays className="size-4" />
          {t.common.today}
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm dark:border-white/10 dark:bg-[#24272D]">
        <div className="grid grid-cols-7 border-b border-border bg-muted/30 dark:border-white/10">
          {weekdays.map((label, index) => (
            <div
              key={`${label}-${index}`}
              className="px-1 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
            >
              {label}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {dates.map((date) => {
            const key = dayKey(date);
            const dayEvents = eventsByDay.get(key) ?? [];
            const inMonth = date.getUTCMonth() === viewDate.getUTCMonth();
            const selected = key === selectedKey;

            return (
              <button
                key={key}
                type="button"
                aria-pressed={selected}
                aria-label={`${date.getUTCDate()} — ${dayEvents.length}`}
                onClick={() => setSelectedKey(key)}
                className={[
                  "min-h-20 border-b border-r border-border p-1.5 text-start transition-colors focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F79432] dark:border-white/10",
                  selected
                    ? "bg-[#F79432]/10 ring-1 ring-inset ring-[#F79432]"
                    : inMonth
                      ? "hover:bg-muted/50"
                      : "bg-muted/20 text-muted-foreground/60 hover:bg-muted/40",
                ].join(" ")}
              >
                <span
                  className={`inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                    selected ? "bg-[#F79432] text-white" : ""
                  }`}
                >
                  {date.getUTCDate()}
                </span>
                <span className="mt-1 block space-y-1">
                  {dayEvents.slice(0, 3).map((event) => (
                    <span
                      key={event.id}
                      className="block truncate rounded bg-[#F79432]/10 px-1 py-0.5 text-[10px] font-medium text-[#a95610] dark:text-[#F79432]"
                      title={`${formatTime(event.startsAt)} ${event.title}`}
                    >
                      {formatTime(event.startsAt)} {event.title}
                    </span>
                  ))}
                  {dayEvents.length > 3 ? (
                    <span className="block px-1 text-[10px] text-muted-foreground">
                      +{dayEvents.length - 3}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <section
        aria-live="polite"
        className="rounded-xl border border-border bg-card p-4 shadow-sm dark:border-white/10 dark:bg-[#24272D]"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-foreground dark:text-white">{selectedLabel}</h3>
          <Badge variant="secondary">{selectedEvents.length}</Badge>
        </div>

        {selectedEvents.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{t.common.noData}</p>
        ) : (
          <ul className="space-y-3">
            {selectedEvents.map((event) => {
              const start = formatTime(event.startsAt);
              const end = formatTime(event.endsAt);
              return (
                <li
                  key={event.id}
                  className="rounded-lg border border-border p-3 dark:border-white/10"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground" dir="ltr">
                      <Clock3 className="size-3.5 text-[#F79432]" />
                      {end ? `${start} – ${end}` : start}
                    </span>
                    <Badge variant={statusVariant(event.status)}>{statusLabel(event.status)}</Badge>
                  </div>
                  <h4 className="mt-1.5 text-sm font-semibold text-foreground dark:text-white">
                    {event.title}
                  </h4>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {event.location ? (
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3.5" />
                        {event.location}
                      </span>
                    ) : null}
                    {event.customerName ? (
                      <span className="flex items-center gap-1">
                        <UserRound className="size-3.5" />
                        {event.customerName}
                      </span>
                    ) : null}
                    {event.assigneeName ? (
                      <span className="flex items-center gap-1">
                        <UserRound className="size-3.5" />
                        {event.assigneeName}
                      </span>
                    ) : null}
                  </div>
                  {canManage && event.status === "SCHEDULED" ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <form
                        action={async (formData) => {
                          await setAppointmentStatus(formData);
                        }}
                      >
                        <input type="hidden" name="id" value={event.id} />
                        <input type="hidden" name="status" value="CANCELLED" />
                        <Button type="submit" size="sm" variant="outline">
                          {t.common.cancel}
                        </Button>
                      </form>
                      <form
                        action={async (formData) => {
                          await setAppointmentStatus(formData);
                        }}
                      >
                        <input type="hidden" name="id" value={event.id} />
                        <input type="hidden" name="status" value="COMPLETED" />
                        <Button type="submit" size="sm">
                          {(t.statuses as Record<string, string>).COMPLETED}
                        </Button>
                      </form>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
