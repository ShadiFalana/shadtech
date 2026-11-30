import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * Loads apps/platform/.env for standalone scripts when the variable is not
 * already provided by the shell. Values are never logged.
 */
export function loadDatabaseEnv() {
  if (process.env.DATABASE_URL) return;
  const envPath = resolve(__dirname, "../../.env");
  if (!existsSync(envPath)) return;

  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator <= 0) continue;
    const key = trimmed.slice(0, separator).trim();
    const rawValue = trimmed.slice(separator + 1).trim();
    if (process.env[key] !== undefined) continue;
    process.env[key] = rawValue.replace(/^["']|["']$/g, "");
  }
}
