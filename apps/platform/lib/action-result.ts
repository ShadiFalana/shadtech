/**
 * Shared result shapes for server actions.
 *
 * The helpers preserve the shapes already returned by the admin actions:
 * `{ ok: false, errorKey }` for failures and `{ ok: true, errorKey }` (or
 * plain `{ ok: true }`) for successes. Translation keys stay as keys so the
 * client can resolve them with the active dictionary.
 */

export type ResultErrorKey = string;

export type Ok<T = undefined> = {
  ok: true;
  errorKey?: ResultErrorKey;
  data?: T;
};

export type Fail<E extends ResultErrorKey = ResultErrorKey> = {
  ok: false;
  errorKey: E;
};

export type Result<T = undefined, E extends ResultErrorKey = ResultErrorKey> = Ok<T> | Fail<E>;

/** Alias matching the naming used by the super-admin actions. */
export type ActionResult<T = undefined, E extends ResultErrorKey = ResultErrorKey> = Result<T, E>;

/** Build a successful result, carrying the default success key. */
export function ok<T = undefined>(data?: T): Ok<T> {
  return data === undefined
    ? { ok: true, errorKey: "common.success" }
    : { ok: true, errorKey: "common.success", data };
}

/** Build a successful result carrying an explicit translation key. */
export function success(
  errorKey: ResultErrorKey = "common.success",
): Ok<undefined> & { errorKey: ResultErrorKey } {
  return { ok: true, errorKey };
}

/** Alias for callers that prefer `okWithKey` over `success`. */
export const okWithKey = success;

/** Build a failure result. The key is intentionally not translated server-side. */
export function fail<E extends ResultErrorKey>(errorKey: E): Fail<E> {
  return { ok: false, errorKey };
}

/** Read an error key from a result, using `fallback` when the result succeeded. */
export function errorKey(
  result: Result<unknown>,
  fallback: ResultErrorKey = "common.error",
): ResultErrorKey {
  return result.ok ? fallback : result.errorKey;
}
