"use server";

import { updateTicket } from "@/actions/admin-tickets";
import { requireSuperAdmin } from "@/lib/session";
import { requireControlCenterPermission } from "@/lib/super-admin";

export async function updateTicketBySuperAdmin(formData: FormData) {
  await requireControlCenterPermission("tickets.manage");
  await requireSuperAdmin("admin");
  return updateTicket(formData);
}
