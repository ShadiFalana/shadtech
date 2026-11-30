/**
 * Storage engine behind `usePerUserStoredState`.
 *
 * Kept separate from the React hook so the isolation rules can be tested in
 * Node with a fake `window` (no browser or database required).
 */

export type Listener = () => void;
export type StorageKind = "local" | "session";

type InstalledStore = {
  kind: StorageKind;
  handler: (event: StorageEvent) => void;
};

const snapshots = new Map<string, unknown>();
const listeners = new Map<string, Set<Listener>>();
const installed = new Map<string, InstalledStore>();

function storageFor(kind: StorageKind): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export function stateKey(kind: StorageKind, storageKey: string): string {
  return `${kind}|${storageKey}`;
}

export function scopedStorageKey(prefix: string, userId: string | null | undefined): string {
  return `${prefix}:${userId || "guest"}`;
}

export function readValue<T>(
  key: string,
  storageKey: string,
  kind: StorageKind,
  fallback: T,
  parse: (raw: string) => T,
): T {
  if (snapshots.has(key)) return snapshots.get(key) as T;

  let value = fallback;
  const storage = storageFor(kind);
  if (storage) {
    try {
      const raw = storage.getItem(storageKey);
      if (raw !== null) value = parse(raw);
    } catch {
      // A malformed or unavailable store falls back to a safe empty value.
    }
  }

  snapshots.set(key, value);
  return value;
}

/** Re-read storage after a same-user change in another tab. */
export function refreshValue<T>(
  key: string,
  storageKey: string,
  kind: StorageKind,
  fallback: T,
  parse: (raw: string) => T,
): T {
  snapshots.delete(key);
  return readValue(key, storageKey, kind, fallback, parse);
}

function notify(key: string): void {
  listeners.get(key)?.forEach((listener) => listener());
}

export function subscribeToKey<T>(
  key: string,
  storageKey: string,
  kind: StorageKind,
  fallback: T,
  parse: (raw: string) => T,
  listener: Listener,
): () => void {
  let subscribers = listeners.get(key);
  if (!subscribers) {
    subscribers = new Set<Listener>();
    listeners.set(key, subscribers);
  }
  subscribers.add(listener);

  if (!installed.has(key) && typeof window !== "undefined") {
    const storage = storageFor(kind);
    if (storage) {
      const handler = (event: StorageEvent) => {
        if (event.storageArea !== storage) return;
        if (event.key !== null && event.key !== storageKey) return;
        refreshValue(key, storageKey, kind, fallback, parse);
        notify(key);
      };
      window.addEventListener("storage", handler);
      installed.set(key, { kind, handler });
    }
  }

  return () => {
    subscribers?.delete(listener);
    if (subscribers && subscribers.size === 0) {
      listeners.delete(key);
      const current = installed.get(key);
      if (current && typeof window !== "undefined") {
        window.removeEventListener("storage", current.handler);
        installed.delete(key);
      }
    }
  };
}

export function writeValue<T>(
  key: string,
  storageKey: string,
  kind: StorageKind,
  fallback: T,
  value: T | null,
): void {
  const next = value === null ? fallback : value;
  snapshots.set(key, next);

  const storage = storageFor(kind);
  if (storage) {
    try {
      if (value === null) storage.removeItem(storageKey);
      else storage.setItem(storageKey, JSON.stringify(value));
    } catch {
      // Storage is optional; the in-memory value still updates this tab.
    }
  }

  notify(key);
}
