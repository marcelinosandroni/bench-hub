import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  // 390 is the iPhone width, not an arbitrary small number (DESIGN.md §4b.1).
  // E2E runs in CI only — the host keeps no browser binaries.
  projects: [
    {
      name: "mobile",
      use: { ...devices["iPhone 14"], defaultBrowserType: "chromium" },
    },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
});