/**
 * Pure geometry of the inline SVG sparkline (`shared/ui/sparkline.tsx`).
 *
 * Kept out of the React file so the shape of the line can be unit-tested
 * without a DOM. Null values break the line: a gap, never a drop to zero.
 */

export interface SparklineOptions {
  width?: number;
  height?: number;
  padding?: number;
}

export interface SparklineGeometry {
  width: number;
  height: number;
  /** One `d` per contiguous run of at least two valid points. */
  segments: string[];
  /** Isolated valid points (a run of one) — drawn as a dot, not a line. */
  dots: Array<{ x: number; y: number }>;
  min: number | null;
  max: number | null;
  valid: number;
}

export interface SparklineRange {
  min: number | null;
  max: number | null;
  count: number;
}

export type SparklineAccessor<T> = (point: T) => number | null | undefined;

const round2 = (value: number): number => Math.round(value * 100) / 100;

function toValue<T>(point: T, accessor: SparklineAccessor<T>): number | null {
  const value = accessor(point);
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

/** Min/max/count over the valid values of a series — the axis readout. */
export function rangeOf<T>(points: readonly T[], accessor: SparklineAccessor<T>): SparklineRange {
  let min: number | null = null;
  let max: number | null = null;
  let count = 0;
  for (const point of points) {
    const value = toValue(point, accessor);
    if (value === null) continue;
    count += 1;
    if (min === null || value < min) min = value;
    if (max === null || value > max) max = value;
  }
  return { min, max, count };
}

/**
 * Maps values onto the SVG box. X spans the whole index range, so a null
 * keeps its slot and the line breaks around it without compressing time.
 */
export function buildSparkline<T>(
  points: readonly T[],
  accessor: SparklineAccessor<T>,
  options: SparklineOptions = {},
): SparklineGeometry {
  const width = options.width ?? 240;
  const height = options.height ?? 44;
  const padding = options.padding ?? 4;

  const values = points.map((point) => toValue(point, accessor));
  const valid = values.filter((value): value is number => value !== null);

  if (valid.length === 0) {
    return { width, height, segments: [], dots: [], min: null, max: null, valid: 0 };
  }

  const min = Math.min(...valid);
  const max = Math.max(...valid);
  const innerWidth = Math.max(1, width - padding * 2);
  const innerHeight = Math.max(1, height - padding * 2);
  const span = max - min;
  const lastIndex = values.length - 1;

  const xAt = (index: number): number =>
    lastIndex === 0 ? padding + innerWidth / 2 : padding + (index * innerWidth) / lastIndex;
  const yAt = (value: number): number =>
    span === 0 ? padding + innerHeight / 2 : padding + innerHeight - ((value - min) / span) * innerHeight;

  const segments: string[] = [];
  const dots: Array<{ x: number; y: number }> = [];
  let run: Array<{ x: number; y: number }> = [];

  const flush = (): void => {
    if (run.length === 1) {
      dots.push(run[0]!);
    } else if (run.length > 1) {
      segments.push(
        run.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" "),
      );
    }
    run = [];
  };

  values.forEach((value, index) => {
    if (value === null) {
      flush();
      return;
    }
    run.push({ x: round2(xAt(index)), y: round2(yAt(value)) });
  });
  flush();

  return { width, height, segments, dots, min, max, valid: valid.length };
}
