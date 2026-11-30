import "server-only";

import { cache } from "react";
import { prisma } from "@/lib/db";

/**
 * True only while operational demo-labelled records still exist.
 *
 * Public catalog records and system settings that happen to carry demo-prefixed
 * IDs are intentionally excluded: they are live configuration/content, not the
 * seeded demo accounts, tickets and business records that must be replaced.
 */
export const hasOperationalDemoData = cache(async (): Promise<boolean> => {
  const demoUser = {
    OR: [
      { email: { endsWith: "@demo.local" } },
      { name: { startsWith: "Demo " } },
    ],
  };

  const demoTicket = {
    OR: [
      { id: { startsWith: "demo_ticket_" } },
      { ticketNumber: { startsWith: "DEMO-TKT-" } },
      { subject: { contains: "(demo " } },
      { description: { contains: "Demo ticket created" } },
    ],
  };

  const [users, tickets, organizations, articles] = await Promise.all([
    prisma.user.count({ where: demoUser }),
    prisma.supportTicket.count({ where: demoTicket }),
    prisma.organization.count({ where: { id: { startsWith: "demo_org_" } } }),
    prisma.knowledgeArticle.count({ where: { id: { startsWith: "demo_kb_" } } }),
  ]);

  return users + tickets + organizations + articles > 0;
});
