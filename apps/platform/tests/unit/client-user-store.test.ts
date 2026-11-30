import { afterEach, describe, expect, it, vi } from "vitest";
import {
  readValue,
  refreshValue,
  scopedStorageKey,
  stateKey,
  subscribeToKey,
  writeValue,
} from "@/lib/client-user-store";

class FakeStorage implements Storage {
  private readonly data = new Map<string, string>();

  get length(): number {
    return this.data.size;
  }

  clear(): void {
    this.data.clear();
  }

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }

  setItem(key: string, value: string): void {
    this.data.set(key, String(value));
  }
}

type StorageEventInput = { storageArea: Storage; key: string | null };

type FakeWindow = {
  localStorage: FakeStorage;
  sessionStorage: FakeStorage;
  listenerCount: () => number;
  emitStorage: (event: StorageEventInput) => void;
};

function installFakeWindow(): FakeWindow {
  const localStorage = new FakeStorage();
  const sessionStorage = new FakeStorage();
  const handlers = new Set<(event: StorageEvent) => void>();

  const fakeWindow = {
    localStorage,
    sessionStorage,
    addEventListener(type: string, handler: EventListenerOrEventListenerObject) {
      if (type === "storage") handlers.add(handler as (event: StorageEvent) => void);
    },
    removeEventListener(type: string, handler: EventListenerOrEventListenerObject) {
      if (type === "storage") handlers.delete(handler as (event: StorageEvent) => void);
    },
  };

  vi.stubGlobal("window", fakeWindow);

  return {
    localStorage,
    sessionStorage,
    listenerCount: () => handlers.size,
    emitStorage: ({ storageArea, key }: StorageEventInput) => {
      for (const handler of handlers) handler({ storageArea, key } as StorageEvent);
    },
  };
}

const fallback: string[] = [];
const parseStrings = (raw: string): string[] => JSON.parse(raw) as string[];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("per-user browser store", () => {
  it("keeps two signed-in users in separate keys and storage slots", () => {
    const fake = installFakeWindow();
    const prefix = "test-isolation-users";
    const keyA = scopedStorageKey(prefix, "user-a");
    const keyB = scopedStorageKey(prefix, "user-b");

    expect(keyA).not.toBe(keyB);

    writeValue(stateKey("local", keyA), keyA, "local", fallback, ["secret-a"]);
    expect(readValue(stateKey("local", keyA), keyA, "local", fallback, parseStrings)).toEqual(["secret-a"]);
    expect(readValue(stateKey("local", keyB), keyB, "local", fallback, parseStrings)).toEqual([]);
    expect(fake.localStorage.getItem(keyA)).toBe('["secret-a"]');
    expect(fake.localStorage.getItem(keyB)).toBeNull();
  });

  it("isolates guest state from every authenticated user", () => {
    installFakeWindow();
    const prefix = "test-isolation-guest";
    const guestKey = scopedStorageKey(prefix, undefined);
    const nullKey = scopedStorageKey(prefix, null);
    const userKey = scopedStorageKey(prefix, "user-1");

    expect(guestKey).toBe(`${prefix}:guest`);
    expect(nullKey).toBe(guestKey);
    expect(userKey).not.toBe(guestKey);

    writeValue(stateKey("session", guestKey), guestKey, "session", fallback, ["guest-draft"]);
    expect(readValue(stateKey("session", guestKey), guestKey, "session", fallback, parseStrings)).toEqual([
      "guest-draft",
    ]);
    expect(readValue(stateKey("session", userKey), userKey, "session", fallback, parseStrings)).toEqual([]);
  });

  it("ignores another user's storage event and applies the matching user's event", () => {
    const fake = installFakeWindow();
    const prefix = "test-isolation-events";
    const keyA = scopedStorageKey(prefix, "user-a");
    const keyB = scopedStorageKey(prefix, "user-b");
    const stateA = stateKey("local", keyA);

    writeValue(stateA, keyA, "local", fallback, ["a-original"]);
    readValue(stateKey("local", keyB), keyB, "local", fallback, parseStrings);

    let notifications = 0;
    const unsubscribe = subscribeToKey(stateA, keyA, "local", fallback, parseStrings, () => {
      notifications += 1;
    });

    fake.localStorage.setItem(keyB, '["b-other-tab"]');
    fake.emitStorage({ storageArea: fake.localStorage, key: keyB });
    expect(notifications).toBe(0);
    expect(readValue(stateA, keyA, "local", fallback, parseStrings)).toEqual(["a-original"]);

    fake.localStorage.setItem(keyA, '["a-new"]');
    fake.emitStorage({ storageArea: fake.localStorage, key: keyA });
    expect(notifications).toBe(1);
    expect(refreshValue(stateA, keyA, "local", fallback, parseStrings)).toEqual(["a-new"]);

    unsubscribe();
    expect(fake.listenerCount()).toBe(0);
  });

  it("restores the fallback and removes the stored value when cleared", () => {
    const fake = installFakeWindow();
    const prefix = "test-isolation-clear";
    const storageKey = scopedStorageKey(prefix, "user-a");
    const key = stateKey("local", storageKey);

    writeValue(key, storageKey, "local", fallback, ["keep"]);
    writeValue(key, storageKey, "local", fallback, null);

    expect(fake.localStorage.getItem(storageKey)).toBeNull();
    expect(readValue(key, storageKey, "local", fallback, parseStrings)).toEqual([]);
  });

  it("falls back safely on malformed stored data", () => {
    const fake = installFakeWindow();
    const prefix = "test-isolation-malformed";
    const storageKey = scopedStorageKey(prefix, "user-a");
    fake.localStorage.setItem(storageKey, "{not json");

    expect(readValue(stateKey("local", storageKey), storageKey, "local", fallback, parseStrings)).toEqual([]);
  });

  it("keeps local and session storage separate for the same user", () => {
    const fake = installFakeWindow();
    const prefix = "test-isolation-kinds";
    const storageKey = scopedStorageKey(prefix, "user-a");

    writeValue(stateKey("local", storageKey), storageKey, "local", fallback, ["local-only"]);

    expect(readValue(stateKey("session", storageKey), storageKey, "session", fallback, parseStrings)).toEqual([]);
    expect(fake.sessionStorage.getItem(storageKey)).toBeNull();
  });
});
