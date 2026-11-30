import { TicketStatus } from "@prisma/client";

export const OPEN_TICKET_STATUSES: TicketStatus[] = [
  TicketStatus.OPEN,
  TicketStatus.IN_PROGRESS,
  TicketStatus.WAITING_FOR_CUSTOMER,
];

export function isOpenTicketStatus(status: string): boolean {
  return (OPEN_TICKET_STATUSES as string[]).includes(status);
}

export function parseTicketStatus(value: string | undefined): TicketStatus | undefined {
  if (!value) return undefined;
  return (Object.values(TicketStatus) as string[]).includes(value)
    ? (value as TicketStatus)
    : undefined;
}

/** Latest time a ticket can still be handled without breaching the active SLA. */
export function getSlaDueAt(createdAt: Date, resolutionMinutes: number): Date {
  return new Date(createdAt.getTime() + resolutionMinutes * 60_000);
}

/** Tickets created before this instant have breached the active SLA. */
export function getOverdueCutoff(resolutionMinutes: number, now = new Date()): Date {
  return new Date(now.getTime() - resolutionMinutes * 60_000);
}

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
