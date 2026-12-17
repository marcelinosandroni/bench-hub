import {
  latestPointOf,
  METRICS_CADENCE_SECONDS,
  type MetricsPoint,
  type ModelSeries,
  type SeriesFile,
} from "./metrics";

/**
 * Pure health aggregates over the time-series contract (TASK-5-2).
 * Shared by the server page and the client board; no React, no I/O.
 */

/** Window of the headline indicators: the last 24 hours of the series. */
export const HEALTH_WINDOW_SECONDS = 24 * 60 * 60;
/** Poll cadence of the client board — same cadence as the publisher. */
export const HEALTH_POLL_MS = METRICS_CADENCE_SECONDS * 1000;
/** A file older than this (and not explained by the cadence) is stale. */
export const HEALTH_LAGGING_AFTER_SECONDS = 30 * 60;

export type Freshness = "live" | "lagging" | "stale";

export interface HealthSummary {
  models: number;
  alive: number;
  /** Share of ok points in the last 24h of the series, 0–100. */
  uptime24hPct: number | null;
  p50Ttft: number | null;
  p95Ttft: number | null;
  medianTpsOut: number | null;
  /** Points (ok and failed) inside the 24h window. */
  samples24h: number;
}

export interface ModelHealthRow {
  id: string;
  alive: boolean;
  latest: MetricsPoint | null;
  series: MetricsPoint[];
  okPoints: number;
  totalPoints: number;
}

/** Nearest-rank percentile; empty list → null. */
export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(100, Math.max(1, p));
  const index = Math.min(sorted.length - 1, Math.ceil((rank / 100) * sorted.length) - 1);
  return sorted[index] ?? null;
}

/** Headline numbers of a series file, computed over the last 24h it holds. */
export function summarizeHealth(file: SeriesFile): HealthSummary {
  const end = Date.parse(file.generatedAt);
  const start = end - HEALTH_WINDOW_SECONDS * 1000;

  let models = 0;
  let alive = 0;
  let total = 0;
  let ok = 0;
  const ttfts: number[] = [];
  const tpsOut: number[] = [];

  for (const model of file.models) {
    models += 1;
    if (latestPointOf(model)?.ok) alive += 1;

    for (const point of model.series) {
      const ts = Date.parse(point.ts);
      if (Number.isNaN(ts) || ts < start || ts > end) continue;
      total += 1;
      if (!point.ok) continue;
      ok += 1;
      if (point.ttft !== null) ttfts.push(point.ttft);
      if (point.tps_out !== null) tpsOut.push(point.tps_out);
    }
  }

  return {
    models,
    alive,
    uptime24hPct: total === 0 ? null : (ok / total) * 100,
    p50Ttft: percentile(ttfts, 50),
    p95Ttft: percentile(ttfts, 95),
    medianTpsOut: percentile(tpsOut, 50),
    samples24h: total,
  };
}

/**
 * One row per model, ordered by health then id: alive first, then by id.
 * A model with no points is not alive and sorts with the failing rows —
 * its badge says "sem dados" instead of pretending it failed.
 */
export function modelHealthRows(file: SeriesFile): ModelHealthRow[] {
  const rows = file.models.map((model: ModelSeries): ModelHealthRow => {
    const latest = latestPointOf(model);
    return {
      id: model.id,
      alive: latest?.ok ?? false,
      latest,
      series: model.series,
      okPoints: model.series.filter((point) => point.ok).length,
      totalPoints: model.series.length,
    };
  });

  return rows.sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    return a.id.localeCompare(b.id);
  });
}

/** Human age in pt-BR, deterministic (input is the age in seconds). */
export function formatAge(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 45) return "agora";
  if (s < 60) return `há ${s} s`;
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86_400) return `há ${Math.round(s / 3600)} h`;
  return `há ${Math.round(s / 86_400)} d`;
}

/**
 * Clock of a timestamp in UTC. The page is server-rendered and the board
 * hydrates it: a local-time string would differ between server and browser,
 * so the displayed clock is pinned to UTC.
 */
export function formatUtcClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const hh = String(date.getUTCHours()).padStart(2, "0");
  const mm = String(date.getUTCMinutes()).padStart(2, "0");
  return `${hh}:${mm} UTC`;
}

/** Freshness from the age of the last point and the file's own cadence. */
export function freshnessState(ageSeconds: number, cadenceSeconds: number): Freshness {
  if (ageSeconds <= Math.max(cadenceSeconds, 1) * 2) return "live";
  if (ageSeconds <= HEALTH_LAGGING_AFTER_SECONDS) return "lagging";
  return "stale";
}
