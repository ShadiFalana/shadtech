import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  checkRateLimit,
  setRateLimitStore,
  type RateLimitOptions,
} from "@/lib/rate-limit";

const OPTIONS: RateLimitOptions = { limit: 2, windowMs: 60_000 };

function uniqueKey() {
  return `unit:${randomUUID()}`;
}

describe("checkRateLimit", () => {
  beforeEach(() => {
    setRateLimitStore(null);
  });

  it("allows requests within the limit and counts down remaining slots", async () => {
    const key = uniqueKey();

    const first = await checkRateLimit(key, OPTIONS);
    expect(first.allowed).toBe(true);
    expect(first.remaining).toBe(1);

    const second = await checkRateLimit(key, OPTIONS);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(0);
  });

  it("blocks requests once the limit is exhausted", async () => {
    const key = uniqueKey();
    await checkRateLimit(key, OPTIONS);
    await checkRateLimit(key, OPTIONS);

    const blocked = await checkRateLimit(key, OPTIONS);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
  });

  it("keeps unique keys in independent buckets", async () => {
    const first = uniqueKey();
    const second = uniqueKey();
    await checkRateLimit(first, OPTIONS);
    await checkRateLimit(first, OPTIONS);

    expect((await checkRateLimit(first, OPTIONS)).allowed).toBe(false);
    expect((await checkRateLimit(second, OPTIONS)).allowed).toBe(true);
  });
});
