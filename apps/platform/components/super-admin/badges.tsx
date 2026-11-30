import { Badge } from "@/components/ui/badge";
import { semanticBadgeProps } from "@/components/workspace/status-badge";
import { hasOperationalDemoData } from "@/lib/demo-data";
import { getServerDictionary } from "@/lib/server-i18n";

/** Translated active/inactive state from a boolean database field. */
export async function ActiveBadge({ active }: { active: boolean }) {
  const t = await getServerDictionary();
  return (
    <Badge {...semanticBadgeProps(active ? "green" : "warning")}>
      {active ? t.common.active : t.common.inactive}
    </Badge>
  );
}

/** Visibly marks records that come from the demo seed. */
export async function DemoBadge() {
  if (!(await hasOperationalDemoData())) return null;

  const t = await getServerDictionary();
  return <Badge {...semanticBadgeProps("info")}>{t.common.demo}</Badge>;
}

/** Translated configured/not-configured state for an integration or service. */
export async function ConfiguredBadge({ configured }: { configured: boolean }) {
  const t = await getServerDictionary();
  return (
    <Badge {...semanticBadgeProps(configured ? "green" : "warning")}>
      {configured ? t.integrations.configured : t.integrations.notConfigured}
    </Badge>
  );
}
