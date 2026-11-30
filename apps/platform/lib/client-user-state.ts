"use client";

import { useCallback, useSyncExternalStore } from "react";
import {
  readValue,
  scopedStorageKey,
  stateKey,
  subscribeToKey,
  writeValue,
  type Listener,
  type StorageKind,
} from "@/lib/client-user-store";

/**
 * Per-user browser state. The storage key includes the authenticated user id,
 * so switching accounts in the same browser cannot reuse another account's
 * drafts, recent searches, or layout preferences.
 */
export function usePerUserStoredState<T>(
  prefix: string,
  userId: string | null | undefined,
  fallback: T,
  parse: (raw: string) => T,
  kind: StorageKind = "local",
): readonly [T, (value: T | null) => void] {
  const storageKey = scopedStorageKey(prefix, userId);
  const key = stateKey(kind, storageKey);

  const subscribe = useCallback(
    (listener: Listener) => subscribeToKey(key, storageKey, kind, fallback, parse, listener),
    [key, storageKey, kind, fallback, parse],
  );
  const getSnapshot = useCallback(
    () => readValue(key, storageKey, kind, fallback, parse),
    [key, storageKey, kind, fallback, parse],
  );
  const getServerSnapshot = useCallback(() => fallback, [fallback]);
  const setValue = useCallback(
    (value: T | null) => writeValue(key, storageKey, kind, fallback, value),
    [key, storageKey, kind, fallback],
  );

  return [useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot), setValue] as const;
}
