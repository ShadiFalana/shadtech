import type { Metadata } from "next";
import { PublicShell } from "@/components/public/public-shell";
import { DetailsGrid, type DetailItem } from "@/components/workspace/details-grid";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { integrationIsConfigured } from "@/lib/integrations";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getServerDictionary();
  return { title: t.public.statusTitle };
}

export default async function StatusPage() {
  const t = await getServerDictionary();
  const locale = await getServerLocale();

  const setting = await prisma.systemSetting.findUnique({
    where: { key: "maintenance_window" },
  });
  let activeWindow: { start: string; end: string; reason: string } | null = null;

  if (setting?.value) {
    try {
      const parsed = JSON.parse(setting.value) as {
        start?: unknown;
        end?: unknown;
        reason?: unknown;
        enabled?: unknown;
      };
      const start = new Date(String(parsed.start));
      const end = new Date(String(parsed.end));
      const now = new Date();
      if (
        parsed.enabled === true &&
        !Number.isNaN(start.getTime()) &&
        !Number.isNaN(end.getTime()) &&
        start <= now &&
        now <= end
      ) {
        activeWindow = {
          start: start.toISOString(),
          end: end.toISOString(),
          reason: typeof parsed.reason === "string" ? parsed.reason : "",
        };
      }
    } catch {
      activeWindow = null;
    }
  }

  const statusValue = (ready: boolean) => (
    <span
      className={
        ready
          ? "rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700"
          : "rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700"
      }
    >
      {ready ? t.public.ready : t.public.configurationRequired}
    </span>
  );

  const items: DetailItem[] = [
    { labelKey: "public.serviceDesk", value: t.public.notMonitored },
    {
      labelKey: "public.aiAssistant",
      value: statusValue(integrationIsConfigured("openRouter")),
    },
    {
      labelKey: "public.emailDelivery",
      value: statusValue(integrationIsConfigured("email")),
    },
    {
      labelKey: "public.paymentGateway",
      value: statusValue(integrationIsConfigured("payments")),
    },
    {
      labelKey: "integrations.monitoring",
      value: statusValue(integrationIsConfigured("monitoring")),
    },
  ];

  return (
    <PublicShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:py-16">
        <PageHeader titleKey="public.statusTitle" descriptionKey="public.statusDescription" />
        {activeWindow && (
          <section
            role="status"
            aria-live="polite"
            aria-label={t.navItems.maintenance}
            className="rounded-2xl border border-[#FFB15C]/60 bg-[#EBD3AD] px-4 py-3 text-sm leading-7 dark:border-[#F79432]/30 dark:bg-[#F79432]/10"
          >
            <p className="font-semibold">{t.navItems.maintenance} · {t.common.active}</p>
            <p>
              {t.common.from}: {formatDateTime(activeWindow.start, locale)} · {t.common.to}: {formatDateTime(activeWindow.end, locale)}
            </p>
            {activeWindow.reason && <p>{t.common.description}: {activeWindow.reason}</p>}
          </section>
        )}
        {!integrationIsConfigured("monitoring") && (
          <p className="rounded-2xl bg-surface-muted px-4 py-3 text-sm leading-7 text-muted-foreground dark:bg-[#30343B]/40 dark:text-white/65">
            {t.public.statusNoMonitoring}
          </p>
        )}
        <SectionCard titleKey="sections.configuration">
          <DetailsGrid items={items} />
        </SectionCard>
      </div>
    </PublicShell>
  );
}
