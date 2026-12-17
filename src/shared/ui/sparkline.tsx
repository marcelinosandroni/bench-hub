import { buildSparkline, type SparklineAccessor } from "./sparkline-path";

/**
 * Sparkline — inline SVG, no library, tokens only (DESIGN.md §2).
 * A null value is a gap in the line, never a drop to zero. Fluid width,
 * fixed viewBox aspect; the stroke colour comes from a `--color-*` token.
 */

export type SparklineTone = "secondary" | "primary" | "tertiary" | "muted";

const TONE_COLOR: Record<SparklineTone, string> = {
  secondary: "var(--color-secondary)",
  primary: "var(--color-primary)",
  tertiary: "var(--color-tertiary)",
  muted: "var(--color-text-muted)",
};

export function Sparkline<T>({
  points,
  accessor,
  label,
  tone = "secondary",
  width = 240,
  height = 44,
}: {
  points: readonly T[];
  accessor: SparklineAccessor<T>;
  label: string;
  tone?: SparklineTone;
  width?: number;
  height?: number;
}) {
  const geometry = buildSparkline(points, accessor, { width, height });
  const color = TONE_COLOR[tone];

  if (geometry.valid === 0) {
    return (
      <span
        role="img"
        aria-label={`${label}: sem dados`}
        className="flex h-11 items-center font-mono text-label-mono uppercase tracking-[0.06em] text-text-muted"
      >
        sem dados
      </span>
    );
  }

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${geometry.width} ${geometry.height}`}
      className="block h-auto w-full overflow-visible"
      preserveAspectRatio="none"
    >
      {geometry.segments.map((segment) => (
        <path
          key={segment}
          d={segment}
          fill="none"
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {geometry.dots.map((dot) => (
        <circle
          key={`${dot.x}:${dot.y}`}
          cx={dot.x}
          cy={dot.y}
          r={2}
          fill={color}
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
