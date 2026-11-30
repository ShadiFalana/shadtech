import { Badge } from "@/components/ui/badge";
import { getServerDictionary } from "@/lib/server-i18n";

export type BadgeTone = "info" | "red" | "green" | "warning" | "neutral";

type SemanticBadgeProps = {
  variant: "default" | "secondary" | "destructive" | "outline";
  className?: string;
};

const toneStyles: Record<BadgeTone, SemanticBadgeProps> = {
  info: {
    variant: "secondary",
    className: "border-primary/20 bg-primary/10 text-primary",
  },
  red: { variant: "destructive" },
  green: {
    variant: "outline",
    className: "border-success/25 bg-success/10 text-success",
  },
  warning: {
    variant: "outline",
    className: "border-warning/25 bg-warning/10 text-warning",
  },
  neutral: { variant: "outline" },
};

/** Shared visual mapping for semantic statuses and platform state badges. */
export function semanticBadgeProps(tone: BadgeTone): SemanticBadgeProps {
  return toneStyles[tone];
}

const INFO_VALUES = new Set(["OPEN"]);
const RED_VALUES = new Set(["CRITICAL", "OVERDUE", "FAILED", "TERMINATED", "HIGH", "URGENT"]);
const GREEN_VALUES = new Set(["RESOLVED", "PAID", "ACTIVE", "COMPLETED", "SUCCESS"]);
const WARNING_VALUES = new Set(["PENDING", "SUSPENDED"]);

function normalizeStatusValue(value: string | null | undefined): string {
  return value?.trim().toUpperCase().replace(/[\s-]+/g, "_") ?? "";
}

/** Canonical status-to-tone mapping, shared with the super-admin badges. */
export function statusBadgeTone(value: string | null | undefined): BadgeTone {
  const key = normalizeStatusValue(value);
  if (!key) return "neutral";
  if (INFO_VALUES.has(key)) return "info";
  if (RED_VALUES.has(key)) return "red";
  if (GREEN_VALUES.has(key)) return "green";
  if (WARNING_VALUES.has(key) || key.startsWith("WAITING")) return "warning";
  return "neutral";
}

function humanizeStatusValue(value: string): string {
  const spaced = value
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  if (!spaced) return "—";
  if (spaced === spaced.toUpperCase()) {
    return spaced.toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase());
  }
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export async function StatusBadge({
  value,
  kind = "status",
  label,
}: {
  value: string | null | undefined;
  kind?: "status" | "priority";
  /** Optional caller-supplied translated label; takes precedence over dictionary lookup. */
  label?: string;
}) {
  const t = await getServerDictionary();
  const source = kind === "priority" ? t.priorities : t.statuses;
  const key = normalizeStatusValue(value);
  const translated = key
    ? (source as Record<string, string>)[key] ?? humanizeStatusValue(value ?? key)
    : "—";

  return (
    <Badge {...semanticBadgeProps(statusBadgeTone(value))}>{label ?? translated}</Badge>
  );
}
