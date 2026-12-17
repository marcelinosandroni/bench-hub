import { expect, test } from "@playwright/test";
import { findOverflow, findSmallTapTargets } from "./audit";

/**
 * /saude — the health board under DESIGN.md §4b: three viewports, no
 * horizontal scroll, tap targets ≥ 44px, heading visible. The remote series
 * file is stubbed to 404 so the fallback path is exercised and the suite
 * stays hermetic (the metrics-data branch may not be published yet).
 */

const VIEWPORTS = [
  { name: "mobile", width: 390, height: 844 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1440, height: 900 },
] as const;

test.describe("saude", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("https://raw.githubusercontent.com/**", (route) =>
      route.fulfill({ status: 404, contentType: "text/plain", body: "404: Not Found" }),
    );
  });

  for (const viewport of VIEWPORTS) {
    test(`no horizontal scroll at ${viewport.name} (${viewport.width}px)`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/saude");
      await expect(page.getByRole("heading", { level: 1 })).toContainText("Saúde dos modelos");
      const overflow = await findOverflow(page);
      expect(overflow.offenders, `overflowing: ${overflow.offenders.join(", ")}`).toHaveLength(0);
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
    });
  }

  test("every tap target is at least 44px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/saude");
    const small = await findSmallTapTargets(page);
    expect(small, `too small: ${small.join(", ")}`).toHaveLength(0);
  });

  test("renders the KPI cards, model cards and sparklines from the seed", async ({ page }) => {
    await page.goto("/saude");
    await expect(page.getByText("modelos vivos").first()).toBeVisible();
    await expect(page.getByText("uptime 24h").first()).toBeVisible();
    await expect(page.getByText("p50 ttft").first()).toBeVisible();
    await expect(page.getByText("p95 ttft").first()).toBeVisible();
    await expect(page.getByText("median tok/s").first()).toBeVisible();
    await expect(page.locator("article").first()).toBeVisible();
    await expect(page.locator('svg[role="img"]').first()).toBeVisible();
  });

  test("keeps the last data and flags offline when the remote file 404s", async ({ page }) => {
    await page.goto("/saude");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("offline");
    await expect(page.getByText(/dados de \d{2}:\d{2} UTC/)).toBeVisible();
    // the seed is still on screen
    await expect(page.locator("article").first()).toBeVisible();
  });

  test("home nav links to saude", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "saúde" }).click();
    await expect(page).toHaveURL(/\/saude$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Saúde dos modelos");
  });
});
