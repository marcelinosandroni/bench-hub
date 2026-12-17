import { describe, expect, it } from "vitest";
import seed from "../src/features/benchmark/infrastructure/metrics/seed.json";
import {
  METRICS_CADENCE_SECONDS,
  METRICS_RAW_WINDOW_SECONDS,
  SeriesFileSchema,
  LatestFileSchema,
  buildRemoteSeriesUrl,
  latestFromSeries,
  latestPointOf,
  parseLatestFile,
  parseSeriesFile,
  type SeriesFile,
} from "../src/features/benchmark/domain/metrics";

/** Builds a valid point; overrides merge on top of a healthy sample. */
function point(overrides: Record<string, unknown> = {}) {
  return {
    ts: "2026-12-17T12:00:00.000Z",
    ok: true,
    ttft: 1.2,
    tps_out: 40,
    tps_tot: 60,
    out: 120,
    rac: 0,
    error: null,
    ...overrides,
  };
}

function seriesFile(overrides: Record<string, unknown> = {}) {
  return {
    generatedAt: "2026-12-17T12:00:00.000Z",
    cadenceSeconds: 300,
    providers: ["nvidia"],
    models: [{ id: "stepfun-ai/step-5-preview", series: [point()] }],
    ...overrides,
  };
}

describe("metrics contract: series.json", () => {
  it("accepts the shipped seed as the contract's first consumer", () => {
    const parsed = parseSeriesFile(seed);
    expect(parsed.cadenceSeconds).toBe(METRICS_CADENCE_SECONDS);
    expect(parsed.cadenceSeconds).toBe(300);
    expect(parsed.providers).toContain("nvidia");
    expect(parsed.models.length).toBeGreaterThan(0);
    for (const model of parsed.models) {
      expect(model.series.length).toBeGreaterThan(0);
    }
  });

  it("accepts a failed point with null metrics and a short error", () => {
    const parsed = SeriesFileSchema.parse(
      seriesFile({
        models: [
          {
            id: "stepfun-ai/step-5-preview",
            series: [
              point({
                ok: false,
                ttft: null,
                tps_out: null,
                tps_tot: null,
                out: null,
                rac: null,
                error: "http 429",
              }),
            ],
          },
        ],
      }),
    );
    const p = parsed.models[0].series[0];
    expect(p.ok).toBe(false);
    expect(p.ttft).toBeNull();
    expect(p.tps_out).toBeNull();
    expect(p.error).toBe("http 429");
  });

  it("rejects ok=false without an error", () => {
    const bad = seriesFile({
      models: [
        { id: "m", series: [point({ ok: false, error: null, ttft: null })] },
      ],
    });
    expect(SeriesFileSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects ok=true carrying an error", () => {
    const bad = seriesFile({
      models: [{ id: "m", series: [point({ ok: true, error: "timeout" })] }],
    });
    expect(SeriesFileSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects an oversized error string", () => {
    const bad = seriesFile({
      models: [
        {
          id: "m",
          series: [
            point({ ok: false, error: "x".repeat(65), ttft: null, tps_tot: null }),
          ],
        },
      ],
    });
    expect(SeriesFileSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects a non-ISO timestamp", () => {
    const bad = seriesFile({
      models: [{ id: "m", series: [point({ ts: "yesterday" })] }],
    });
    expect(SeriesFileSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects negative latency, non-integer counters and a zero cadence", () => {
    expect(
      SeriesFileSchema.safeParse(
        seriesFile({ models: [{ id: "m", series: [point({ ttft: -1 })] }] }),
      ).success,
    ).toBe(false);
    expect(
      SeriesFileSchema.safeParse(
        seriesFile({ models: [{ id: "m", series: [point({ out: 1.5 })] }] }),
      ).success,
    ).toBe(false);
    expect(SeriesFileSchema.safeParse(seriesFile({ cadenceSeconds: 0 })).success).toBe(
      false,
    );
  });

  it("rejects an empty id and an empty provider list", () => {
    expect(
      SeriesFileSchema.safeParse(seriesFile({ models: [{ id: "", series: [] }] }))
        .success,
    ).toBe(false);
    expect(SeriesFileSchema.safeParse(seriesFile({ providers: [] })).success).toBe(false);
  });

  it("parseSeriesFile throws a named-field error on a mismatch", () => {
    expect(() => parseSeriesFile(seriesFile({ cadenceSeconds: "300" }))).toThrow(
      /series\.json: cadenceSeconds/,
    );
  });
});

describe("metrics contract: latest.json", () => {
  it("accepts a latest file and its failure rows", () => {
    const parsed = parseLatestFile({
      ts: "2026-12-17T12:00:00.000Z",
      models: [
        {
          ts: "2026-12-17T12:00:00.000Z",
          id: "m",
          ok: false,
          ttft: null,
          tps_out: null,
          tps_tot: null,
          out: null,
          rac: null,
          error: "timeout",
        },
      ],
    });
    expect(parsed.models[0].error).toBe("timeout");
    expect(parsed.models[0].ttft).toBeNull();
  });

  it("rejects the same broken ok/error pairs as the series", () => {
    const base = {
      ts: "2026-12-17T12:00:00.000Z",
      models: [
        {
          ts: "2026-12-17T12:00:00.000Z",
          id: "m",
          ok: false,
          ttft: null,
          tps_out: null,
          tps_tot: null,
          out: null,
          rac: null,
          error: null,
        },
      ],
    };
    expect(LatestFileSchema.safeParse(base).success).toBe(false);
  });

  it("requires ts on every latest model row", () => {
    const base = {
      ts: "2026-12-17T12:00:00.000Z",
      models: [
        {
          id: "m",
          ok: true,
          ttft: 0.5,
          tps_out: 40,
          tps_tot: 60,
          out: 120,
          rac: 0,
          error: null,
        },
      ],
    };
    expect(LatestFileSchema.safeParse(base).success).toBe(false);
  });
});

describe("metrics helpers", () => {
  it("builds the raw URLs for the metrics-data branch", () => {
    expect(buildRemoteSeriesUrl()).toBe(
      "https://raw.githubusercontent.com/marcelinosandroni/bench-hub/metrics-data/metrics/series.json",
    );
    expect(buildRemoteSeriesUrl("latest")).toBe(
      "https://raw.githubusercontent.com/marcelinosandroni/bench-hub/metrics-data/metrics/latest.json",
    );
  });

  it("keeps the raw window at six hours and the cadence at five minutes", () => {
    expect(METRICS_CADENCE_SECONDS).toBe(300);
    expect(METRICS_RAW_WINDOW_SECONDS).toBe(6 * 60 * 60);
  });

  it("latestPointOf returns the last point or null for an empty series", () => {
    const model = { id: "m", series: [point({ ts: "2026-12-17T11:59:00.000Z" }), point()] };
    expect(latestPointOf(model)?.ts).toBe("2026-12-17T12:00:00.000Z");
    expect(latestPointOf({ id: "m", series: [] })).toBeNull();
  });

  it("derives latest.json with one row per non-empty series", () => {
    const file: SeriesFile = SeriesFileSchema.parse(
      seriesFile({
        models: [
          {
            id: "a",
            series: [
              point({ ok: false, ttft: null, tps_out: null, tps_tot: null, out: null, rac: null, error: "http 404" }),
              point({ ts: "2026-12-17T12:01:00.000Z", ttft: 1.5 }),
            ],
          },
          { id: "b", series: [] },
        ],
      }),
    );
    const latest = latestFromSeries(file);
    expect(latest.ts).toBe(file.generatedAt);
    expect(latest.models.map((m) => m.id)).toEqual(["a"]);
    expect(latest.models[0]).toEqual({
      ts: "2026-12-17T12:01:00.000Z",
      id: "a",
      ok: true,
      ttft: 1.5,
      tps_out: 40,
      tps_tot: 60,
      out: 120,
      rac: 0,
      error: null,
    });
  });
});
