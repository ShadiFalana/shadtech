import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AppointmentCalendar,
  type AppointmentCalendarEvent,
} from "@/components/workspace/appointment-calendar";
import { DemoNotice } from "@/components/workspace/demo-notice";
import { PageHeader } from "@/components/workspace/page-header";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { hasPermission, type PermissionSubject } from "@/lib/permissions";
import { getServerDictionary } from "@/lib/server-i18n";
import { getSession } from "@/lib/session";

async function loadAppointments(q: string) {
  return prisma.appointment.findMany({
    where: q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { location: { contains: q, mode: "insensitive" } },
            { customer: { user: { name: { contains: q, mode: "insensitive" } } } },
            { assignee: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : undefined,
    include: { customer: { include: { user: true } }, assignee: true },
    orderBy: { startsAt: "asc" },
    take: 200,
  });
}

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SupportAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const t = await getServerDictionary();
  const params = await searchParams;
  const q = first(params.q)?.trim() ?? "";
  const session = await getSession();
  const canManage = hasPermission(session?.user as PermissionSubject, "tickets.manage");

  const now = new Date();
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const [appointments, upcoming, todayCount, demoAppointments] = await Promise.all([
    loadAppointments(q),
    prisma.appointment.count({ where: { startsAt: { gte: now } } }),
    prisma.appointment.count({ where: { startsAt: { gte: now, lte: endOfToday } } }),
    prisma.appointment.count({ where: { id: { startsWith: "demo_appointment_" } } }),
  ]);

  const events: AppointmentCalendarEvent[] = appointments.map((appointment) => ({
    id: appointment.id,
    title: appointment.title,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt?.toISOString() ?? null,
    status: appointment.status,
    location: appointment.location,
    customerName:
      appointment.customer?.user.name ?? appointment.customer?.user.email ?? null,
    assigneeName: appointment.assignee?.name ?? appointment.assignee?.email ?? null,
  }));

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.appointments" />

      {demoAppointments > 0 && <DemoNotice />}

      <StatGrid
        items={[
          { labelKey: "admin.appointments", value: upcoming },
          { labelKey: "common.today", value: todayCount },
        ]}
      />

      <form method="get" className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-card p-4 dark:border-white/10 dark:bg-[#24272D]">
        <div className="min-w-64 flex-1">
          <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground" htmlFor="appointments-q">
            {t.common.search}
          </label>
          <Input id="appointments-q" name="q" defaultValue={q} placeholder={t.common.search} />
        </div>
        <Button type="submit">{t.common.search}</Button>
        <Button nativeButton={false} render={<Link href="/support/appointments" />} variant="outline">
          {t.common.refresh}
        </Button>
      </form>

      <p className="text-sm text-muted-foreground">{t.sections.results}: {events.length}</p>
      <AppointmentCalendar events={events} initialDate={now.toISOString()} canManage={canManage} />
    </div>
  );
}
