"use client";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { listSessions, revokeOtherSessions } from "@/lib/auth-client";
import { formatDate } from "@/lib/format";
import { useEffect, useState } from "react";
import { Monitor, RefreshCw, Smartphone, Globe } from "lucide-react";
import { toast } from "sonner";

type SessionRow = {
  id: string;
  createdAt: string | Date;
  expiresAt?: string | Date;
  ipAddress?: string | null;
  userAgent?: string | null;
};

function parseUserAgent(ua?: string | null) {
  if (!ua) return { browser: "Unknown browser", device: "Unknown device", Icon: Globe };
  const lower = ua.toLowerCase();
  let browser = "Unknown browser";
  if (lower.includes("edg/")) browser = "Edge";
  else if (lower.includes("chrome/")) browser = "Chrome";
  else if (lower.includes("firefox/")) browser = "Firefox";
  else if (lower.includes("safari/") && !lower.includes("chrome")) browser = "Safari";
  let device = "Desktop";
  let Icon = Monitor;
  if (lower.includes("mobile") || lower.includes("android") || lower.includes("iphone")) {
    device = "Mobile";
    Icon = Smartphone;
  }
  const os = lower.includes("windows")
    ? "Windows"
    : lower.includes("mac os")
      ? "macOS"
      : lower.includes("linux")
        ? "Linux"
        : lower.includes("android")
          ? "Android"
          : lower.includes("iphone") || lower.includes("ipad")
            ? "iOS"
            : "Unknown OS";
  return { browser: `${browser} on ${os}`, device, Icon };
}

export function SessionControls() {
  const { t, locale } = useLanguage();
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const result = await listSessions();
      setSessions((result.data as SessionRow[] | null | undefined) ?? []);
    } catch {
      setError(t.common.error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    listSessions()
      .then((result) => {
        if (!active) return;
        setSessions((result.data as SessionRow[] | null | undefined) ?? []);
      })
      .catch(() => {
        if (active) setError(t.common.error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t.common.error]);

  async function revokeOthers() {
    if (!confirm(t.portal.revokeOtherSessions)) return;
    setPending(true);
    const result = await revokeOtherSessions();
    setPending(false);
    if (result.error) {
      toast.error(t.common.error);
      return;
    }
    await refresh();
    toast.success(t.portal.sessionsRevoked);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">{t.portal.activeSessionsHelp ?? t.portal.activeSessions}</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="ghost" size="sm" disabled={loading || pending} onClick={refresh}>
            <RefreshCw className={loading ? "size-4 animate-spin" : "size-4"} />
            {t.common.refresh}
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={pending || loading || sessions.length <= 1} onClick={revokeOthers}>
            {pending ? t.common.loading : t.portal.revokeOtherSessions}
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-muted-foreground">{t.common.loading}</p>
      ) : error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : sessions.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.portal.noSessions}</p>
      ) : (
        <ul className="space-y-2" aria-live="polite">
          {sessions.map((session) => {
            const parsed = parseUserAgent(session.userAgent);
            const Icon = parsed.Icon;
            return (
              <li key={session.id} className="flex items-start gap-3 rounded-lg border border-border p-3 shadow-sm transition-colors hover:bg-muted/40 dark:border-white/10">
                <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{parsed.browser}</p>
                  <p className="text-xs text-muted-foreground">{parsed.device}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.portal.sessionCreated ?? t.common.createdAt}: {formatDate(session.createdAt, locale)}
                  </p>
                  {session.expiresAt ? (
                    <p className="text-xs text-muted-foreground">
                      {t.portal.sessionExpires ?? t.common.updatedAt}: {formatDate(session.expiresAt, locale)}
                    </p>
                  ) : null}
                  {session.ipAddress ? (
                    <p className="text-xs text-muted-foreground" dir="ltr">
                      {session.ipAddress}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
