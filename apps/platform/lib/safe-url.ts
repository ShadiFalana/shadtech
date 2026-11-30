/**
 * Only absolute http(s) links may be rendered as clickable external URLs.
 *
 * `z.string().url()` accepts `javascript:` and `data:` schemes, so every URL
 * that is stored from user input and later rendered as an `href` must pass
 * this guard (defence in depth for rows written before validation existed).
 */
export function safeExternalUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}
