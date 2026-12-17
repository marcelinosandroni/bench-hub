import { describe, expect, it } from "vitest";
import {
  aggregateWindow,
  compareWindowRows,
  DEFAULT_WINDOW_HOURS,
  filterByWindow,
  modelWindowRows,
  WINDOWS,
  windowOption,
  type ModelWindowRow,
} from "../src/features/benchmark/domain/window";
import { parseSeriesFile, type MetricsPoint } from "../src/features/benchmark/domain/metrics";

const NOW = Date.parse("2026-12-17T12:00:00.000Z");
const hoursAgo = (hours: number): string => new Date(NOW - hours * 3_600_000).toISOString();

function okPoint(ts: string, overrides: Partial<MetricsPoint> = {}): MetricsPoint {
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

function failPoint(ts: string, overrides: Partial<MetricsPoint> = {}): MetricsPoint {
  return {
    ts,
    ok: false,
    ttft: null,
    tps_out: null,
    tps_tot: null,
    out: null,
    rac: null,
    error: "http 429",
    ...overrides,
  };
}

describe("window options", () => {
  it("lists the five reference windows and defaults to 24h", () => {
    expect(WINDOWS.map((w) => w.hours)).toEqual([3, 6, 12, 24, 168]);
    expect(WINDOWS.map((w) => w.id)).toEqual(["3h", "6h", "12h", "24h", "7d"]);
    expect(DEFAULT_WINDOW_HOURS).toBe(24);
    expect(windowOption(168).label).toBe("1 semana");
    expect(windowOption(6).label).toBe("6h");
    expect(windowOption(999).hours).toBe(24);
  });
});

describe("filterByWindow", () => {
  const points = [
    okPoint(hoursAgo(200)),
    okPoint(hoursAgo(24)),
    okPoint(hoursAgo(23.99)),
    failPoint(hoursAgo(6)),
    okPoint(hoursAgo(5.99)),
    okPoint(hoursAgo(0)),
    failPoint(new Date(NOW + 60_000).toISOString()),
  ];

  it("keeps points inside [now - hours, now], both ends inclusive", () => {
    const last24h = filterByWindow(points, 24, NOW);
    expect(last24h.map((p) => p.ts)).toEqual([
      hoursAgo(24),
      hoursAgo(23.99),
      hoursAgo(6),
      hoursAgo(5.99),
      hoursAgo(0),
    ]);
  });

  it("narrows the window with fewer hours and widens it to 168h", () => {
    expect(filterByWindow(points, 6, NOW)).toHaveLength(3);
    expect(filterByWindow(points, 3, NOW)).toHaveLength(1);
    expect(filterByWindow(points, 168, NOW)).toHaveLength(5); // only the -200h point stays out
  });

  it("accepts an ISO string as now and ignores invalid timestamps or hours", () => {
    expect(filterByWindow(points, 6, "2026-12-17T12:00:00.000Z")).toHaveLength(3);
    expect(filterByWindow([okPoint("not-a-date")], 6, NOW)).toHaveLength(0);
    expect(filterByWindow(points, 0, NOW)).toHaveLength(0);
    expect(filterByWindow(points, 6, "not-a-date")).toHaveLength(0);
  });
});

describe("aggregateWindow", () => {
  it("computes uptime, means and percentiles over the ok points", () => {
    const agg = aggregateWindow([
      okPoint(hoursAgo(3), { ttft: 1, tps_out: 10 }),
      okPoint(hoursAgo(2), { ttft: 2, tps_out: 20 }),
      okPoint(hoursAgo(1), { ttft: 3, tps_out: 30 }),
      okPoint(hoursAgo(2.5), { ttft: null, tps_out: null }),
    ]);
    expect(agg.n).toBe(4);
    expect(agg.okCount).toBe(4);
    expect(agg.uptimePct).toBeCloseTo(100, 6);
    // the null sample is ok but has no metric value: n counts it, the means do not
    expect(agg.avgTtft).toBeCloseTo(2, 6);
    expect(agg.p50Ttft).toBe(2);
    expect(agg.p95Ttft).toBe(3);
    expect(agg.avgTpsOut).toBeCloseTo(20, 6);
    expect(agg.lastTs).toBe(hoursAgo(1));
    expect(agg.lastOk).toBe(true);
  });

  it("keeps failed points out of TTFT and tok/s even when they carry a partial value", () => {
    const agg = aggregateWindow([
      okPoint(hoursAgo(2), { ttft: 2, tps_out: 40 }),
      okPoint(hoursAgo(1), { ttft: 4, tps_out: 60 }),
      failPoint(hoursAgo(0.5), { ttft: 99, tps_out: 999 }),
      failPoint(hoursAgo(0.25)),
    ]);
    expect(agg.n).toBe(4);
    expect(agg.okCount).toBe(2);
    expect(agg.uptimePct).toBeCloseTo(50, 6);
    expect(agg.avgTtft).toBeCloseTo(3, 6);
    expect(agg.p50Ttft).toBe(2);
    expect(agg.p95Ttft).toBe(4);
    expect(agg.avgTpsOut).toBeCloseTo(50, 6);
    expect(agg.lastTs).toBe(hoursAgo(0.25));
    expect(agg.lastOk).toBe(false);
  });

  it("returns null indicators for an empty set and for a window with only failures", () => {
    const empty = aggregateWindow([]);
    expect(empty).toEqual({
      n: 0,
      okCount: 0,
      uptimePct: null,
      avgTtft: null,
      p50Ttft: null,
      p95Ttft: null,
      avgTpsOut: null,
      lastTs: null,
      lastOk: null,
    });

    const failing = aggregateWindow([failPoint(hoursAgo(1)), failPoint(hoursAgo(0))]);
    expect(failing.n).toBe(2);
    expect(failing.okCount).toBe(0);
    expect(failing.uptimePct).toBe(0);
    expect(failing.avgTtft).toBeNull();
    expect(failing.avgTpsOut).toBeNull();
    expect(failing.lastOk).toBe(false);
  });

  it("picks the newest timestamp even when the series is out of order", () => {
    const agg = aggregateWindow([okPoint(hoursAgo(1)), okPoint(hoursAgo(5)), okPoint(hoursAgo(3))]);
    expect(agg.lastTs).toBe(hoursAgo(1));
  });
});

describe("modelWindowRows", () => {
  const file = parseSeriesFile({
    generatedAt: "2026-12-17T12:00:00.000Z",
    cadenceSeconds: 300,
    providers: ["nvidia"],
    models: [
      {
        id: "alpha/slow",
        series: [
          okPoint(hoursAgo(100), { ttft: 9 }),
          okPoint(hoursAgo(20), { ttft: 5 }),
          okPoint(hoursAgo(4), { ttft: 3 }),
          failPoint(hoursAgo(1)),
          okPoint(hoursAgo(0.5), { ttft: 1 }),
        ],
      },
      {
        id: "beta/fast",
        series: [okPoint(hoursAgo(20), { ttft: 0.5 }), okPoint(hoursAgo(0.5), { ttft: 0.4 })],
      },
      {
        id: "gamma/dead",
        series: [failPoint(hoursAgo(0.5)), failPoint(hoursAgo(20))],
      },
      { id: "delta/empty", series: [] },
    ],
  });

  it("aggregates each model on the selected window only", () => {
    const rows = modelWindowRows(file, 6, file.generatedAt);
    const alpha = rows.find((r) => r.id === "alpha/slow");
    // 6h window: ok@-4h, fail@-1h, ok@-0.5h — the -20h and -100h points drop out
    expect(alpha?.n).toBe(3);
    expect(alpha?.okCount).toBe(2);
    expect(alpha?.uptimePct).toBeCloseTo(66.666, 2);
    expect(alpha?.avgTtft).toBeCloseTo(2, 6);

    const alpha24 = modelWindowRows(file, 24, file.generatedAt).find((r) => r.id === "alpha/slow");
    expect(alpha24?.n).toBe(4);
    expect(alpha24?.okCount).toBe(3);
    expect(alpha24?.avgTtft).toBeCloseTo(3, 6);

    const alphaWeek = modelWindowRows(file, 168, file.generatedAt).find(
      (r) => r.id === "alpha/slow",
    );
    expect(alphaWeek?.n).toBe(5);
    expect(alphaWeek?.avgTtft).toBeCloseTo(4.5, 6);
  });

  it("orders by availability then average TTFT, with empty rows last", () => {
    const rows = modelWindowRows(file, 24, file.generatedAt);
    expect(rows.map((r) => r.id)).toEqual([
      "beta/fast",
      "alpha/slow",
      "gamma/dead",
      "delta/empty",
    ]);
    expect(rows[0]?.uptimePct).toBe(100);
    expect(rows[2]?.uptimePct).toBe(0);
    expect(rows[3]?.uptimePct).toBeNull();
    expect(rows[3]?.avgTtft).toBeNull();
  });

  it("breaks ties on id", () => {
    const tie = (id: string): ModelWindowRow => ({
      id,
      n: 1,
      okCount: 1,
      uptimePct: 100,
      avgTtft: 1,
      p50Ttft: 1,
      p95Ttft: 1,
      avgTpsOut: 10,
      lastTs: hoursAgo(1),
      lastOk: true,
    });
    const sorted = [tie("z/model"), tie("a/model"), tie("m/model")].sort(compareWindowRows);
    expect(sorted.map((r) => r.id)).toEqual(["a/model", "m/model", "z/model"]);
  });
});
