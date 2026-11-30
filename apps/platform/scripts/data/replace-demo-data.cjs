/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Replace DEMO-labelled rows with the verified non-demo rows already present in
 * the current database. Real catalog records and operational system settings
 * that use demo-prefixed IDs are deliberately preserved.
 *
 * Usage:
 *   node scripts/data/replace-demo-data.cjs                 # inventory only
 *   node scripts/data/replace-demo-data.cjs --verify --confirm  # dry transaction, rolls back
 *   node scripts/data/replace-demo-data.cjs --apply --confirm   # backup + delete
 */
require("dotenv").config({ path: require("path").resolve(process.cwd(), ".env") });
const fs = require("fs");
const os = require("os");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const args = new Set(process.argv.slice(2));
const apply = args.has("--apply");
const verify = args.has("--verify");
const confirmed = args.has("--confirm");

if (apply && !confirmed) {
  console.error("Refusing to delete rows without --confirm.");
  process.exit(1);
}

const ROLLBACK = Symbol("verification rollback");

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

// Child rows first; parent rows and demo users follow.
const steps = [
  { name: "ticketMessages", model: "ticketMessage", where: { ticket: demoTicket } },
  { name: "ticketAttachments", model: "ticketAttachment", where: { ticket: demoTicket } },
  { name: "ticketActivityLogs", model: "ticketActivityLog", where: { ticket: demoTicket } },
  { name: "serviceRequests", model: "serviceRequest", where: { OR: [{ id: { startsWith: "demo_request_" } }, { message: { contains: "Demo service request" } }] } },
  { name: "payments", model: "payment", where: { OR: [{ id: { startsWith: "demo_payment_" } }, { reference: { startsWith: "DEMO-PAY-" } }, { method: { contains: "Demo record" } }] } },
  { name: "subscriptions", model: "subscription", where: { id: { startsWith: "demo_subscription_" } } },
  { name: "invoices", model: "invoice", where: { OR: [{ id: { startsWith: "demo_invoice_" } }, { number: { startsWith: "DEMO-INV-" } }] } },
  { name: "assetHistory", model: "assetHistory", where: { asset: { id: { startsWith: "demo_asset_" } } } },
  { name: "assets", model: "asset", where: { id: { startsWith: "demo_asset_" } } },
  { name: "ciRelations", model: "cIRelation", where: { OR: [{ fromId: { startsWith: "demo_ci_" } }, { toId: { startsWith: "demo_ci_" } }] } },
  { name: "configurationItems", model: "configurationItem", where: { id: { startsWith: "demo_ci_" } } },
  { name: "assessmentAnswers", model: "iTAssessmentAnswer", where: { assessment: { id: { startsWith: "demo_assessment_" } } } },
  { name: "assessments", model: "iTAssessment", where: { id: { startsWith: "demo_assessment_" } } },
  { name: "chatMessages", model: "chatMessage", where: { session: { id: { startsWith: "demo_chat_" } } } },
  { name: "chatSessions", model: "chatSession", where: { id: { startsWith: "demo_chat_" } } },
  { name: "aiMessages", model: "aIMessage", where: { conversation: { id: { startsWith: "demo_chat_ai_" } } } },
  { name: "aiConversations", model: "aIConversation", where: { id: { startsWith: "demo_chat_ai_" } } },
  { name: "tasks", model: "task", where: { project: { id: { startsWith: "demo_project_" } } } },
  { name: "projects", model: "project", where: { id: { startsWith: "demo_project_" } } },
  { name: "appointments", model: "appointment", where: { id: { startsWith: "demo_appointment_" } } },
  { name: "expenses", model: "expense", where: { id: { startsWith: "demo_expense_" } } },
  { name: "quotations", model: "quotation", where: { OR: [{ id: { startsWith: "demo_quote_" } }, { number: { startsWith: "DEMO-QUO-" } }] } },
  { name: "contracts", model: "contract", where: { OR: [{ id: { startsWith: "demo_contract_" } }, { number: { startsWith: "DEMO-CON-" } }] } },
  { name: "opportunities", model: "opportunity", where: { id: { startsWith: "demo_opportunity_" } } },
  { name: "leads", model: "lead", where: { id: { startsWith: "demo_lead_" } } },
  { name: "problems", model: "problem", where: { id: { startsWith: "demo_problem_" } } },
  { name: "changeRequests", model: "changeRequest", where: { id: { startsWith: "demo_change_" } } },
  { name: "releases", model: "release", where: { id: { startsWith: "demo_release_" } } },
  { name: "slaPolicies", model: "sLAPolicy", where: { id: { startsWith: "demo_sla_" } } },
  { name: "workflows", model: "workflow", where: { id: { startsWith: "demo_workflow_" } } },
  { name: "notifications", model: "notification", where: { OR: [{ id: { startsWith: "demo_notification_" } }, { title: { startsWith: "Demo Notification" } }] } },
  { name: "auditLogs", model: "auditLog", where: { OR: [{ id: { startsWith: "demo_audit_" } }, { details: { contains: "Demo audit" } }] } },
  { name: "announcements", model: "announcement", where: { id: { startsWith: "demo_announcement_" } } },
  { name: "blogPosts", model: "blogPost", where: { id: { startsWith: "demo_blog_" } } },
  { name: "knowledgeArticles", model: "knowledgeArticle", where: { id: { startsWith: "demo_kb_" } } },
  { name: "organizationMemberships", model: "organizationMembership", where: { organization: { id: { startsWith: "demo_org_" } } } },
  { name: "locations", model: "location", where: { organization: { id: { startsWith: "demo_org_" } } } },
  { name: "departments", model: "department", where: { organization: { id: { startsWith: "demo_org_" } } } },
  { name: "organizations", model: "organization", where: { id: { startsWith: "demo_org_" } } },
  { name: "subscriptionPlans", model: "subscriptionPlan", where: { OR: [{ id: { startsWith: "demo_plan_" } }, { slug: { startsWith: "demo-plan" } }] } },
  { name: "supportTickets", model: "supportTicket", where: demoTicket },
  { name: "customerProfiles", model: "customerProfile", where: { OR: [{ id: { startsWith: "demo_profile_" } }, { user: demoUser }] } },
  { name: "accounts", model: "account", where: { user: demoUser } },
  { name: "sessions", model: "session", where: { user: demoUser } },
  { name: "users", model: "user", where: demoUser },
];

const preserved = ["service", "serviceCategory", "solution", "industry", "productCategory", "product", "fAQ", "systemSetting", "testimonial", "contactMessage"];

function inventory(client) {
  return Promise.all(
    steps.map(async (step) => ({
      name: step.name,
      count: await client[step.model].count({ where: step.where }),
    })),
  );
}

function preservedCounts(client) {
  return Promise.all(
    preserved.map(async (name) => ({
      name,
      count: await client[name].count(),
    })),
  );
}

async function deleteAll(client) {
  for (const step of steps) {
    await client[step.model].deleteMany({ where: step.where });
  }
}

async function createBackup(stamp) {
  const dir = path.join(os.tmpdir(), "opencode");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `demo-data-backup-${stamp}.json`);
  const rows = {};
  for (const step of steps) {
    rows[step.name] = await prisma[step.model].findMany({ where: step.where });
  }
  fs.writeFileSync(
    file,
    JSON.stringify({ createdAt: new Date().toISOString(), rows }, null, 2),
    { mode: 0o600 },
  );
  return file;
}

async function main() {
  const before = await inventory(prisma);
  const beforePreserved = await preservedCounts(prisma);
  console.log(JSON.stringify({ mode: apply ? "apply" : verify ? "verify" : "dry-run", removed: before, preserved: beforePreserved }, null, 2));

  if (verify) {
    const retained = await prisma.$transaction(
      async (tx) => {
        await deleteAll(tx);
        const after = await inventory(tx);
        const remaining = after.filter((row) => row.count > 0);
        if (remaining.length > 0) throw new Error(`Rows still match demo filters after delete: ${JSON.stringify(remaining)}`);
        throw ROLLBACK;
      },
      { timeout: 120000 },
    ).catch((error) => {
      if (error === ROLLBACK) return true;
      throw error;
    });

    if (!retained) throw new Error("Verification transaction did not roll back as expected.");
    const after = await inventory(prisma);
    const unchanged = JSON.stringify(after) === JSON.stringify(before);
    console.log(JSON.stringify({ mode: "verified", rolledBack: true, inventoryUnchanged: unchanged }, null, 2));
    if (!unchanged) throw new Error("Inventory changed after rollback; do not apply.");
    return;
  }

  if (!apply) return;

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupFile = await createBackup(stamp);
  console.log(JSON.stringify({ mode: "backup", file: backupFile }, null, 2));

  await prisma.$transaction(async (tx) => deleteAll(tx), { timeout: 120000 });

  const after = await inventory(prisma);
  const afterPreserved = await preservedCounts(prisma);
  const remaining = after.filter((row) => row.count > 0);
  console.log(JSON.stringify({ mode: "applied", remainingDemoMatches: remaining, preserved: afterPreserved }, null, 2));
  if (remaining.length > 0) {
    throw new Error("Some demo-labelled rows remain; inspect before proceeding.");
  }
  if (JSON.stringify(afterPreserved) !== JSON.stringify(beforePreserved)) {
    throw new Error("Preserved catalog or settings counts changed unexpectedly.");
  }
}

main()
  .catch((error) => {
    console.error(String(error && error.stack ? error.stack : error));
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
