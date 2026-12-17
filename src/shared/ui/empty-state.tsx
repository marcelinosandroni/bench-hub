import type { ReactNode } from "react";
import { MonoLabel } from "./status-badge";

/**
 * Empty state — DESIGN.md §6.6: an empty list is a state with something to
 * say, not a blank. Mono eyebrow, one sentence of what is missing, and the
 * way forward (children).
 */
export function EmptyState({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border-subtle bg-surface-raised p-space-xl text-center">
      <MonoLabel>{label}</MonoLabel>
      <p className="mt-space-sm font-sans text-headline-sm font-semibold text-text-primary">{title}</p>
      {children ? (
        <p className="mx-auto mt-space-sm max-w-[65ch] font-sans text-body-md text-text-secondary">
          {children}
        </p>
      ) : null}
    </div>
  );
}
