import type { ReactNode } from "react";

/**
 * Badge — DESIGN.md §5: JetBrains Mono, 11 CAPS, closed set of categories.
 * Neutral for chrome, highlight (lime) for the state that matters on screen.
 */
export function StatusBadge({
  children,
  variant = "neutral",
}: {
  children: ReactNode;
  variant?: "neutral" | "highlight" | "mint" | "error";
}) {
  const styles = {
    neutral: "border-border-subtle bg-surface-raised text-text-secondary",
    highlight: "border-primary/40 bg-primary/8 text-primary",
    mint: "border-secondary/40 bg-secondary/10 text-secondary",
    error: "border-error/40 bg-error/10 text-error",
  }[variant];
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-1 font-mono text-label-mono uppercase leading-4 tracking-[0.06em] ${styles}`}
    >
      {children}
    </span>
  );
}

/** Technical label — the mono eyebrow of every section (DESIGN §2 type scale). */
export function MonoLabel({ children }: { children: ReactNode }) {
  return (
    <span className="font-mono text-label-mono uppercase leading-4 tracking-[0.06em] text-text-secondary">
      {children}
    </span>
  );
}