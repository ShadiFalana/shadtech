/**
 * Multi-user isolation regression guard.
 *
 * Run with:
 *   npm run test:multi-user -w platform
 *
 * Read-only: this test reads source files only. It does not build, start a
 * server, open a browser, or change any database row.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

function source(relativePath: string): string {
  const absolute = path.resolve(__dirname, relativePath);
  assert.ok(existsSync(absolute), `Missing source file: ${relativePath}`);
  return readFileSync(absolute, "utf8");
}

let passed = 0;

function check(name: string, fn: () => void): void {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

const helper = source("../../lib/client-user-store.ts");
const hook = source("../../lib/client-user-state.ts");

check("browser state keys are scoped by the authenticated user id", () => {
  assert.ok(hook.includes('from "@/lib/client-user-store"'), "the hook must use the shared per-user store");
  assert.ok(helper.includes("function scopedStorageKey"), "the store must derive a scoped storage key");
  assert.ok(
    helper.includes('return `${prefix}:${userId || "guest"}`;'),
    "storage keys must include the user id, with a guest fallback",
  );
});

check("storage events from other users are ignored", () => {
  assert.ok(
    helper.includes("event.key !== storageKey"),
    "a storage event for another user's key must not update this user's snapshot",
  );
});

const perUserComponents: Array<[string, string]> = [
  ["../../components/search/search-experience.tsx", "recent searches"],
  ["../../components/portal/new-ticket-form.tsx", "new-ticket draft"],
  ["../../components/layout/dashboard-shell.tsx", "sidebar preference"],
];

const legacyState = [
  "cachedRecent",
  "recentListeners",
  "RECENT_KEY",
  "cachedDraft",
  "draftListeners",
  "draftKey",
  "cachedCollapsed",
  "collapsedListeners",
  "collapsedKey",
];

for (const [file, label] of perUserComponents) {
  const src = source(file);

  check(`${label} is stored per user`, () => {
    assert.ok(src.includes("usePerUserStoredState"), `${label} must use the per-user store`);
    assert.ok(
      src.includes("userId") || src.includes("user?.id"),
      `${label} must pass the server-provided user id`,
    );
    assert.ok(!src.includes("useSession("), `${label} must not fetch the session again on the client`);
  });

  check(`${label} has no shared global cache`, () => {
    for (const legacy of legacyState) {
      assert.ok(!src.includes(legacy), `${label} still references legacy global state: ${legacy}`);
    }
  });
}

const pollers: Array<[string, string]> = [
  ["../../components/portal/live-chat.tsx", "customer live chat"],
  ["../../components/support/live-chat-support.tsx", "agent live chat"],
];

for (const [file, label] of pollers) {
  const src = source(file);
  check(`${label} polling cannot block other users`, () => {
    assert.ok(src.includes("inFlight"), `${label} must guard against overlapping polls`);
    assert.ok(src.includes("active = false"), `${label} must stop updating after unmount`);
    assert.ok(src.includes("clearInterval(interval)"), `${label} must clear its interval`);
    assert.ok(src.includes("document.hidden"), `${label} must pause polling in background tabs`);
  });
}

console.log(`\n${passed} multi-user isolation source checks passed`);
