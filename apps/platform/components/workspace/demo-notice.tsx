import { AlertTriangle } from "lucide-react";
import { hasOperationalDemoData } from "@/lib/demo-data";
import { getServerDictionary } from "@/lib/server-i18n";

export async function DemoNotice() {
  if (!(await hasOperationalDemoData())) return null;

  const t = await getServerDictionary();
  return (
    <div className="flex items-start gap-2 rounded-xl border border-[#FFB15C]/50 bg-[#EBD3AD] p-3 text-sm text-[#6B440C] dark:border-[#F79432]/30 dark:bg-[#F79432]/10 dark:text-[#FFB15C]">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <p>{t.system.demoNotice}</p>
    </div>
  );
}
