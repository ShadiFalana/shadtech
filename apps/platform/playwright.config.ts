import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    screenshot: "only-on-failure",
    trace: "off",
  },
  // The dev server is already running; Playwright must not start one.
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
