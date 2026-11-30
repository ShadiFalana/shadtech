/**
 * ShadTech service worker.
 *
 * Security rules:
 * - Authenticated surfaces are never written to CacheStorage, even when a
 *   navigation response is served with `Cache-Control: no-store`.
 * - Navigations fall back to the dedicated offline document, never to a cached
 *   page from a previous session (which could belong to another user).
 * - Only successful, explicitly cacheable responses are stored.
 *
 * Bump CACHE_NAME when these rules change so old caches are deleted on activate.
 */
const CACHE_NAME = "shadtech-shell-v3";
const OFFLINE_URL = "/offline";
const SHELL_URLS = [OFFLINE_URL, "/icon.svg"];

const PRIVATE_PREFIXES = [
  "/api",
  "/uploads/avatars",
  "/admin",
  "/dashboard",
  "/support",
  "/super-admin",
  "/profile",
  "/auth",
  "/login",
  "/register",
  "/reset-password",
  "/forgot-password",
  "/two-factor",
];

function isPrivatePath(pathname) {
  return PRIVATE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isCacheable(response) {
  if (!response || !response.ok) return false;
  const cacheControl = (response.headers.get("cache-control") || "").toLowerCase();
  if (
    cacheControl.includes("no-store") ||
    cacheControl.includes("no-cache") ||
    cacheControl.includes("private")
  ) {
    return false;
  }
  if ((response.headers.get("vary") || "").includes("*")) return false;
  return true;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Private surfaces bypass the cache completely, including RSC payloads.
  if (isPrivatePath(url.pathname)) {
    event.respondWith(
      fetch(request).catch(() => caches.match(OFFLINE_URL).then((cached) => cached || Response.error())),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match(OFFLINE_URL).then((cached) => cached || Response.error()),
      ),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (isCacheable(response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || Response.error());
      return cached || network;
    }),
  );
});
