import "server-only";

export type RateLimitOptions = {
  limit: number;
  windowMs: number;
};

export type RateLimitCheck = RateLimitOptions & {
  key: string;
  now: number;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
};

/**
 * Optional shared store (Redis, database, etc.). Implementations must be
 * atomic per key; this helper is only responsible for normalising the result
 * and falling back safely when the store is unavailable.
 */
export interface RateLimitStore {
  check(input: RateLimitCheck): RateLimitResult | Promise<RateLimitResult>;
}

type Entry = { count: number; reset: number };

const MAX_ENTRIES = 10_000;
const entries = new Map<string, Entry>();
let sharedStore: RateLimitStore | null = null;

/** Install a shared store. Pass `null` to return to the in-memory fallback. */
export function setRateLimitStore(store: RateLimitStore | null): void {
  sharedStore = store;
}

function normaliseOptions(options: RateLimitOptions): RateLimitOptions {
  return {
    limit: Math.max(1, Math.floor(Number.isFinite(options.limit) ? options.limit : 1)),
    windowMs: Math.max(1, Math.floor(Number.isFinite(options.windowMs) ? options.windowMs : 1)),
  };
}

function pruneExpired(now: number): void {
  for (const [key, entry] of entries) {
    if (entry.reset < now) entries.delete(key);
  }
}

function ensureCapacity(key: string, now: number): void {
  pruneExpired(now);
  if (entries.has(key)) return;
  while (entries.size >= MAX_ENTRIES) {
    const oldest = entries.keys().next();
    if (oldest.done) return;
    entries.delete(oldest.value);
  }
}

function checkInMemory(key: string, options: RateLimitOptions, now: number): RateLimitResult {
  const { limit, windowMs } = normaliseOptions(options);
  const entry = entries.get(key);

  if (!entry || entry.reset < now) {
    ensureCapacity(key, now);
    entries.set(key, { count: 1, reset: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterMs: 0 };
  }

  if (entry.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.max(0, Math.ceil(entry.reset - now)),
    };
  }

  entry.count += 1;
  return { allowed: true, remaining: Math.max(0, limit - entry.count), retryAfterMs: 0 };
}

/** The fallback store exposed so callers can compose their own stores. */
export const inMemoryRateLimitStore: RateLimitStore = {
  check: ({ key, limit, windowMs, now }) => checkInMemory(key, { limit, windowMs }, now),
};

function normaliseResult(result: RateLimitResult, limit: number): RateLimitResult {
  const allowed = result.allowed === true;
  const remaining = allowed
    ? Math.max(0, Math.min(limit, Math.floor(Number.isFinite(result.remaining) ? result.remaining : 0)))
    : 0;
  const retryAfterMs =
    !allowed && Number.isFinite(result.retryAfterMs)
      ? Math.max(0, Math.ceil(result.retryAfterMs))
      : 0;
  return { allowed, remaining, retryAfterMs };
}

/**
 * Fixed-window limiter with a bounded in-memory fallback.
 *
 * Keys and store errors are deliberately never logged: they can contain
 * client IPs, tokens, or other sensitive values.
 */
export async function checkRateLimit(
  key: string,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const { limit, windowMs } = normaliseOptions(options);
  const now = Date.now();

  if (sharedStore) {
    try {
      const result = await sharedStore.check({ key, limit, windowMs, now });
      return normaliseResult(result, limit);
    } catch {
      // A shared-store outage must not become a user-facing failure. Fall back
      // to the bounded local limiter without emitting key material or errors.
    }
  }

  return checkInMemory(key, { limit, windowMs }, now);
}
