"use client";

import { exportAuditLogCsv } from "@/actions/super-admin-audit";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { translateKey } from "@/lib/dictionaries";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

export type AuditExportFilters = {
  action: string;
  entity: string;
  actorId: string;
  entityId: string;
  from: string;
  to: string;
};

/** Downloads the exact current filter set via the self-authorising export action. */
export function AuditExportButton({ filters }: { filters: AuditExportFilters }) {
  const { t } = useLanguage();
  const [exporting, setExporting] = useState(false);

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (exporting) return;
    const formData = new FormData(event.currentTarget);
    setExporting(true);
    try {
      const result = await exportAuditLogCsv(formData);
      if (!result.ok) {
        toast.error(translateKey(t, result.errorKey) ?? t.common.error);
        return;
      }
      const url = URL.createObjectURL(new Blob(["\uFEFF", result.csv], { type: "text/csv;charset=utf-8" }));
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      toast.success(t.common.success);
    } catch {
      toast.error(t.common.error);
    } finally {
      setExporting(false);
    }
  }

  return (
    <form onSubmit={(event) => void download(event)} className="flex items-center gap-2">
      <input type="hidden" name="action" value={filters.action} />
      <input type="hidden" name="entity" value={filters.entity} />
      <input type="hidden" name="actorId" value={filters.actorId} />
      <input type="hidden" name="entityId" value={filters.entityId} />
      <input type="hidden" name="from" value={filters.from} />
      <input type="hidden" name="to" value={filters.to} />
      <Button type="submit" variant="outline" size="sm" disabled={exporting}>
        {exporting ? t.common.loading : t.superAdmin.exportAuditCsv}
      </Button>
    </form>
  );
}
