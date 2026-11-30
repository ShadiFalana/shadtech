import { describe, expect, it } from "vitest";
import ar from "@/i18n/ar.json";
import en from "@/i18n/en.json";

type JsonRecord = Record<string, unknown>;

function leafKeys(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) return [prefix];
  return Object.entries(value as JsonRecord).flatMap(([key, child]) =>
    leafKeys(child, prefix ? `${prefix}.${key}` : key),
  );
}

/**
 * Walk the object tree directly. Dictionary keys may themselves contain dots
 * (for example `permissions.tickets.view`), so splitting a dotted path would
 * produce false empty-value reports.
 */
function emptyKeys(value: unknown, prefix = ""): string[] {
  if (value === null || value === undefined) return [prefix];
  if (typeof value === "string") return value.trim() === "" ? [prefix] : [];
  if (Array.isArray(value)) {
    return value.flatMap((child, index) =>
      emptyKeys(child, prefix ? `${prefix}.${index}` : String(index)),
    );
  }
  if (typeof value === "object") {
    return Object.entries(value as JsonRecord).flatMap(([key, child]) =>
      emptyKeys(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [];
}

const enKeys = leafKeys(en);
const arKeys = leafKeys(ar);

describe("i18n locale files", () => {
  it("contains translation keys", () => {
    expect(enKeys.length).toBeGreaterThan(0);
    expect(arKeys.length).toBeGreaterThan(0);
  });

  it("has identical leaf key sets in en.json and ar.json", () => {
    expect(new Set(enKeys)).toEqual(new Set(arKeys));
  });

  it("has no empty values in either locale", () => {
    expect(emptyKeys(en)).toEqual([]);
    expect(emptyKeys(ar)).toEqual([]);
  });
});
