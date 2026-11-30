import "server-only";

import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { fail, ok, type Result } from "@/lib/action-result";

export type SerializableTx = Prisma.TransactionClient;

export type SerializableResult<T = undefined> = Result<T>;

export type SerializableOptions<T> = {
  /** Number of retries after the first serialization failure (default: 3). */
  retries?: number;
  /** Map domain-specific thrown markers (for example authorization errors) to error keys. */
  mapError?: (error: unknown) => string | null | undefined;
  /** Detect a failure value returned by `work` instead of thrown. */
  mapResult?: (value: T) => string | null | undefined;
};

const DEFAULT_RETRIES = 3;

/**
 * Mirrors the serialization/deadlock detection used by the admin actions.
 * Prisma uses P2034 for write conflicts and P2031 for transaction timeouts;
 * some drivers only surface the condition in the message.
 */
export function isSerializationFailure(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const code = (error as { code?: unknown }).code;
  if (code === "P2034" || code === "P2031") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /serialization|deadlock|could not serialize|write conflict/i.test(message);
}

/**
 * Run `work` in a Serializable transaction with bounded retries.
 *
 * Callers keep their own authorization checks inside `work`; pass `mapError` to
 * translate thrown sentinel errors into the existing `{ ok: false, errorKey }`
 * shape. A business failure returned by `work` can be surfaced with
 * `mapResult` so it is not wrapped as a successful transaction result.
 */
export async function inSerializableTransaction<T>(
  work: (tx: SerializableTx) => Promise<T>,
  options: SerializableOptions<T> = {},
): Promise<SerializableResult<T>> {
  const retries = Math.max(0, Math.floor(options.retries ?? DEFAULT_RETRIES));

  for (let attempt = 0; ; attempt += 1) {
    try {
      const value = await prisma.$transaction(work, { isolationLevel: "Serializable" });
      const mapped = options.mapResult?.(value);
      if (mapped) return fail(mapped);
      return ok(value);
    } catch (error) {
      const mapped = options.mapError?.(error);
      if (mapped) return fail(mapped);
      if (isSerializationFailure(error) && attempt < retries) continue;
      return fail("common.error");
    }
  }
}
