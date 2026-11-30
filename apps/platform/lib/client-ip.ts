import "server-only";

import { z } from "zod";
import { headers as nextHeaders } from "next/headers";

type HeaderInput =
  | Headers
  | Record<string, string | string[] | undefined>
  | Array<[string, string]>
  | null
  | undefined;

function toHeaders(input: HeaderInput): Headers {
  const h = new Headers();
  if (!input) return h;
  if (input instanceof Headers) return new Headers(input);
  if (Array.isArray(input)) {
    for (const [k, v] of input) h.append(k, v);
    return h;
  }
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined) continue;
    if (Array.isArray(v)) for (const item of v) h.append(k, item);
    else h.append(k, v);
  }
  return h;
}

const ipv4Schema = z.ipv4();
const ipv6Schema = z.ipv6();

function isValidIp(ip: string): boolean {
  return ipv4Schema.safeParse(ip).success || ipv6Schema.safeParse(ip).success;
}

function normalizeIp(ip: string): string {
  return ip.trim().toLowerCase();
}

// --- CIDR helpers (mirrors @better-auth/core/utils/ip semantics) ---

function ipToBytes(ip: string): Uint8Array | null {
  if (ipv4Schema.safeParse(ip).success) {
    return Uint8Array.from(ip.split(".").map((o) => Number(o)));
  }
  if (!ipv6Schema.safeParse(ip).success) return null;
  const mapped = extractMappedIpv4(ip);
  if (mapped) return Uint8Array.from(mapped.split(".").map((o) => Number(o)));
  const groups = expandIpv6(ip);
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 8; i++) {
    const group = Number.parseInt(groups[i] ?? "0", 16);
    bytes[i * 2] = (group >> 8) & 255;
    bytes[i * 2 + 1] = group & 255;
  }
  return bytes;
}

function extractMappedIpv4(ipv6: string): string | null {
  const lower = ipv6.toLowerCase();
  if (lower.startsWith("::ffff:")) {
    const part = lower.substring(7);
    if (ipv4Schema.safeParse(part).success) return part;
  }
  return null;
}

function expandIpv6(ipv6: string): string[] {
  if (ipv6.includes("::")) {
    const sides = ipv6.split("::");
    const left = sides[0] ? sides[0].split(":") : [];
    const right = sides[1] ? sides[1].split(":") : [];
    const missing = 8 - left.length - right.length;
    const zeros = Array(Math.max(0, missing)).fill("0000");
    return [...left.map((g) => g.padStart(4, "0")), ...zeros, ...right.map((g) => g.padStart(4, "0"))];
  }
  return ipv6.split(":").map((g) => g.padStart(4, "0"));
}

type Cidr = { bytes: Uint8Array; prefix: number };

function parseCidr(value: string): Cidr | null {
  const slash = value.lastIndexOf("/");
  const ipPart = slash === -1 ? value : value.slice(0, slash);
  const bytes = ipToBytes(ipPart);
  if (!bytes) return null;
  const maxBits = bytes.length * 8;
  if (slash === -1) return { bytes, prefix: maxBits };
  const prefixPart = value.slice(slash + 1);
  if (!/^\d+$/.test(prefixPart)) return null;
  const prefix = Number(prefixPart);
  if (prefix < 0 || prefix > maxBits) return null;
  return { bytes, prefix };
}

function matchesCidr(ipBytes: Uint8Array, net: Cidr): boolean {
  if (ipBytes.length !== net.bytes.length) return false;
  let bits = net.prefix;
  for (let i = 0; i < ipBytes.length && bits > 0; i++) {
    const take = bits >= 8 ? 8 : bits;
    const mask = take === 8 ? 255 : (255 << (8 - take)) & 255;
    if (((ipBytes[i] ?? 0) & mask) !== ((net.bytes[i] ?? 0) & mask)) return false;
    bits -= 8;
  }
  return true;
}

let cachedTrusted: Cidr[] | null = null;
let cachedRaw: string | undefined;
let warnedInvalid = false;

function trustedProxies(): Cidr[] {
  const raw = process.env.TRUSTED_PROXIES;
  if (raw === cachedRaw && cachedTrusted) return cachedTrusted;
  cachedRaw = raw;
  if (!raw || !raw.trim()) {
    cachedTrusted = [];
    return cachedTrusted;
  }
  const entries = raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const parsed: Cidr[] = [];
  const invalid: string[] = [];
  for (const entry of entries) {
    const cidr = parseCidr(entry);
    if (cidr) parsed.push(cidr);
    else invalid.push(entry);
  }
  if (invalid.length > 0 && !warnedInvalid) {
    warnedInvalid = true;
    // Log only the count; raw CIDR values may reveal internal network topology.
    console.warn(
      JSON.stringify({
        event: "client_ip.invalid_trusted_proxies",
        invalidCount: invalid.length,
      }),
    );
  }
  cachedTrusted = parsed;
  return cachedTrusted;
}

/**
 * Resolve a trustworthy client IP from request headers.
 *
 * - With no configured trusted proxies, no forwarded header is trusted
 *   (returns the dev fallback in development, null otherwise).
 * - With trusted proxies configured, walks the X-Forwarded-For chain from the
 *   right, selecting the first untrusted hop. X-Real-IP is honored only when
 *   trusted proxies are configured.
 */
export function resolveClientIp(input?: HeaderInput): string | null {
  const trusted = trustedProxies();
  const h = toHeaders(input ?? undefined);

  if (trusted.length > 0) {
    const forwarded = h.get("x-forwarded-for");
    if (forwarded) {
      const ips = forwarded
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (ips.length > 0) {
        for (let i = ips.length - 1; i >= 0; i--) {
          const candidate = ips[i]!;
          if (!isValidIp(candidate)) return null;
          const bytes = ipToBytes(candidate);
          if (!bytes) return null;
          if (trusted.some((net) => matchesCidr(bytes, net))) continue;
          return normalizeIp(candidate);
        }
        return null; // all hops trusted
      }
    }
    const realIp = h.get("x-real-ip")?.trim();
    if (realIp && isValidIp(realIp)) {
      // Trusted proxies are configured, so the deployment is behind a proxy
      // that sets X-Real-IP; honor it.
      return normalizeIp(realIp);
    }
  }

  // No trusted proxy configured (or none resolvable): do not trust any
  // client-controlled header.
  if (process.env.NODE_ENV !== "production") {
    return "127.0.0.1";
  }
  return null;
}

/**
 * Convenience wrapper that reads headers from next/headers.
 * Server-only.
 */
export async function resolveClientIpFromRequest(): Promise<string | null> {
  const h = await nextHeaders();
  return resolveClientIp(h);
}
