"use client";

import { sendLiveChatMessage, fetchLiveChatMessages } from "@/actions/live-chat";
import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatDate } from "@/lib/format";
import { useEffect, useRef, useState } from "react";
import { LoaderCircle, MessageSquareText, Send, Smile } from "lucide-react";
import { toast } from "sonner";

type Msg = {
  id: string;
  body: string;
  createdAt: Date | string;
  sender?: { name: string | null; role: string | null } | null;
};

const QUICK_EMOJI = ["😊", "👍", "🙏", "✨", "👋"];

export function LiveChat({ sessionId, initialMessages }: { sessionId: string; initialMessages: Msg[] }) {
  const { t, locale } = useLanguage();
  const [messages, setMessages] = useState<Msg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    let inFlight = false;

    const poll = async () => {
      if (document.hidden) return;
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await fetchLiveChatMessages(sessionId);
        if (active && result.ok) setMessages(result.messages as Msg[]);
      } catch {
        // A failed poll must not interrupt this user or any other session.
      } finally {
        inFlight = false;
      }
    };

    const interval = setInterval(() => void poll(), 4000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function send() {
    const body = input.trim();
    if (!body || pending) return;
    setInput("");
    setEmojiOpen(false);
    setPending(true);
    try {
      const result = await sendLiveChatMessage(sessionId, body);
      if (result.ok) {
        const refreshed = await fetchLiveChatMessages(sessionId);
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

  return (
    <section
      className="flex h-[min(72vh,44rem)] min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-border bg-surface-elevated shadow-[var(--shadow-card)]"
      aria-label={t.portal.liveChat}
    >
      <header className="flex items-center gap-3 border-b border-border bg-surface px-4 py-3.5">
        <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-[#F79432]">
          <MessageSquareText className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">{t.portal.liveChat}</p>
          <p className="text-xs text-muted-foreground">{t.chat.assistantSubtitle}</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-2.5 py-1 text-[11px] font-medium text-success">
          <span className="size-1.5 rounded-full bg-success" aria-hidden="true" />
          {t.common.active}
        </span>
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto bg-background/40 px-3 py-4 sm:px-5" aria-live="polite" aria-relevant="additions">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <MessageSquareText className="size-8 text-[#F79432]/60" aria-hidden="true" />
            <p className="text-sm text-muted-foreground">{t.portal.noSessions}</p>
          </div>
        ) : (
          messages.map((message) => {
            const isAgent = Boolean(message.sender?.role && message.sender.role !== "CUSTOMER");
            return (
              <article
                key={message.id}
                className={`message-enter flex w-full ${isAgent ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl border px-3.5 py-2.5 text-sm shadow-sm sm:max-w-[75%] ${
                    isAgent
                      ? "border-border bg-message-in text-foreground rounded-start-md"
                      : "border-primary/20 bg-message-out text-foreground rounded-end-md"
                  }`}
                >
                  <p className="mb-1 text-[11px] font-semibold text-[#F79432]">
                    {message.sender?.name ?? (isAgent ? t.common.agent : t.portal.profile)}
                  </p>
                  <p className="whitespace-pre-wrap break-words leading-6">{message.body}</p>
                  <p className="mt-1.5 text-[10px] text-muted-foreground">{formatDate(message.createdAt, locale)}</p>
                </div>
              </article>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      <form
        className="relative flex items-end gap-2 border-t border-border bg-composer p-3"
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        {emojiOpen && (
          <div className="absolute bottom-full start-3 z-10 mb-2 flex gap-1 rounded-xl border border-border bg-popover p-2 shadow-lg">
            {QUICK_EMOJI.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  setInput((value) => `${value}${emoji}`);
                  setEmojiOpen(false);
                }}
                className="grid size-8 place-items-center rounded-lg text-lg transition-colors hover:bg-muted"
                aria-label={emoji}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={() => setEmojiOpen((value) => !value)}
          className="grid size-9 shrink-0 place-items-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-[#F79432]"
          aria-label={t.chat.placeholder}
          aria-expanded={emojiOpen}
        >
          <Smile className="size-4" aria-hidden="true" />
        </button>
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              void send();
            }
          }}
          placeholder={t.chat.placeholder}
          aria-label={t.chat.placeholder}
          maxLength={2000}
          rows={1}
          className="max-h-28 min-h-9 flex-1 resize-none rounded-xl border-border bg-background"
        />
        <Button
          type="submit"
          disabled={pending || !input.trim()}
          size="icon-lg"
          className="size-9 shrink-0 rounded-xl bg-primary text-primary-foreground hover:brightness-110"
          aria-label={t.chat.send}
        >
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
        </Button>
      </form>
    </section>
  );
}
