export type TicketCardData = {
  id: string;
  ticketNumber: string | null;
  subject: string;
  status: string;
  priority: string;
  createdAt: string;
  updatedAt: string | null;
  category: string | null;
  serviceName: string | null;
  customer: { name: string | null; email: string | null } | null;
  assignee: { name: string | null; email: string | null } | null;
  assignedToId: string | null;
};

type TicketLike = {
  id: string;
  ticketNumber?: string | null;
  subject: string;
  status: string;
  priority: string;
  createdAt: Date | string;
  updatedAt?: Date | string | null;
  category?: string | null;
  assignedToId?: string | null;
  customer?: { user?: { name: string | null; email: string | null } | null } | null;
  assignedTo?: { name: string | null; email: string | null } | null;
  service?: { name: string | null } | null;
};

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Map a Prisma ticket (or a partial select) into serializable card data. */
export function toTicketCard(ticket: TicketLike): TicketCardData {
  return {
    id: ticket.id,
    ticketNumber: ticket.ticketNumber ?? null,
    subject: ticket.subject,
    status: ticket.status,
    priority: ticket.priority,
    createdAt: toIso(ticket.createdAt) ?? new Date(0).toISOString(),
    updatedAt: toIso(ticket.updatedAt),
    category: ticket.category ?? null,
    serviceName: ticket.service?.name ?? null,
    customer: ticket.customer?.user
      ? { name: ticket.customer.user.name, email: ticket.customer.user.email }
      : null,
    assignee: ticket.assignedTo
      ? { name: ticket.assignedTo.name, email: ticket.assignedTo.email }
      : null,
    assignedToId: ticket.assignedToId ?? null,
  };
}
