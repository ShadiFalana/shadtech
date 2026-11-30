import { PageHeader } from "@/components/workspace/page-header";
import {
  AppointmentCalendar,
  type AppointmentCalendarEvent,
} from "@/components/workspace/appointment-calendar";
import { prisma } from "@/lib/db";
import { requireCustomerProfile } from "@/lib/session";

export default async function AppointmentsPage() {
  const { profile } = await requireCustomerProfile();

  const appointments = await prisma.appointment.findMany({
    where: { customerId: profile.id },
    orderBy: { startsAt: "asc" },
    include: { assignee: { select: { name: true, email: true } } },
  });

  const events: AppointmentCalendarEvent[] = appointments.map((appointment) => ({
    id: appointment.id,
    title: appointment.title,
    startsAt: appointment.startsAt.toISOString(),
    endsAt: appointment.endsAt?.toISOString() ?? null,
    status: appointment.status,
    location: appointment.location,
    assigneeName: appointment.assignee?.name ?? appointment.assignee?.email ?? null,
  }));

  return (
    <div className="space-y-6">
      <PageHeader titleKey="portal.appointments" />
      <AppointmentCalendar events={events} initialDate={new Date().toISOString()} />
    </div>
  );
}
