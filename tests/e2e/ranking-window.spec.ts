import { expect, test, type Page } from "@playwright/test";
import { findOverflow, findSmallTapTargets } from "./audit";

/**
 * Ranking with a moving window (TASK-5-4) — `/`.
 *
 * The remote series file is stubbed with a fixture whose points span 1h to
 * 100h, so each window yields a distinct aggregate. The 404 path falls back to
 * the server seed and is covered separately.
 */

const NOW = "2026-12-17T12:00:00.000Z";
const NOW_MS = Date.parse(NOW);
const hoursAgo = (hours: number): string => new Date(NOW_MS - hours * 3_600_000).toISOString();

type Point = {
  ts: string;
  ok: boolean;
  ttft: number | null;
  tps_out: number | null;
  tps_tot: number | null;
  out: number | null;
  rac: number | null;
  error: string | null;
};

const ok = (hours: number, ttft: number, tpsOut: number): Point => ({
  ts: hoursAgo(hours),
  ok: true,
  ttft,
  tps_out: tpsOut,
  tps_tot: tpsOut * 1.5,
  out: 120,
  rac: 0,
  error: null,
});

const fail = (hours: number, error = "http 429"): Point => ({
  ts: hoursAgo(hours),
  ok: false,
  ttft: null,
  tps_out: null,
  tps_tot: null,
  out: null,
  rac: null,
  error,
});

const FIXTURE = {
  generatedAt: NOW,
  cadenceSeconds: 300,
  providers: ["nvidia"],
  models: [
    {
      id: "alpha/model",
      series: [
        ok(100, 9, 5),
        ok(20, 5, 10),
        ok(4, 3, 30),
        ok(1, 1, 50),
        fail(0.5),
      ],
    },
    {
      id: "beta/model",
      series: [ok(2, 0.5, 80), ok(0.5, 0.4, 90)],
    },
    {
      id: "gamma/model",
      series: [ok(40, 2, 20)],
    },
  ],
};

async function stubSeries(page: Page): Promise<void> {
  await page.route("https://raw.githubusercontent.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(FIXTURE) }),
  );
}

const table = (page: Page) => page.getByTestId("window-table");

test.describe("ranking moving window", () => {
  test.beforeEach(async ({ page }) => {
    await stubSeries(page);
  });

  test("renders the five chips with 24h pressed by default", async ({ page }) => {
    await page.goto("/");
    for (const id of ["3h", "6h", "12h", "24h", "7d"]) {
      await expect(page.getByTestId(`window-chip-${id}`)).toBeVisible();
    }
    await expect(page.getByTestId("window-chip-24h")).toHaveAttribute("aria-pressed", "true");
    for (const id of ["3h", "6h", "12h", "7d"]) {
      await expect(page.getByTestId(`window-chip-${id}`)).toHaveAttribute("aria-pressed", "false");
    }
    await expect(page.getByTestId("window-chip-7d")).toHaveText("1 semana");
    await expect(table(page)).toContainText("média da janela selecionada · 24h");
  });

  test("switching 24h -> 6h -> 1 semana changes the aggregated table", async ({ page }) => {
    await page.goto("/");
    const rows = page.getByTestId("window-row");

    // default 24h: alpha 3 ok de 4 (75.0%, ttft 3.00s, 30.0 tok/s); gamma sem pontos
    await expect(table(page)).toContainText("3 ok de 4");
    await expect(table(page)).toContainText("75.0%");
    await expect(table(page)).toContainText("3.00s");
    await expect(table(page)).toContainText("30.0");
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toHaveAttribute("data-model", "beta/model");
    await expect(rows.nth(1)).toHaveAttribute("data-model", "alpha/model");
    await expect(rows.nth(2)).toHaveAttribute("data-model", "gamma/model");
    const text24 = await table(page).innerText();

    // 6h: alpha 2 ok de 3 (66.7%, ttft 2.00s, 40.0 tok/s)
    await page.getByTestId("window-chip-6h").click();
    await expect(page.getByTestId("window-chip-6h")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("window-chip-24h")).toHaveAttribute("aria-pressed", "false");
    await expect(table(page)).toContainText("média da janela selecionada · 6h");
    await expect(table(page)).toContainText("2 ok de 3");
    await expect(table(page)).toContainText("66.7%");
    await expect(table(page)).toContainText("2.00s");
    await expect(table(page)).toContainText("40.0");
    const text6 = await table(page).innerText();
    expect(text6).not.toBe(text24);

    // 1 semana: alpha 4 ok de 5 (80.0%, ttft 4.50s), gamma entra com 1 ok de 1
    await page.getByTestId("window-chip-7d").click();
    await expect(page.getByTestId("window-chip-7d")).toHaveAttribute("aria-pressed", "true");
    await expect(table(page)).toContainText("média da janela selecionada · 1 semana");
    await expect(table(page)).toContainText("4 ok de 5");
    await expect(table(page)).toContainText("80.0%");
    await expect(table(page)).toContainText("4.50s");
    await expect(table(page)).toContainText("1 ok de 1");
    const textWeek = await table(page).innerText();
    expect(textWeek).not.toBe(text6);
    await expect(rows.nth(0)).toHaveAttribute("data-model", "beta/model");
    await expect(rows.nth(1)).toHaveAttribute("data-model", "gamma/model");
    await expect(rows.nth(2)).toHaveAttribute("data-model", "alpha/model");
  });

  test("chips are keyboard operable", async ({ page }) => {
    await page.goto("/");
    const chip6 = page.getByTestId("window-chip-6h");
    await chip6.focus();
    await page.keyboard.press("Enter");
    await expect(chip6).toHaveAttribute("aria-pressed", "true");
    await expect(table(page)).toContainText("2 ok de 3");

    const chipWeek = page.getByTestId("window-chip-7d");
    await chipWeek.focus();
    await page.keyboard.press("Space");
    await expect(chipWeek).toHaveAttribute("aria-pressed", "true");
    await expect(table(page)).toContainText("4 ok de 5");
  });

  test("falls back to the seed when the remote series 404s", async ({ page }) => {
    await page.unroute("https://raw.githubusercontent.com/**");
    await page.route("https://raw.githubusercontent.com/**", (route) =>
      route.fulfill({ status: 404, contentType: "text/plain", body: "404: Not Found" }),
    );
    await page.goto("/");
    await expect(page.getByRole("status").first()).toContainText("remoto indisponível");
    await expect(table(page)).toContainText("stepfun-ai/step-5-preview");
    await expect(page.getByTestId("window-chip-24h")).toHaveAttribute("aria-pressed", "true");
  });
});

test.describe("ranking moving window geometry", () => {
  test.beforeEach(async ({ page }) => {
    await stubSeries(page);
  });

  const VIEWPORTS = [
    { name: "mobile", width: 390, height: 844 },
    { name: "tablet", width: 768, height: 1024 },
    { name: "desktop", width: 1440, height: 900 },
  ] as const;

  for (const viewport of VIEWPORTS) {
    test(`no horizontal scroll at ${viewport.name} (${viewport.width}px)`, async ({ page }) => {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 2, name: "Média móvel" })).toBeVisible();
      const overflow = await findOverflow(page);
      expect(overflow.offenders, `overflowing: ${overflow.offenders.join(", ")}`).toHaveLength(0);
      expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);
    });
  }

  test("every tap target is at least 44px, including the window chips", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    const small = await findSmallTapTargets(page);
    expect(small, `too small: ${small.join(", ")}`).toHaveLength(0);
    for (const id of ["3h", "6h", "12h", "24h", "7d"]) {
      const box = await page.getByTestId(`window-chip-${id}`).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    }
  });
});
