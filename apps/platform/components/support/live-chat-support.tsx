"use client";

import { fetchLiveChatMessages, listSupportChatSessions, replyToSupportChat } from "@/actions/live-chat";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDateTime } from "@/lib/format";
import { translateKey } from "@/lib/dictionaries";
import { useEffect, useRef, useState } from "react";
import { LoaderCircle, MessageCircle, Send, UserRound } from "lucide-react";
import { toast } from "sonner";

type Session = {
  id: string;
  status: string;
  updatedAt?: Date | string;
  customer?: { user?: { name: string | null; email: string | null } | null } | null;
  agent?: { name: string | null; email: string | null } | null;
  messages?: {
    body: string;
    createdAt: Date | string;
    sender?: { name: string | null; role: string | null } | null;
  }[];
};

type Msg = {
  id: string;
  body: string;
  createdAt: Date | string;
  senderId?: string | null;
  sender?: { name: string | null; role: string | null } | null;
};

export function LiveChatSupport({ sessions }: { sessions: unknown[] }) {
  const { t, locale } = useLanguage();
  const [sessionList, setSessionList] = useState<Session[]>(sessions as Session[]);
  const [selectedId, setSelectedId] = useState<string | null>((sessions as Session[])[0]?.id ?? null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(true);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Keep the agent's queue fresh: new customer conversations appear without a reload.
  useEffect(() => {
    let active = true;
    let inFlight = false;

    const poll = async () => {
      if (document.hidden) return;
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await listSupportChatSessions();
        if (!active || !result.ok) return;
        const next = result.sessions as Session[];
        setSessionList(next);
        setSelectedId((current) =>
          current && next.some((item) => item.id === current) ? current : next[0]?.id ?? null,
        );
      } catch {
        // Queue polling is best-effort and must never stall other agents.
      } finally {
        inFlight = false;
      }
    };

    const interval = setInterval(() => void poll(), 8000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    fetchLiveChatMessages(selectedId)
      .then((result) => {
        if (!active) return;
        setMessages(result.ok ? (result.messages as Msg[]) : []);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoadingMessages(false);
      });
    return () => {
      active = false;
    };
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    let active = true;
    let inFlight = false;

    const poll = async () => {
      if (document.hidden) return;
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await fetchLiveChatMessages(selectedId);
        if (active && result.ok) setMessages(result.messages as Msg[]);
      } catch {
        // A failed poll must not interrupt this agent or customer sessions.
      } finally {
        inFlight = false;
      }
    };

    const interval = setInterval(() => void poll(), 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [selectedId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedId || !input.trim() || pending) return;
    const body = input.trim();
    setInput("");
    setPending(true);
    try {
      const result = await replyToSupportChat(selectedId, body);
      if (result.ok) {
        const refreshed = await fetchLiveChatMessages(selectedId);
        if (refreshed.ok) setMessages(refreshed.messages as Msg[]);
      } else {
        toast.error(t.common.error);
        setInput(body);
      }
    } catch {
      toast.error(t.common.error);
      setInput(body);
    } finally {
      setPending(false);
    }
  }

  if (sessionList.length === 0) {
    return (
      <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-surface-elevated p-8 text-center">
        <MessageCircle className="size-8 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm text-muted-foreground">{t.portal.noSessions}</p>
      </div>
    );
  }

  const selected = sessionList.find((item) => item.id === selectedId) ?? null;
  const customerName = selected?.customer?.user?.name ?? selected?.customer?.user?.email ?? "—";

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <aside className="space-y-2 lg:col-span-1" aria-label={t.portal.liveChat}>
        {sessionList.map((item) => {
          const active = item.id === selectedId;
          const name = item.customer?.user?.name ?? item.customer?.user?.email ?? "—";
          const last = item.messages?.[0];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === selectedId) return;
                setSelectedId(item.id);
                setMessages([]);
                setLoadingMessages(true);
              }}
              aria-current={active ? "true" : undefined}
              className={`w-full rounded-xl border p-3 text-start text-sm transition-colors ${
                active
                  ? "border-[#F79432] bg-[#F79432]/10"
                  : "border-border bg-surface-elevated hover:border-[#F79432]/60"
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-[#F79432]">
                  <UserRound className="size-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-foreground dark:text-white">{name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {last?.body ?? t.support.noMessages}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-end text-[10px] text-muted-foreground">
                {formatDateTime(last?.createdAt ?? item.updatedAt, locale)}
              </p>
            </button>
          );
        })}
      </aside>

      <div className="min-w-0 lg:col-span-2">
        <div className="flex h-[60vh] min-h-96 flex-col overflow-hidden rounded-2xl border border-border bg-surface-elevated shadow-[var(--shadow-card)]">
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <MessageCircle className="size-5 shrink-0 text-brand-orange" aria-hidden="true" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-foreground dark:text-white">{customerName}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {selected?.customer?.user?.email ?? t.portal.liveChat}
                </p>
              </div>
            </div>
            {selected?.status && (
              <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">
                {translateKey(t, `statuses.${selected.status}`) ?? selected.status}
              </span>
            )}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {loadingMessages ? (
              <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
                {t.common.loading}
              </p>
            ) : messages.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">{t.support.noMessages}</p>
            ) : (
              messages.map((message) => {
                const isAgent = Boolean(message.sender?.role && message.sender.role !== "CUSTOMER");
                return (
                  <div
                    key={message.id}
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm ${
                      isAgent
                        ? "ms-auto bg-brand-orange text-primary-foreground"
                        : "bg-muted text-foreground"
                    }`}
                  >
                    <p className="mb-1 text-xs font-semibold opacity-80">
                      {message.sender?.name ?? (isAgent ? t.support.reply : customerName)}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{message.body}</p>
                    <p className="mt-1 text-[10px] opacity-70">{formatDateTime(message.createdAt, locale)}</p>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={send} className="flex gap-2 border-t border-border p-3 dark:border-white/10">
            <Input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t.chat.placeholder}
              aria-label={t.chat.placeholder}
              maxLength={2000}
              className="flex-1"
            />
            <Button type="submit" disabled={pending || !input.trim() || !selectedId} size="sm">
              {pending ? t.common.loading : <Send className="size-4" aria-hidden="true" />}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}
