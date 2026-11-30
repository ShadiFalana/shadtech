"use client";

import { exportSuperAdminReport } from "@/actions/super-admin-reports";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { translateKey } from "@/lib/dictionaries";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

type ReportSection = "all" | "users" | "customers" | "staff" | "tickets" | "services" | "admin" | "security";

const reportSections: readonly ReportSection[] = [
  "all",
  "users",
  "customers",
  "staff",
  "tickets",
  "services",
  "admin",
  "security",
];

export function ReportBuilder({
  from,
  to,
  section,
}: {
  from: string;
  to: string;
  section: ReportSection;
}) {
  const router = useRouter();
  const { t } = useLanguage();
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);
  const [selected, setSelected] = useState<ReportSection>(section);
  const [exporting, setExporting] = useState(false);

  const sectionLabels: Record<ReportSection, string> = {
    all: t.superAdmin.analytics,
    users: t.superAdmin.userReport,
    customers: t.superAdmin.customerReport,
    staff: t.superAdmin.staffReport,
    tickets: t.superAdmin.ticketReport,
    services: t.superAdmin.serviceReport,
    admin: t.superAdmin.adminActivityReport,
    security: t.superAdmin.securityReport,
  };

  const hasUnappliedChanges = start !== from || end !== to || selected !== section;

  function applyRange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    toast.dismiss();
    if (!start || !end || start > end) {
      toast.error(translateKey(t, "forms.validationError") ?? t.common.error);
      return;
    }
    const params = new URLSearchParams({ from: start, to: end, section: selected });
    router.replace(`/super-admin/reports?${params.toString()}`);
  }

  async function downloadCsv() {
    toast.dismiss();
    setExporting(true);
    try {
      const result = await exportSuperAdminReport({ from, to, section });
      if (!result.ok) {
        toast.error(translateKey(t, result.errorKey) ?? t.common.error);
        return;
      }
      const url = URL.createObjectURL(new Blob([result.csv], { type: "text/csv;charset=utf-8" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success(`${t.superAdmin.exportCsv}: ${t.common.success}`);
    } catch {
      toast.error(t.common.error);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={applyRange} aria-busy={exporting} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="super-admin-report-from">{t.superAdmin.from}</Label>
            <Input
              id="super-admin-report-from"
              type="date"
              dir="ltr"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="super-admin-report-to">{t.superAdmin.to}</Label>
            <Input
              id="super-admin-report-to"
              type="date"
              dir="ltr"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label id="super-admin-report-section-label" htmlFor="super-admin-report-section">
              {t.superAdmin.analytics}
            </Label>
            <Select
              value={selected}
              onValueChange={(value) => setSelected((value ?? "all") as ReportSection)}
            >
              <SelectTrigger
                id="super-admin-report-section"
                className="w-full"
                aria-labelledby="super-admin-report-section-label"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {reportSections.map((value) => (
                  <SelectItem key={value} value={value}>
                    {sectionLabels[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" variant="default">
            {t.common.filters}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={exporting || hasUnappliedChanges}
            onClick={() => void downloadCsv()}
          >
            {t.superAdmin.exportCsv}
          </Button>
          <p className="text-xs text-muted-foreground">{t.superAdmin.auditedActionsOnly}</p>
        </div>
      </form>

      <div
        role="note"
        className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground"
      >
        <p className="font-medium text-foreground">
          {t.superAdmin.exportPdf}: {t.superAdmin.unavailable}
        </p>
        <p className="mt-1">
          {t.superAdmin.pdfUnavailableNote.replace("{exportCsv}", t.superAdmin.exportCsv)}
        </p>
      </div>
    </div>
  );
}
