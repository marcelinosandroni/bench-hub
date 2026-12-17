/**
 * Stat card — DESIGN.md §5: mono header (label-mono) with optional status dot,
 * the number (metric-stat) and an annotated subtext carrying unit, window and
 * caveat. A bare number is not a stat card: no annotation, no card.
 */
export function StatCard({
  label,
  value,
  unit,
  note,
  status,
}: {
  label: string;
  value: string;
  unit?: string;
  note?: string;
  status?: "live" | "dead" | "neutral";
}) {
  const dot =
    status === "live"
      ? "bg-secondary"
      : status === "dead"
        ? "bg-error"
        : "bg-text-muted";
  return (
    <div className="group relative overflow-hidden rounded-lg border border-border-subtle bg-surface-raised p-space-md transition-colors duration-200 hover:border-border-prominent hover:bg-surface-overlay focus-within:border-primary">
      <div
        className="pointer-events-none absolute inset-0 rounded-lg opacity-0 transition-opacity duration-200 group-hover:opacity-100"
        style={{
          backgroundImage: "radial-gradient(circle at 100% 0%, var(--kpi-accent-glow), transparent 55%)",
        }}
        aria-hidden
      />
      <div className="flex items-center gap-space-xs">
        {status ? <span className={`inline-block h-1.5 w-1.5 rounded-full ${dot}`} aria-hidden /> : null}
        <span className="font-mono text-label-mono uppercase tracking-[0.06em] text-text-secondary">
          {label}
        </span>
      </div>
      <div className="mt-space-sm flex items-baseline gap-space-xs">
        <span className="font-sans text-metric-stat-mobile font-bold leading-9 text-text-primary md:text-metric-stat md:leading-[52px]">
          {value}
        </span>
        {unit ? <span className="font-mono text-code-inline text-text-muted">{unit}</span> : null}
      </div>
      {note ? <p className="mt-space-xs font-sans text-body-sm text-text-muted">{note}</p> : null}
    </div>
  );
}