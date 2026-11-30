import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // E2E lives under tests/e2e and runs on the Playwright runner (CI only).
    include: ["tests/**/*.test.ts"],
  },
});