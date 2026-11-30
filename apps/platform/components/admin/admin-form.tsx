"use client";

import { useLanguage } from "@/components/providers/language-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { translateKey } from "@/lib/dictionaries";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

export type AdminFormField = {
  name: string;
  labelKey: string;
  type?: "text" | "number";
  required?: boolean;
  textarea?: boolean;
  checkbox?: boolean;
  min?: number;
  max?: number;
  step?: number;
  defaultValue?: string;
  options?: Array<{ value: string; labelKey?: string; label?: string }>;
};

type ServerAction = (formData: FormData) => Promise<unknown>;
type ActionResult = { ok?: boolean; error?: string; errorKey?: string };

function readResult(value: unknown): ActionResult | null {
  if (!value || typeof value !== "object") return null;
  return value as ActionResult;
}

function InlineError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-xs text-destructive">
      {message}
    </p>
  );
}

/**
 * Shared result handling for the small admin resource forms. Server actions
 * return `{ ok }` with either a localized `errorKey` or a legacy `error`
 * string, so both shapes are surfaced through a toast and inline alert.
 */
function useAdminSubmit() {
  const { t } = useLanguage();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function messageFor(result: ActionResult | null, ok: boolean) {
    if (result?.errorKey) {
      const translated = translateKey(t, result.errorKey);
      if (translated) return translated;
    }
    if (!ok && result?.error) {
      if (result.error === "Invalid input" || result.error === "Invalid assignee") {
        return t.forms.validationError;
      }
      if (result.error === "Not found") return t.errors.notFound;
      return result.error;
    }
    return ok ? t.common.success : t.common.error;
  }

  async function run(action: ServerAction, formData: FormData) {
    setPending(true);
    setError(null);
    try {
      const result = readResult(await action(formData));
      const ok = result?.ok === true;
      const message = messageFor(result, ok);
      if (!ok) {
        setError(message);
        toast.error(message);
        return false;
      }
      toast.success(message);
      router.refresh();
      return true;
    } catch {
      const message = t.common.error;
      setError(message);
      toast.error(message);
      return false;
    } finally {
      setPending(false);
    }
  }

  return { pending, error, run };
}

/**
 * Localized form used by the admin resource pages. All visible labels come
 * from the client dictionary; data values may be passed through
 * `options[].label` (for example a customer or agent name from Prisma).
 */
export function AdminForm({
  action,
  fields,
  submitKey = "forms.create",
  hiddenFields,
}: {
  action: ServerAction;
  fields: AdminFormField[];
  submitKey?: string;
  hiddenFields?: Array<{ name: string; value: string }>;
}) {
  const { t } = useLanguage();
  const { pending, error, run } = useAdminSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(action, new FormData(event.currentTarget));
      }}
      className="max-w-xl space-y-3"
      aria-busy={pending}
    >
      {hiddenFields?.map((field) => (
        <input key={field.name} type="hidden" name={field.name} value={field.value} />
      ))}
      {fields.map((field) => {
        const label = translateKey(t, field.labelKey) ?? field.labelKey;
        if (field.checkbox) {
          return (
            <label key={field.name} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                name={field.name}
                defaultChecked={field.defaultValue === "true"}
                disabled={pending}
              />
              <span>{label}</span>
            </label>
          );
        }
        return (
          <div key={field.name} className="space-y-1.5">
            <Label htmlFor={field.name}>{label}</Label>
            {field.textarea ? (
              <Textarea
                id={field.name}
                name={field.name}
                required={field.required}
                disabled={pending}
                defaultValue={field.defaultValue}
              />
            ) : field.options ? (
              <select
                id={field.name}
                name={field.name}
                required={field.required}
                disabled={pending}
                defaultValue={field.defaultValue}
                className="flex h-9 w-full cursor-pointer rounded-lg border border-input bg-transparent px-2.5 text-sm text-foreground shadow-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30"
              >
                {field.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label ?? (option.labelKey ? translateKey(t, option.labelKey) ?? option.labelKey : option.value)}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                id={field.name}
                name={field.name}
                type={field.type ?? "text"}
                required={field.required}
                disabled={pending}
                min={field.min}
                max={field.max}
                step={field.step}
                defaultValue={field.defaultValue}
              />
            )}
          </div>
        );
      })}
      <Button type="submit" disabled={pending}>
        {pending ? t.forms.submitting : translateKey(t, submitKey) ?? submitKey}
      </Button>
      <InlineError message={error} />
    </form>
  );
}

export function AdminDeleteForm({ action, id }: { action: ServerAction; id: string }) {
  const { t } = useLanguage();
  const { pending, error, run } = useAdminSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!window.confirm(t.superAdmin.confirmDestructive)) return;
        void run(action, new FormData(event.currentTarget));
      }}
      aria-busy={pending}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        {pending ? t.forms.submitting : t.common.delete}
      </Button>
      <InlineError message={error} />
    </form>
  );
}

export function AdminActionForm({
  action,
  id,
  labelKey,
  variant = "outline",
}: {
  action: ServerAction;
  id: string;
  labelKey: string;
  variant?: "outline" | "default" | "secondary";
}) {
  const { t } = useLanguage();
  const { pending, error, run } = useAdminSubmit();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void run(action, new FormData(event.currentTarget));
      }}
      aria-busy={pending}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant={variant} size="sm" disabled={pending}>
        {pending ? t.forms.submitting : translateKey(t, labelKey) ?? labelKey}
      </Button>
      <InlineError message={error} />
    </form>
  );
}
