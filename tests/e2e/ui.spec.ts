import { expect, test } from "@playwright/test";

/**
 * The geometric audit of DESIGN.md §4b.5: it catches the class of bug that
 * screenshots hide. Plus content smoke: the ranking must render measured rows.
 */

test.describe("ranking", () => {
  test("no horizontal scroll on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const overflow = await page.evaluate(() => {
      const doc = document.documentElement;
      const offenders = [...document.querySelectorAll("*")]
        .filter((el) => el.getBoundingClientRect().right > doc.clientWidth + 1)
        .map((el) => `${el.tagName}.${el.className}`.slice(0, 80))
        .slice(0, 5);
      return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth, offenders };
    });
    expect(overflow.offenders, `overflowing: ${overflow.offenders.join(", ")}`).toHaveLength(0);
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
  });

  test("every tap target is at least 44px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("a, button")]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0 && (r.width < 44 || r.height < 44);
        })
        .map((el) => `${el.tagName} "${(el.textContent ?? "").trim().slice(0, 30)}"`),
    );
    expect(small, `too small: ${small.join(", ")}`).toHaveLength(0);
  });

  test("renders the measured ranking with alive and dead rows", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Ranking medido");
    const rows = page.locator("table tbody tr");
    await expect(rows).not.toHaveCount(0);
    await expect(page.getByText("vivo", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("morto", { exact: true }).first()).toBeVisible();
  });

  test("model detail renders its metrics", async ({ page }) => {
    await page.goto("/");
    await page.locator("table tbody tr a").first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("tok/s visível").first()).toBeVisible();
  });
});