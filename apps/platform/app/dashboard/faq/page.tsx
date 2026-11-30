import { DataTable } from "@/components/workspace/data-table";
import { PageHeader } from "@/components/workspace/page-header";
import { prisma } from "@/lib/db";
import { requireCustomerProfile } from "@/lib/session";

export default async function FaqPage() {
  await requireCustomerProfile();
  const faqs = await prisma.fAQ.findMany({
    where: { isActive: true },
    orderBy: [{ order: "asc" }, { question: "asc" }],
    select: { id: true, question: true, answer: true, category: true },
  });

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.faq" />
      <DataTable
        rows={faqs}
        columns={[
          { key: "question", headerKey: "forms.subject", cell: (row) => row.question },
          {
            key: "answer",
            headerKey: "forms.message",
            cell: (row) => <span className="whitespace-pre-wrap">{row.answer}</span>,
          },
          { key: "category", headerKey: "common.category", cell: (row) => row.category ?? "—" },
        ]}
      />
    </div>
  );
}
