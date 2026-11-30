import { clearMaintenanceWindow, setMaintenanceWindow } from "@/actions/admin-maintenance";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DetailsGrid } from "@/components/workspace/details-grid";
import { PageHeader } from "@/components/workspace/page-header";
import { SectionCard } from "@/components/workspace/section-card";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/format";
import { getServerDictionary, getServerLocale } from "@/lib/server-i18n";
import { requirePermission } from "@/lib/session";
import { firstParam } from "@/lib/support-queue";

const MAINTENANCE_SETTING_KEY = "maintenance_window";

type MaintenanceWindow = {
  start: string;
  end: string;
  reason: string;
  enabled: boolean;
};

function parseWindow(value: string | undefined): MaintenanceWindow | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<MaintenanceWindow>;
    if (
      typeof parsed.start !== "string" ||
      typeof parsed.end !== "string" ||
      typeof parsed.reason !== "string" ||
      typeof parsed.enabled !== "boolean" ||
      Number.isNaN(new Date(parsed.start).getTime()) ||
      Number.isNaN(new Date(parsed.end).getTime())
    ) {
      return null;
    }
    return {
      start: parsed.start,
      end: parsed.end,
      reason: parsed.reason,
      enabled: parsed.enabled,
    };
  } catch {
    return null;
  }
}

function toDateTimeLocalInput(value: string | undefined): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("assets.manage", "admin");
  const [t, locale, params, setting] = await Promise.all([
    getServerDictionary(),
    getServerLocale(),
    searchParams,
    prisma.systemSetting.findUnique({ where: { key: MAINTENANCE_SETTING_KEY } }),
  ]);

  const current = parseWindow(setting?.value);
  const isError = Boolean(firstParam(params.error));
  const message = isError
    ? t.forms.validationError
    : firstParam(params.saved) || firstParam(params.cleared)
      ? t.common.success
      : null;

  return (
    <div className="space-y-6">
      <PageHeader titleKey="navItems.maintenance" />

      {message && (
        <p
          role={isError ? "alert" : "status"}
          className="rounded-xl border border-border bg-card px-4 py-3 text-sm dark:border-white/10 dark:bg-[#24272D]"
        >
          {message}
        </p>
      )}

      <SectionCard titleKey="sections.configuration">
        <DetailsGrid
          items={[
            {
              labelKey: "common.status",
              value: current ? (current.enabled ? t.common.enabled : t.common.disabled) : t.common.noData,
            },
            ...(current
              ? [
                  { labelKey: "forms.startDate", value: formatDateTime(current.start, locale) },
                  { labelKey: "forms.endDate", value: formatDateTime(current.end, locale) },
                  { labelKey: "common.description", value: current.reason || t.common.noData },
                ]
              : []),
          ]}
        />
      </SectionCard>

      <SectionCard titleKey="navItems.maintenance">
        <form action={setMaintenanceWindow} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              htmlFor="maintenance-start"
            >
              {t.forms.startDate}
            </label>
            <Input
              id="maintenance-start"
              name="start"
              type="datetime-local"
              required
              defaultValue={toDateTimeLocalInput(current?.start)}
            />
          </div>
          <div className="space-y-2">
            <label
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              htmlFor="maintenance-end"
            >
              {t.forms.endDate}
            </label>
            <Input
              id="maintenance-end"
              name="end"
              type="datetime-local"
              required
              defaultValue={toDateTimeLocalInput(current?.end)}
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <label
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              htmlFor="maintenance-reason"
            >
              {t.common.description}
            </label>
            <Input
              id="maintenance-reason"
              name="reason"
              type="text"
              required
              maxLength={500}
              defaultValue={current?.reason ?? ""}
            />
          </div>
          <div className="space-y-2">
            <label
              className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground"
              htmlFor="maintenance-enabled"
            >
              {t.common.status}
            </label>
            <select
              id="maintenance-enabled"
              name="enabled"
              defaultValue={current?.enabled ? "true" : "false"}
              className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
            >
              <option value="true">{t.common.enabled}</option>
              <option value="false">{t.common.disabled}</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button type="submit">{t.common.save}</Button>
          </div>
        </form>

        <form action={clearMaintenanceWindow} className="mt-4">
          <Button type="submit" variant="outline">
            {t.chat.clear}
          </Button>
        </form>
      </SectionCard>
    </div>
  );
}
