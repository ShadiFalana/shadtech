"use client";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Check, Copy, MessageCircle, RotateCcw, Sparkles, Square, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

type Msg = { role: "user" | "assistant"; content: string };

/** Inline assistant mark — the shared ShadTech mark. */
function AssistantMark({ className = "size-9" }: { className?: string }) {
  return (
    <span className={`grid shrink-0 place-items-center rounded-xl brand-gradient text-white ${className}`} aria-hidden="true">
      <svg viewBox="0 0 64 64" className="size-5 fill-none">
        <path
          d="M23 21 C20.5 15.5 26.5 15.5 29 21 L29 29 C26.5 34.5 20.5 34.5 23 29 Z"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

function ResponseBody({ content }: { content: string }) {
  // The backend returns plain text; fence-aware rendering keeps occasional
  // code blocks readable without adding a markdown dependency.
  const segments = content.split("```");
  return (
    <>
      {segments.map((segment, index) =>
        index % 2 === 1 ? (
          <pre
            key={index}
            className="my-2 overflow-x-auto rounded-lg bg-background/70 p-2 font-mono text-xs leading-5 text-foreground"
          >
            <code>{segment.replace(/^\w+\n/, "")}</code>
          </pre>
        ) : (
          <span key={index} className="whitespace-pre-wrap break-words">{segment}</span>
        ),
      )}
    </>
  );
}

export function SupportChat() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const suggestions = [t.chat.suggestion1, t.chat.suggestion2, t.chat.suggestion3];

  async function run(history: Msg[], content: string) {
    const next = [...history, { role: "user" as const, content }];
    setMessages(next);
    setInput("");
    setPending(true);
    setError("");

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
        signal: controller.signal,
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        setError(
          response.status === 503
            ? t.chat.unavailable
            : response.status === 403
              ? t.chat.publicDisabled
              : response.status === 429
                ? t.forms.rateLimitError
                : response.status === 400
                  ? t.forms.validationError
                  : t.chat.replyError,
        );
        return;
      }
      setMessages([...next, { role: "assistant", content: data?.reply ?? t.chat.replyError }]);
    } catch (caught) {
      if ((caught as Error).name !== "AbortError") setError(t.chat.connectionError);
    } finally {
      abortRef.current = null;
      setPending(false);
    }
  }

  function stop() {
    abortRef.current?.abort();
  }

  function regenerate() {
    if (pending) return;
    const lastUserIndex = messages.findLastIndex((message) => message.role === "user");
    if (lastUserIndex < 0) return;
    const question = messages[lastUserIndex]?.content ?? "";
    void run(messages.slice(0, lastUserIndex), question);
  }

  async function copy(content: string, index: number) {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedIndex(index);
      window.setTimeout(() => setCopiedIndex(null), 1500);
    } catch {
      toast.error(t.common.error);
    }
  }

  return (
    <div className="fixed bottom-2 z-50 end-4">
      {open && (
        <section
          className="mb-3 flex h-[min(70vh,30rem)] w-[min(100vw-2rem,23rem)] flex-col overflow-hidden rounded-2xl border border-border bg-surface-elevated shadow-[var(--shadow-lift)]"
          aria-label={t.support.aiAssistant}
        >
          <header className="flex items-center gap-3 brand-gradient px-4 py-3 text-white">
            <AssistantMark className="size-9 bg-white/15 ring-1 ring-white/25" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{t.chat.assistantName}</p>
              <p className="truncate text-[11px] text-white/80">{t.chat.assistantSubtitle}</p>
            </div>
            <button
              type="button"
              onClick={() => setMessages([])}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-white/90 transition-colors hover:bg-white/15"
              aria-label={t.chat.clear}
            >
              {t.chat.clear}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid size-7 place-items-center rounded-lg transition-colors hover:bg-white/15"
              aria-label={t.common.close}
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto bg-background/40 p-3 text-sm" aria-live="polite" aria-busy={pending}>
            {messages.length === 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <AssistantMark className="size-7" />
                  <p className="text-sm font-semibold text-foreground">{t.chat.intro}</p>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">{t.chat.cacheNotice}</p>
                <div className="space-y-1.5 pt-1">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      disabled={pending}
                      onClick={() => void run(messages, suggestion)}
                      className="block w-full rounded-xl border border-border bg-surface-elevated px-3 py-2 text-start text-xs text-foreground transition-colors hover:border-primary/50 hover:bg-ai-surface disabled:opacity-50"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`message-enter flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`group relative max-w-[92%] rounded-2xl border px-3 py-2 text-sm leading-6 ${
                    message.role === "user"
                      ? "border-primary/20 bg-message-out text-foreground rounded-end-md"
                      : "border-border bg-ai-surface text-foreground rounded-start-md"
                  }`}
                >
                  {message.role === "assistant" && (
                    <p className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold text-primary">
                      <Sparkles className="size-3" aria-hidden="true" /> {t.chat.assistantName}
                    </p>
                  )}
                  <ResponseBody content={message.content} />
                  {message.role === "assistant" && (
                    <button
                      type="button"
                      onClick={() => void copy(message.content, index)}
                      className="mt-1.5 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-[11px] text-muted-foreground transition-colors hover:text-primary"
                      aria-label={t.common.save}
                    >
                      {copiedIndex === index ? <Check className="size-3" /> : <Copy className="size-3" />}
                      {copiedIndex === index ? t.common.success : t.common.save}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {pending && (
              <div className="flex items-center gap-2 rounded-2xl border border-border bg-ai-surface px-3 py-2 text-xs text-muted-foreground" role="status">
                <AssistantMark className="size-6" />
                <span>{t.chat.thinking}</span>
                <span className="ms-auto flex gap-1" aria-hidden="true">
                  <span className="typing-dot size-1.5 rounded-full bg-primary" />
                  <span className="typing-dot size-1.5 rounded-full bg-[#FFB15C]" />
                  <span className="typing-dot size-1.5 rounded-full bg-primary" />
                </span>
              </div>
            )}
            {error && <p role="alert" className="rounded-lg bg-destructive/10 p-2 text-xs text-destructive">{error}</p>}
          </div>

          <div className="flex items-center gap-1 border-t border-border bg-composer px-2 py-1.5">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={regenerate}
                disabled={pending}
                className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-primary disabled:opacity-40"
                aria-label={t.common.refresh}
                title={t.common.refresh}
              >
                <RotateCcw className="size-4" aria-hidden="true" />
              </button>
            )}
            <form
              className="flex flex-1 items-end gap-1"
              onSubmit={(event) => {
                event.preventDefault();
                void run(messages, input);
              }}
            >
              <Textarea
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void run(messages, input);
                  }
                }}
                maxLength={4000}
                rows={1}
                placeholder={t.chat.placeholder}
                aria-label={t.chat.placeholder}
                className="max-h-24 min-h-9 flex-1 resize-none rounded-xl border-border bg-background"
              />
              {pending ? (
                <Button
                  type="button"
                  size="icon-lg"
                  onClick={stop}
                  className="size-9 shrink-0 rounded-xl bg-[#24272d] text-white hover:brightness-125"
                  aria-label={t.common.close}
                >
                  <Square className="size-3.5 fill-current" aria-hidden="true" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  size="icon-lg"
                  disabled={!input.trim()}
                  className="size-9 shrink-0 rounded-xl bg-primary text-primary-foreground hover:brightness-110"
                  aria-label={t.chat.send}
                >
                  <MessageCircle className="size-4" aria-hidden="true" />
                </Button>
              )}
            </form>
          </div>
        </section>
      )}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="grid size-14 place-items-center rounded-full brand-gradient text-white shadow-[0_18px_40px_-16px_rgba(247,148,50,0.9)] transition-transform hover:scale-105 focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={open ? t.common.close : t.chat.open}
        aria-expanded={open}
      >
        {open ? <X className="size-5" aria-hidden="true" /> : <Sparkles className="size-5" aria-hidden="true" />}
      </button>
    </div>
  );
}
