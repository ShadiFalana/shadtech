import {
  AppointmentCalendar,
  type AppointmentCalendarEvent,
} from "@/components/workspace/appointment-calendar";
import { PageHeader } from "@/components/workspace/page-header";
import { StatGrid } from "@/components/workspace/stat-grid";
import { prisma } from "@/lib/db";
import { hasPermission, type PermissionSubject } from "@/lib/permissions";
import { requirePermission } from "@/lib/session";

export default async function AdminAppointmentsPage() {
  const session = await requirePermission("customers.view", "admin");
  const canManage = hasPermission(session.user as PermissionSubject, "tickets.manage");
  const [items, total] = await Promise.all([
    prisma.appointment.findMany({
      include: { customer: { include: { user: true } }, assignee: true },
      orderBy: { startsAt: "asc" },
    }),
    prisma.appointment.count(),
  ]);

  const events: AppointmentCalendarEvent[] = items.map((appointment) => ({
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
      <PageHeader titleKey="admin.appointments" />
      <StatGrid items={[{ labelKey: "sections.records", value: total }]} />
      <AppointmentCalendar events={events} initialDate={new Date().toISOString()} canManage={canManage} />
    </div>
  );
}
