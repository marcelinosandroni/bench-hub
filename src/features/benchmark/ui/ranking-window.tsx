"use client";

import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/shared/ui/empty-state";
import { MonoLabel, StatusBadge } from "@/shared/ui/status-badge";
import { buildRemoteSeriesUrl, parseSeriesFile, type SeriesFile } from "../domain/metrics";
import {
  DEFAULT_WINDOW_HOURS,
  modelWindowRows,
  WINDOWS,
  windowOption,
  type ModelWindowRow,
} from "../domain/window";

type SyncState = "pending" | "ok" | "offline";

const FETCH_TIMEOUT_MS = 8_000;
/** Revalidate the remote series on the contract cadence with a cache-busting query string. */
const POLL_MS = 60_000;

const fmt = (value: number | null, digits: number): string =>
  value === null ? "—" : value.toFixed(digits);

/**
 * Ranking with a moving window (TASK-5-4). Client island of `/`:
 *
 * - receives the server seed so the first paint is complete and deterministic
 *   (no hydration mismatch: the window is anchored on the file's `generatedAt`,
 *   not on the browser clock);
 * - polls the remote `series.json` with cache-bust on the contract cadence; a failed poll or
 *   a 404 keeps the last known data and flags the fallback;
 * - shows the moving averages per model for the selected window (3h / 6h / 12h
 *   / 24h / 1 week; default 24h), ordered by availability then average TTFT.
 *
 * The snapshot daily ranking below it stays untouched.
 */
export function RankingWindow({ initial }: { initial: SeriesFile }) {
  const [file, setFile] = useState<SeriesFile>(initial);
  const [hours, setHours] = useState<number>(DEFAULT_WINDOW_HOURS);
  const [sync, setSync] = useState<SyncState>("pending");

  useEffect(() => {
    let cancelled = false;

    async function poll(): Promise<void> {
      try {
        const response = await fetch(`${buildRemoteSeriesUrl("series")}?t=${Date.now()}`, {
          cache: "no-store",
          signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        });
        if (!response.ok) throw new Error(`http ${response.status}`);
        const next = parseSeriesFile(await response.json());
        if (cancelled) return;
        setFile(next);
        setSync("ok");
      } catch {
        if (!cancelled) setSync("offline");
      }
    }

    void poll();
    const id = setInterval(() => void poll(), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  // Window anchored on the data's own clock: SSR and hydration match, and the
  // window slides as the polled file advances.
  const now = file.generatedAt;
  const rows = useMemo(() => modelWindowRows(file, hours, now), [file, hours, now]);
  const selected = windowOption(hours);
  const emptyWindow = rows.length > 0 && rows.every((row) => row.n === 0);

  const syncLabel =
    sync === "ok" ? "ao vivo" : sync === "offline" ? "seed local · remoto indisponível" : "sincronizando";

  return (
    <section aria-labelledby="media-movel" className="mb-space-2xl">
      <div className="mb-space-md flex flex-wrap items-baseline justify-between gap-space-sm">
        <h2 id="media-movel" className="font-sans text-headline-lg font-bold text-text-primary">
          Média móvel
        </h2>
        <MonoLabel>
          média da janela selecionada · série {file.cadenceSeconds}s · âncora {file.generatedAt.slice(11, 16)} UTC
        </MonoLabel>
      </div>

      <div className="mb-space-md flex flex-wrap items-center justify-between gap-x-space-md gap-y-space-sm">
        {/* Segmented control — chips are native buttons: ≥44px, aria-pressed, keyboard */}
        <div
          role="group"
          aria-label="janela de tempo"
          className="flex flex-wrap items-center gap-space-sm"
        >
          {WINDOWS.map((w) => {
            const active = w.hours === hours;
            return (
              <button
                key={w.id}
                type="button"
                aria-pressed={active}
                aria-controls="window-ranking-table"
                data-testid={`window-chip-${w.id}`}
                onClick={() => setHours(w.hours)}
                className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded border px-3 font-mono text-label-mono uppercase tracking-[0.06em] transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border-subtle text-text-secondary hover:border-border-prominent hover:text-text-primary"
                }`}
              >
                {w.label}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-space-sm font-mono text-label-mono uppercase leading-4 tracking-[0.06em] text-text-muted">
          <span role="status" aria-live="polite">
            {syncLabel}
          </span>
          <span aria-hidden>·</span>
          <span>{rows.length} modelos</span>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState label="sem série" title="Nenhuma leitura de saúde ainda.">
          O arquivo de série ainda não tem modelos. A tabela volta a ler o remoto a cada {file.cadenceSeconds}s.
        </EmptyState>
      ) : emptyWindow ? (
        <EmptyState label={`janela ${selected.label}`} title="Nenhuma leitura nesta janela.">
          O arquivo não tem pontos de {selected.label}. Escolha uma janela maior — a série cobre
          até 7 dias.
        </EmptyState>
      ) : (
        <div className="rounded-lg border border-border-subtle bg-surface-raised px-space-md py-space-sm md:px-space-lg">
          <div className="overflow-x-auto">
            <table
              id="window-ranking-table"
              data-testid="window-table"
              aria-label="média da janela selecionada"
              className="w-full min-w-[720px] border-collapse text-left"
            >
              <caption className="pb-space-sm text-left font-mono text-label-mono uppercase tracking-[0.06em] text-text-muted">
                média da janela selecionada · {selected.label} · ordenado por disponibilidade e
                ttft médio
              </caption>
              <thead>
                <tr className="border-b border-border-subtle">
                  <th scope="col" className="pb-space-sm pr-space-md font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
                    modelo
                  </th>
                  <th scope="col" className="pb-space-sm pr-space-md font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
                    status
                  </th>
                  <th scope="col" className="pb-space-sm pr-space-md text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
                    uptime
                  </th>
                  <th scope="col" className="pb-space-sm pr-space-md text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
                    ttft médio
                  </th>
                  <th scope="col" className="pb-space-sm pr-space-md text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
                    p95 ttft
                  </th>
                  <th scope="col" className="pb-space-sm pr-space-md text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
                    tok/s médio
                  </th>
                  <th scope="col" className="pb-space-sm text-right font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted">
                    amostras
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <WindowRow key={row.id} row={row} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function WindowRow({ row }: { row: ModelWindowRow }) {
  const badge =
    row.lastOk === null ? "neutral" : row.lastOk ? "mint" : "error";
  const badgeText = row.lastOk === null ? "sem dados" : row.lastOk ? "vivo" : "falha";

  return (
    <tr
      data-testid="window-row"
      data-model={row.id}
      className="border-b border-border-subtle/60 transition-colors duration-200 last:border-0 hover:bg-surface-overlay/60"
    >
      <td className="py-space-sm pr-space-md align-middle">
        <span className="break-all font-mono text-code-inline text-text-primary">{row.id}</span>
      </td>
      <td className="py-space-sm pr-space-md align-middle">
        <StatusBadge variant={badge}>{badgeText}</StatusBadge>
      </td>
      <td data-col="uptime" className="py-space-sm pr-space-md text-right align-middle">
        <span className="font-sans text-body-md text-text-primary">
          {row.uptimePct === null ? "—" : `${row.uptimePct.toFixed(1)}%`}
        </span>
        <span className="block font-mono text-label-mono uppercase tracking-[0.06em] text-text-muted">
          {row.okCount} ok de {row.n}
        </span>
      </td>
      <td data-col="ttft-avg" className="py-space-sm pr-space-md text-right align-middle font-mono text-code-inline text-text-secondary">
        {row.avgTtft === null ? "—" : `${row.avgTtft.toFixed(2)}s`}
      </td>
      <td data-col="ttft-p95" className="py-space-sm pr-space-md text-right align-middle font-mono text-code-inline text-text-secondary">
        {row.p95Ttft === null ? "—" : `${row.p95Ttft.toFixed(2)}s`}
      </td>
      <td data-col="tps-out" className="py-space-sm pr-space-md text-right align-middle font-sans text-body-md text-text-primary">
        {fmt(row.avgTpsOut, 1)}
      </td>
      <td data-col="samples" className="py-space-sm text-right align-middle font-mono text-code-inline text-text-muted">
        {row.n}
      </td>
    </tr>
  );
}
