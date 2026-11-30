/**
 * WEB-01 CSP / inline-style regression guard.
 *
 * Run with:
 *   npx ts-node -P tsconfig.scripts.json --transpile-only scripts/security/web-01-csp.test.ts
 *
 * Read-only: this test reads source files only. It does not build, start a
 * server, open a browser, or change any database row.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

function source(relativePath: string) {
  return readFileSync(path.resolve(__dirname, relativePath), "utf8");
}

let passed = 0;

function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

const proxy = source("../../proxy.ts");
check("style-src separates development unsafe-inline from production nonce", () => {
  const expectedStyleLine = "style-src 'self' ${isDev ? \"'unsafe-inline'\" : `'nonce-${nonce}'`};";
  const oldCombinedLine = "style-src 'self' 'nonce-${nonce}'${isDev ? \" 'unsafe-inline'\" : \"\"};";
  assert.ok(proxy.includes(expectedStyleLine), "proxy.ts must use the documented dev/prod split");
  assert.ok(!proxy.includes(oldCombinedLine), "nonce and unsafe-inline must not be combined");
  assert.match(proxy, /requestHeaders\.set\("x-nonce", nonce\)/);
  assert.match(proxy, /response\.headers\.set\("Content-Security-Policy", cspHeader\)/);
});

const homeView = source("../../components/marketing/home-view.tsx");
check("partner logos and websites are validated and have no inline styles", () => {
  assert.doesNotMatch(homeView, /backgroundImage:\s*`url\(/);
  assert.doesNotMatch(homeView, /style=\{\{/);
  assert.match(homeView, /safeExternalUrl\(partner\.logoUrl\)/);
  assert.match(homeView, /safeExternalUrl\(partner\.website\)/);
  assert.match(homeView, /<img src=\{logoUrl\}/);
});

const globalError = source("../../app/global-error.tsx");
check("global error page uses external CSS classes instead of inline styles", () => {
  assert.doesNotMatch(globalError, /style=\{/);
  assert.match(globalError, /import "\.\/global-error\.css";/);
  assert.match(globalError, /className=\{dark \? "ge-dark" : undefined\}/);
  assert.match(globalError, /dir=\{locale === "ar" \? "rtl" : "ltr"\}/);
  assert.match(globalError, /const text = copy\[locale\];/);
});

check("global error stylesheet exists and covers light, dark and RTL layouts", () => {
  const cssPath = path.resolve(__dirname, "../../app/global-error.css");
  assert.ok(existsSync(cssPath), "global-error.css must exist");
  const css = readFileSync(cssPath, "utf8");
  assert.match(css, /\.ge-page/);
  assert.match(css, /\.ge-dark\.ge-page/);
  assert.match(css, /\.ge-center/);
  assert.match(css, /\.ge-card/);
  assert.match(css, /\.ge-button/);
});

check("HSTS has one explicit opt-in source and is not emitted by Proxy", () => {
  const nextConfig = source("../../next.config.ts");
  assert.match(nextConfig, /process\.env\.HSTS_ENABLED === "true"/);
  assert.match(nextConfig, /Strict-Transport-Security/);
  assert.doesNotMatch(proxy, /Strict-Transport-Security/);
});

console.log(`\n${passed} WEB-01 source checks passed`);
