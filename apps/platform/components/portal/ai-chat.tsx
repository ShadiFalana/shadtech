"use client";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { useState } from "react";
import { toast } from "sonner";

type Message = { role: "user" | "assistant"; content: string };

type ConversationSummary = {
  id: string;
  title: string;
  updatedAt: string;
  messageCount: number;
};

export function AiChat({
  initialConversations,
}: {
  initialConversations: ConversationSummary[];
}) {
  const { t, locale } = useLanguage();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [conversationId, setConversationId] = useState<string | undefined>();
  const [conversations, setConversations] = useState<ConversationSummary[]>(
    initialConversations,
  );

  /** Refresh after a write; the initial list already came from the server. */
  async function loadConversations() {
    try {
      const response = await fetch("/api/ai/chat");
      if (!response.ok) {
        setConversations([]);
        return;
      }
      const data = (await response.json()) as {
        conversations?: ConversationSummary[];
      };
      setConversations(
        Array.isArray(data.conversations) ? data.conversations : [],
      );
    } catch {
      setConversations([]);
    }
  }

  async function openConversation(id: string) {
    if (pending || id === conversationId) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch(
        `/api/ai/chat?conversationId=${encodeURIComponent(id)}`,
      );
      if (!response.ok) {
        toast.error(t.errors.aiUnavailable);
        return;
      }
      const data = (await response.json()) as { messages?: Message[] };
      const restored = Array.isArray(data.messages) ? data.messages : [];
      setMessages(restored);
      setConversationId(id);
    } catch {
      toast.error(t.errors.aiUnavailable);
    } finally {
      setPending(false);
    }
  }

  function startNewChat() {
    if (pending) return;
    setMessages([]);
    setInput("");
    setError("");
    setConversationId(undefined);
  }

  async function send(event: React.FormEvent) {
    event.preventDefault();
    const content = input.trim();
    if (!content || pending) return;
    const next: Message[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, conversationId }),
      });
      const data = await response.json();
      if (!response.ok) {
        const message = t.errors.aiUnavailable;
        setError(message);
        toast.error(message);
        return;
      }
      setMessages([...next, { role: "assistant", content: data.reply as string }]);
      if (data.conversationId) setConversationId(data.conversationId as string);
      void loadConversations();
    } catch {
      const message = t.errors.aiUnavailable;
      setError(message);
      toast.error(message);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
      <aside
        aria-label={t.sections.history}
        className="space-y-3 rounded-xl border border-border bg-card p-3"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t.sections.history}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={startNewChat}
            disabled={pending}
          >
            {t.chat.newChat}
          </Button>
        </div>

        {conversations.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t.common.noData}</p>
        ) : (
          <ul className="max-h-80 space-y-1 overflow-y-auto">
            {conversations.map((conversation) => {
              const active = conversation.id === conversationId;
              return (
                <li key={conversation.id}>
                  <button
                    type="button"
                    onClick={() => void openConversation(conversation.id)}
                    aria-current={active ? "true" : undefined}
                    className={`w-full rounded-lg px-2 py-2 text-start text-xs transition-colors hover:bg-muted ${
                      active
                        ? "bg-primary/10 font-semibold text-foreground"
                        : "text-muted-foreground"
                    }`}
                  >
                    <span className="block truncate">
                      {conversation.title || t.chat.assistantName}
                    </span>
                    <span className="block text-[10px] opacity-70">
                      {formatDate(conversation.updatedAt, locale)} ·{" "}
                      {conversation.messageCount}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      <div className="max-w-3xl space-y-3">
        <div
          role="log"
          aria-live="polite"
          aria-relevant="additions"
          aria-label={t.portal.messages}
          aria-busy={pending}
          className="h-96 space-y-3 overflow-y-auto rounded-md border p-3"
        >
          {messages.length === 0 && (
            <p className="text-sm text-muted-foreground">{t.common.noData}</p>
          )}
          {messages.map((message, index) => (
            <div
              key={`${message.role}-${index}-${message.content.slice(0, 12)}`}
              className={`rounded-md p-2 text-sm ${
                message.role === "user"
                  ? "ms-8 bg-primary/10"
                  : "me-8 bg-muted"
              }`}
            >
              <p className="mb-1 text-xs font-semibold">
                {message.role === "user" ? t.common.customer : t.brand.name}
              </p>
              <p className="whitespace-pre-wrap">{message.content}</p>
            </div>
          ))}
          {pending && (
            <p role="status" className="text-sm text-muted-foreground">
              {t.common.loading}
            </p>
          )}
        </div>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <form onSubmit={send} aria-busy={pending} className="flex gap-2">
          <Input
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder={t.forms.message}
            aria-label={t.forms.message}
          />
          <Button type="submit" disabled={pending}>
            {pending ? t.common.loading : t.forms.send}
          </Button>
        </form>
      </div>
    </div>
  );
}
