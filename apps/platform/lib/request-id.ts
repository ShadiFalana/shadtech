import "server-only";

import { randomUUID } from "node:crypto";
import { headers as nextHeaders } from "next/headers";

export const REQUEST_ID_HEADER = "x-request-id";

const MAX_LENGTH = 128;
const REQUEST_ID_PATTERN = /^[A-Za-z0-9._:-]+$/;

type HeaderSource =
  | Headers
  | Record<string, string | string[] | undefined>
  | Array<[string, string]>
  | null
  | undefined;

function readHeader(input: HeaderSource): string | null {
  if (!input) return null;

  if (typeof (input as Headers).get === "function") {
    return (input as Headers).get(REQUEST_ID_HEADER);
  }

  if (Array.isArray(input)) {
    const match = input.find(([name]) => name.toLowerCase() === REQUEST_ID_HEADER);
    return match?.[1] ?? null;
  }

  for (const [name, value] of Object.entries(input as Record<string, string | string[] | undefined>)) {
    if (name.toLowerCase() !== REQUEST_ID_HEADER) continue;
    return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
  }
  return null;
}

/** Accept only short, printable identifiers so headers cannot inject log lines. */
export function isValidRequestId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_LENGTH &&
    REQUEST_ID_PATTERN.test(value)
  );
}

export function createRequestId(): string {
  return randomUUID();
}

/** Read a validated incoming request id, or `null` when absent/malformed. */
export function readRequestId(input?: HeaderSource): string | null {
  const value = readHeader(input)?.trim();
  return isValidRequestId(value) ? value : null;
}

/** Reuse a trusted incoming id when present; otherwise create a new one. */
export function getOrCreateRequestId(input?: HeaderSource): string {
  return readRequestId(input) ?? createRequestId();
}

/** Convenience helpers for code that does not already hold the request headers. */
export async function readRequestIdFromHeaders(): Promise<string | null> {
  return readRequestId(await nextHeaders());
}

export async function getRequestId(): Promise<string> {
  return getOrCreateRequestId(await nextHeaders());
}
