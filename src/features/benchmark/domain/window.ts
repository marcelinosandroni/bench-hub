import { percentile } from "./health";
import type { MetricsPoint, SeriesFile } from "./metrics";

/**
 * Moving-window aggregates for the ranking (TASK-5-4).
 *
 * The window is anchored on the file's `generatedAt` — the "now" of the data,
 * not of the browser clock. Server render and hydration therefore compute the
 * same numbers byte for byte, and the window slides as the polled file advances.
 *
 * Failures count in `n` and `uptimePct` only: a failed point never enters the
 * TTFT / tok/s means, even if it carries a partial value.
 */

export interface WindowOption {
  id: string;
  /** Short label shown on the chip. */
  label: string;
  hours: number;
}

/** Reference windows of the ranking, in display order. */
export const WINDOWS: readonly WindowOption[] = [
  { id: "3h", label: "3h", hours: 3 },
  { id: "6h", label: "6h", hours: 6 },
  { id: "12h", label: "12h", hours: 12 },
  { id: "24h", label: "24h", hours: 24 },
  { id: "7d", label: "1 semana", hours: 168 },
] as const;

/** Default window of the ranking: the last 24 hours. */
export const DEFAULT_WINDOW_HOURS = 24;

const DEFAULT_WINDOW = WINDOWS[3] ?? { id: "24h", label: "24h", hours: DEFAULT_WINDOW_HOURS };

/** Option of a window in hours; unknown values fall back to the 24h default. */
export function windowOption(hours: number): WindowOption {
  return WINDOWS.find((w) => w.hours === hours) ?? DEFAULT_WINDOW;
}

/** Points whose timestamp falls inside `[now - hours, now]`, both ends inclusive. */
export function filterByWindow(
  points: readonly MetricsPoint[],
  hours: number,
  now: number | string,
): MetricsPoint[] {
  const endMs = typeof now === "number" ? now : Date.parse(now);
  if (Number.isNaN(endMs) || !(hours > 0)) return [];
  const startMs = endMs - hours * 3_600_000;
  return points.filter((point) => {
    const ts = Date.parse(point.ts);
    return !Number.isNaN(ts) && ts >= startMs && ts <= endMs;
  });
}

export interface WindowAggregate {
  /** Points in the window, ok and failed. */
  n: number;
  okCount: number;
  /** Share of ok points, 0–100; null when the window is empty. */
  uptimePct: number | null;
  avgTtft: number | null;
  p50Ttft: number | null;
  p95Ttft: number | null;
  avgTpsOut: number | null;
  /** Timestamp of the newest point in the window, or null when empty. */
  lastTs: string | null;
  /** Status of the newest point in the window, or null when empty. */
  lastOk: boolean | null;
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((acc, value) => acc + value, 0) / values.length;
}

/**
 * Aggregates a set of points. Only ok points feed TTFT and tok/s, so a failed
 * point with a partial value cannot contaminate the means; every point feeds
 * the sample count and the uptime rate.
 */
export function aggregateWindow(points: readonly MetricsPoint[]): WindowAggregate {
  let okCount = 0;
  let lastTs: string | null = null;
  let lastMs = Number.NEGATIVE_INFINITY;
  let lastOk: boolean | null = null;
  const ttfts: number[] = [];
  const tpsOut: number[] = [];

  for (const point of points) {
    const ts = Date.parse(point.ts);
    if (!Number.isNaN(ts) && ts > lastMs) {
      lastMs = ts;
      lastTs = point.ts;
      lastOk = point.ok;
    }
    if (!point.ok) continue;
    okCount += 1;
    if (point.ttft !== null) ttfts.push(point.ttft);
    if (point.tps_out !== null) tpsOut.push(point.tps_out);
  }

  return {
    n: points.length,
    okCount,
    uptimePct: points.length === 0 ? null : (okCount / points.length) * 100,
    avgTtft: mean(ttfts),
    p50Ttft: percentile(ttfts, 50),
    p95Ttft: percentile(ttfts, 95),
    avgTpsOut: mean(tpsOut),
    lastTs,
    lastOk,
  };
}

export interface ModelWindowRow extends WindowAggregate {
  id: string;
}

interface RankableRow {
  id: string;
  uptimePct: number | null;
  avgTtft: number | null;
}

/**
 * Default ranking of the window: availability (uptime) high to low, then
 * average TTFT low to high, then id. Rows without data sink to the bottom.
 */
export function compareWindowRows(a: RankableRow, b: RankableRow): number {
  const uptimeA = a.uptimePct ?? -1;
  const uptimeB = b.uptimePct ?? -1;
  if (uptimeA !== uptimeB) return uptimeB - uptimeA;
  const ttftA = a.avgTtft ?? Number.POSITIVE_INFINITY;
  const ttftB = b.avgTtft ?? Number.POSITIVE_INFINITY;
  if (ttftA !== ttftB) return ttftA - ttftB;
  return a.id.localeCompare(b.id);
}

/** One aggregated row per model of the file for the given window. */
export function modelWindowRows(
  file: SeriesFile,
  hours: number,
  now: number | string,
): ModelWindowRow[] {
  const rows = file.models.map((model) => ({
    id: model.id,
    ...aggregateWindow(filterByWindow(model.series, hours, now)),
  }));
  return rows.sort(compareWindowRows);
}
