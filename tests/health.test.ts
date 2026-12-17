import { describe, expect, it } from "vitest";
import {
  freshnessState,
  formatAge,
  formatUtcClock,
  HEALTH_POLL_MS,
  modelHealthRows,
  percentile,
  summarizeHealth,
} from "../src/features/benchmark/domain/health";
import { parseLatestFile, parseSeriesFile } from "../src/features/benchmark/domain/metrics";

const NOW = "2026-12-17T12:00:00.000Z";
const hoursAgo = (hours: number): string =>
  new Date(Date.parse(NOW) - hours * 3600 * 1000).toISOString();

function okPoint(ts: string, overrides: Record<string, unknown> = {}) {
  return {
    ts,
    ok: true,
    ttft: 1,
    tps_out: 40,
    tps_tot: 60,
    out: 120,
    rac: 0,
    error: null,
    ...overrides,
  };
}

function failPoint(ts: string, error = "http 429") {
  return {
    ts,
    ok: false,
    ttft: null,
    tps_out: null,
    tps_tot: null,
    out: null,
    rac: null,
    error,
  };
}

function seriesPayload(overrides: Record<string, unknown> = {}) {
  return {
    generatedAt: NOW,
    cadenceSeconds: 60,
    providers: ["nvidia"],
    models: [
      {
        id: "a/model",
        series: [
          okPoint(hoursAgo(30), { ttft: 9, tps_out: 9 }),
          okPoint(hoursAgo(2), { ttft: 1, tps_out: 40 }),
          failPoint(hoursAgo(1)),
          okPoint(NOW, { ttft: 2, tps_out: 60 }),
        ],
      },
      { id: "b/model", series: [failPoint(NOW)] },
    ],
    ...overrides,
  };
}

describe("health aggregates: summarizeHealth", () => {
  it("computes alive count, 24h uptime and percentiles over the last day only", () => {
    const summary = summarizeHealth(parseSeriesFile(seriesPayload()));
    expect(summary.models).toBe(2);
    expect(summary.alive).toBe(1);
    // 24h window: a ok@-2h, a fail@-1h, a ok@now, b fail@now → 2/4; the -30h point is out
    expect(summary.samples24h).toBe(4);
    expect(summary.uptime24hPct).toBeCloseTo(50, 5);
    expect(summary.p50Ttft).toBe(1);
    expect(summary.p95Ttft).toBe(2);
    expect(summary.medianTpsOut).toBe(40);
  });

  it("returns null indicators when the 24h window has no points", () => {
    const summary = summarizeHealth(
      parseSeriesFile({
        generatedAt: NOW,
        cadenceSeconds: 60,
        providers: ["nvidia"],
        models: [{ id: "a/model", series: [okPoint(hoursAgo(48))] }],
      }),
    );
    expect(summary.alive).toBe(1);
    expect(summary.samples24h).toBe(0);
    expect(summary.uptime24hPct).toBeNull();
    expect(summary.p50Ttft).toBeNull();
    expect(summary.p95Ttft).toBeNull();
    expect(summary.medianTpsOut).toBeNull();
  });

  it("leaves failed points out of TTFT and tok/s while keeping them in uptime", () => {
    const summary = summarizeHealth(
      parseSeriesFile({
        generatedAt: NOW,
        cadenceSeconds: 60,
        providers: ["nvidia"],
        models: [{ id: "a/model", series: [failPoint(hoursAgo(3)), failPoint(hoursAgo(2)), okPoint(NOW)] }],
      }),
    );
    expect(summary.uptime24hPct).toBeCloseTo(100 / 3, 4);
    expect(summary.p50Ttft).toBe(1);
    expect(summary.medianTpsOut).toBe(40);
  });

  it("counts ok points with null metrics in uptime but not in the percentiles", () => {
    const summary = summarizeHealth(
      parseSeriesFile({
        generatedAt: NOW,
        cadenceSeconds: 60,
        providers: ["nvidia"],
        models: [
          {
            id: "a/model",
            series: [
              okPoint(hoursAgo(1), { ttft: null, tps_out: null, out: null, rac: null }),
              okPoint(NOW, { ttft: 4, tps_out: 10 }),
            ],
          },
        ],
      }),
    );
    expect(summary.uptime24hPct).toBe(100);
    expect(summary.p50Ttft).toBe(4);
    expect(summary.medianTpsOut).toBe(10);
  });

  it("handles an empty model list without throwing", () => {
    const summary = summarizeHealth(
      parseSeriesFile({ generatedAt: NOW, cadenceSeconds: 60, providers: ["nvidia"], models: [] }),
    );
    expect(summary).toEqual({
      models: 0,
      alive: 0,
      uptime24hPct: null,
      p50Ttft: null,
      p95Ttft: null,
      medianTpsOut: null,
      samples24h: 0,
    });
  });
});

describe("percentile", () => {
  it("returns null for an empty list", () => {
    expect(percentile([], 50)).toBeNull();
  });

  it("sorts its input and uses nearest-rank", () => {
    expect(percentile([3, 1, 2], 50)).toBe(2);
    expect(percentile([1, 2, 3], 95)).toBe(3);
    expect(percentile([30, 10, 20, 40], 50)).toBe(20);
    expect(percentile([5], 95)).toBe(5);
  });

  it("clamps p to 1..100", () => {
    expect(percentile([1, 2, 3], 0)).toBe(1);
    expect(percentile([1, 2, 3], 999)).toBe(3);
  });
});

describe("model health rows", () => {
  it("orders alive models first, then by id, and marks empty series as not alive", () => {
    const file = parseSeriesFile({
      generatedAt: NOW,
      cadenceSeconds: 60,
      providers: ["nvidia"],
      models: [
        { id: "z/alive", series: [okPoint(NOW)] },
        { id: "m/dead", series: [failPoint(NOW, "http 500")] },
        { id: "a/alive", series: [failPoint(hoursAgo(1)), okPoint(NOW)] },
        { id: "e/empty", series: [] },
      ],
    });
    const rows = modelHealthRows(file);
    expect(rows.map((row) => row.id)).toEqual(["a/alive", "z/alive", "e/empty", "m/dead"]);
    expect(rows.map((row) => row.alive)).toEqual([true, true, false, false]);
    expect(rows[2]!.latest).toBeNull();
    expect(rows[3]!.latest?.error).toBe("http 500");
    expect(rows[0]!.okPoints).toBe(1);
    expect(rows[0]!.totalPoints).toBe(2);
  });
});

describe("freshness helpers", () => {
  it("polls at the contract's cadence", () => {
    expect(HEALTH_POLL_MS).toBe(300_000);
  });

  it("formats age in pt-BR at human thresholds", () => {
    expect(formatAge(0)).toBe("agora");
    expect(formatAge(44)).toBe("agora");
    expect(formatAge(50)).toBe("há 50 s");
    expect(formatAge(120)).toBe("há 2 min");
    expect(formatAge(7200)).toBe("há 2 h");
    expect(formatAge(172_800)).toBe("há 2 d");
    expect(formatAge(-30)).toBe("agora");
  });

  it("pins the displayed clock to UTC so server and client agree", () => {
    expect(formatUtcClock("2026-12-17T12:00:00.000Z")).toBe("12:00 UTC");
    expect(formatUtcClock("2026-12-17T04:05:00.000Z")).toBe("04:05 UTC");
    expect(formatUtcClock("not-a-date")).toBe("—");
  });

  it("classifies freshness from the file's own cadence", () => {
    expect(freshnessState(0, 60)).toBe("live");
    expect(freshnessState(120, 60)).toBe("live");
    expect(freshnessState(121, 60)).toBe("lagging");
    expect(freshnessState(1800, 60)).toBe("lagging");
    expect(freshnessState(1801, 60)).toBe("stale");
    expect(freshnessState(600, 300)).toBe("live");
    expect(freshnessState(601, 300)).toBe("lagging");
  });
});

describe("parse boundary of health payloads", () => {
  it("accepts a failed latest row with a short error and null metrics", () => {
    const latest = parseLatestFile({
      ts: NOW,
      models: [
        { ts: NOW, id: "a/model", ok: true, ttft: 1.2, tps_out: 40, tps_tot: 60, out: 120, rac: 0, error: null },
        { ts: NOW, id: "b/model", ok: false, ttft: null, tps_out: null, tps_tot: null, out: null, rac: null, error: "timeout" },
      ],
    });
    expect(latest.models).toHaveLength(2);
    expect(latest.models[1]!.ok).toBe(false);
    expect(latest.models[1]!.error).toBe("timeout");
  });

  it("names the file and the field path when a series point drops its error", () => {
    const broken = seriesPayload({
      models: [
        {
          id: "a/model",
          series: [
            {
              ts: NOW,
              ok: false,
              ttft: null,
              tps_out: null,
              tps_tot: null,
              out: null,
              rac: null,
              error: null,
            },
          ],
        },
      ],
    });
    expect(() => parseSeriesFile(broken)).toThrow(/series\.json: models\.0\.series\.0\.error/);
  });

  it("names latest.json when the timestamp is not ISO", () => {
    expect(() => parseLatestFile({ ts: "yesterday", models: [] })).toThrow(/latest\.json: ts/);
  });

  it("accepts an ok point with null metrics (reading raced with a partial response)", () => {
    const parsed = parseSeriesFile({
      generatedAt: NOW,
      cadenceSeconds: 60,
      providers: ["nvidia"],
      models: [{ id: "a/model", series: [okPoint(NOW, { ttft: null, tps_out: null })] }],
    });
    expect(parsed.models[0]!.series[0]!.ok).toBe(true);
    expect(parsed.models[0]!.series[0]!.ttft).toBeNull();
  });
});
