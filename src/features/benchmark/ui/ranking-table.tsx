import Link from "next/link";
import type { ModelRound } from "../domain/round";
import { MonoLabel, StatusBadge } from "@/shared/ui/status-badge";

const n = (v: number | null | undefined, digits = 1) =>
  v === null || v === undefined ? "—" : v.toFixed(digits);

/**
 * Ranking table — dense data grid (DESIGN §4). Alive rows carry the signal;
 * dead rows stay grey and show the failure reason (APP.md rule 3: hiding dead
 * models falsifies the ranking). Columns: status, model, tok/s visible, tok/s
 * total, wall, TTFT, reasoning.
 */
export function RankingTable({ models }: { models: ModelRound[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-left">
        <thead>
          <tr className="border-b border-border-subtle">
            <th className="pb-space-sm pr-space-md font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
              status
            </th>
            <th className="pb-space-sm pr-space-md font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
              modelo
            </th>
            <th className="pb-space-sm pr-space-md text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
              tok/s visível
            </th>
            <th className="pb-space-sm pr-space-md text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
              tok/s total
            </th>
            <th className="pb-space-sm pr-space-md text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
              wall
            </th>
            <th className="pb-space-sm pr-space-md text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
              ttft
            </th>
            <th className="pb-space-sm pr-space-md text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
              raciocínio
            </th>
            <th className="pb-space-sm" />
          </tr>
        </thead>
        <tbody>
          {models.map((m) => {
            const speed = m.speed;
            const dead = m.status === "morto";
            return (
              <tr
                key={m.id}
                className="border-b border-border-subtle/60 transition-colors duration-200 last:border-0 hover:bg-surface-overlay/60"
              >
                <td className="py-space-sm pr-space-md align-middle">
                  {dead ? (
                    <StatusBadge variant="error">morto</StatusBadge>
                  ) : (
                    <StatusBadge variant="mint">vivo</StatusBadge>
                  )}
                </td>
                <td className="py-space-sm pr-space-md align-middle">
                  <Link
                    href={`/modelo/${encodeURIComponent(m.id)}`}
                    className={`inline-flex min-h-11 items-center font-mono text-code-inline no-underline transition-colors duration-200 hover:text-primary ${
                      dead ? "text-text-muted" : "text-text-primary"
                    }`}
                  >
                    {m.id}
                  </Link>
                </td>
                <td className="py-space-sm pr-space-md text-right font-sans text-body-md text-text-primary">
                  {n(speed?.tps_out ?? null)}
                </td>
                <td className="py-space-sm pr-space-md text-right font-sans text-body-md text-text-secondary">
                  {n(speed?.tps_tot ?? null)}
                </td>
                <td className="py-space-sm pr-space-md text-right font-mono text-code-inline text-text-secondary">
                  {speed ? `${n(speed.wall)}s` : "—"}
                </td>
                <td className="py-space-sm pr-space-md text-right font-mono text-code-inline text-text-secondary">
                  {speed ? `${n(speed.ttft)}s` : "—"}
                </td>
                <td className="py-space-sm pr-space-md text-right font-mono text-code-inline text-text-muted">
                  {speed?.rac != null ? `${speed.rac} tok` : "—"}
                </td>
                <td className="py-space-sm text-right">
                  {dead ? (
                    <span className="font-mono text-label-mono text-error">{m.fail}</span>
                  ) : (
                    <MonoLabel>detalhe →</MonoLabel>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}