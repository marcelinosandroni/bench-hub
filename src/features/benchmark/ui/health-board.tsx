"use client";

import { useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/shared/ui/empty-state";
import { Sparkline } from "@/shared/ui/sparkline";
import { rangeOf } from "@/shared/ui/sparkline-path";
import { StatCard } from "@/shared/ui/stat-card";
import { MonoLabel, StatusBadge } from "@/shared/ui/status-badge";
import {
  freshnessState,
  formatAge,
  formatUtcClock,
  HEALTH_POLL_MS,
  modelHealthRows,
  summarizeHealth,
  type ModelHealthRow,
} from "../domain/health";
import { buildRemoteSeriesUrl, parseSeriesFile, type MetricsPoint, type SeriesFile } from "../domain/metrics";

type SyncState = "pending" | "ok" | "offline";

const FETCH_TIMEOUT_MS = 8_000;
const AGE_TICK_MS = 30_000;

const ttftOf = (point: MetricsPoint): number | null => (point.ok ? point.ttft : null);
const tpsOf = (point: MetricsPoint): number | null => (point.ok ? point.tps_out : null);

const fmt = (value: number | null, digits: number): string =>
  value === null ? "—" : value.toFixed(digits);

function rangeText(series: readonly MetricsPoint[], accessor: (p: MetricsPoint) => number | null): string {
  const { min, max, count } = rangeOf(series, accessor);
  if (min === null || max === null) return "sem dados";
  return `${min.toFixed(2)}–${max.toFixed(2)} · ${count} pt`;
}

/**
 * Health board — client island of /saude. Receives the seed from the server
 * (so the first paint is complete and deterministic) and polls the remote
 * series file on the contract cadence (HEALTH_POLL_MS). A failed poll or a 404 keeps the last known data
 * and flips a discreet freshness indicator; nothing is blanked.
 */
export function HealthBoard({ initial }: { initial: SeriesFile }) {
  const [file, setFile] = useState<SeriesFile>(initial);
  const [sync, setSync] = useState<SyncState>("pending");
  const [nowMs, setNowMs] = useState<number | null>(null);

  // Clock starts on mount only: the server render has no "now", so the first
  // client render matches the server byte for byte (no hydration mismatch).
  useEffect(() => {
    const tick = (): void => setNowMs(Date.now());
    // Deferred to the next task: the first render (server and client) has no
    // "now", so hydration matches byte for byte.
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, AGE_TICK_MS);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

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
    const id = setInterval(() => void poll(), HEALTH_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const summary = useMemo(() => summarizeHealth(file), [file]);
  const rows = useMemo(() => modelHealthRows(file), [file]);

  const ageSeconds =
    nowMs === null ? null : Math.max(0, Math.round((nowMs - Date.parse(file.generatedAt)) / 1000));
  const freshness = ageSeconds === null ? null : freshnessState(ageSeconds, file.cadenceSeconds);
  const dotTone =
    sync === "offline" || freshness === "stale"
      ? "bg-error"
      : freshness === "live" && sync === "ok"
        ? "bg-secondary"
        : "bg-text-muted";
  const syncLabel = sync === "ok" ? "ao vivo" : sync === "offline" ? "offline · últimos dados" : "sincronizando";

  if (rows.length === 0) {
    return (
      <EmptyState label="sem série" title="Nenhuma leitura de saúde ainda.">
        O arquivo de série ainda não tem modelos. O painel volta a ler o remoto a cada {file.cadenceSeconds}s.
      </EmptyState>
    );
  }

  return (
    <div>
      {/* Freshness bar — discrete, token-coloured, deterministic first paint */}
      <div className="mb-space-lg flex flex-wrap items-center gap-x-space-md gap-y-space-xs">
        <div className="flex min-w-0 items-center gap-space-sm">
          <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${dotTone}`} aria-hidden />
          <MonoLabel>
            série de saúde · {file.providers.join(", ")} · {file.cadenceSeconds}s
          </MonoLabel>
        </div>
        <div className="flex flex-wrap items-center gap-x-space-sm font-mono text-label-mono uppercase leading-4 tracking-[0.06em] text-text-muted">
          <span role="status" aria-live="polite">
            {syncLabel}
          </span>
          <span aria-hidden>·</span>
          <span>{`dados de ${formatUtcClock(file.generatedAt)}`}</span>
          {ageSeconds !== null ? (
            <>
              <span aria-hidden>·</span>
              <span>{formatAge(ageSeconds)}</span>
            </>
          ) : null}
        </div>
      </div>

      {/* KPI cluster — each number carries its window and its caveat */}
      <section aria-label="indicadores das últimas 24 horas" className="mb-space-2xl">
        <div className="grid grid-cols-1 gap-space-sm sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 md:gap-space-md">
          <StatCard
            label="modelos vivos"
            value={`${summary.alive}/${summary.models}`}
            note="ok no último ponto de cada série"
            status={summary.alive > 0 ? "live" : "dead"}
          />
          <StatCard
            label="uptime 24h"
            value={summary.uptime24hPct === null ? "—" : summary.uptime24hPct.toFixed(1)}
            unit="%"
            note={
              summary.uptime24hPct === null
                ? "sem pontos nas últimas 24h"
                : `ok / total · ${summary.samples24h} pontos`
            }
            status={summary.uptime24hPct !== null && summary.uptime24hPct >= 99 ? "live" : "neutral"}
          />
          <StatCard
            label="p50 ttft"
            value={fmt(summary.p50Ttft, 2)}
            unit="s"
            note={summary.p50Ttft === null ? "sem amostra ok em 24h" : "metade dos ok abaixo disso"}
          />
          <StatCard
            label="p95 ttft"
            value={fmt(summary.p95Ttft, 2)}
            unit="s"
            note={summary.p95Ttft === null ? "sem amostra ok em 24h" : "cauda lenta dos ok"}
          />
          <StatCard
            label="median tok/s"
            value={fmt(summary.medianTpsOut, 1)}
            unit="tok/s"
            note={summary.medianTpsOut === null ? "sem amostra ok em 24h" : "tps_out mediano dos ok"}
          />
        </div>
      </section>

      {/* One card per model: status, latest point, TTFT and tok/s sparklines */}
      <section aria-labelledby="modelos-saude" className="mb-space-2xl">
        <div className="mb-space-md flex flex-wrap items-baseline justify-between gap-space-sm">
          <h2 id="modelos-saude" className="font-sans text-headline-lg font-bold text-text-primary">
            Modelos
          </h2>
          <MonoLabel>
            {rows.length} modelos · vivos primeiro · falha é buraco na linha
          </MonoLabel>
        </div>
        <div className="grid grid-cols-1 gap-space-md md:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <ModelHealthCard key={row.id} row={row} />
          ))}
        </div>
      </section>
    </div>
  );
}

function ModelHealthCard({ row }: { row: ModelHealthRow }) {
  const { latest } = row;
  const badge = latest === null ? "neutral" : row.alive ? "mint" : "error";
  const badgeText = latest === null ? "sem dados" : row.alive ? "vivo" : "falha";

  return (
    <article className="min-w-0 rounded-lg border border-border-subtle bg-surface-raised p-space-md transition-colors duration-200 hover:border-border-prominent">
      <header className="flex flex-wrap items-start justify-between gap-space-sm">
        <div className="min-w-0">
          <h3 className="break-all font-mono text-code-inline text-text-primary">{row.id}</h3>
          <p className="mt-space-xs font-mono text-label-mono uppercase tracking-[0.06em] text-text-muted">
            {latest
              ? `último ${formatUtcClock(latest.ts)} · ok ${row.okPoints}/${row.totalPoints}`
              : "série vazia"}
          </p>
        </div>
        <StatusBadge variant={badge}>{badgeText}</StatusBadge>
      </header>

      <dl className="mt-space-md grid grid-cols-3 gap-space-sm">
        <div className="min-w-0">
          <dt className="font-mono text-label-mono uppercase tracking-[0.06em] text-text-muted">ttft</dt>
          <dd className="font-sans text-body-md text-text-primary">
            {latest?.ttft != null ? `${latest.ttft.toFixed(2)}s` : "—"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="font-mono text-label-mono uppercase tracking-[0.06em] text-text-muted">tok/s out</dt>
          <dd className="font-sans text-body-md text-text-primary">
            {latest?.tps_out != null ? latest.tps_out.toFixed(1) : "—"}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="font-mono text-label-mono uppercase tracking-[0.06em] text-text-muted">out</dt>
          <dd className="font-sans text-body-md text-text-secondary">
            {latest?.out != null ? `${latest.out} tok` : "—"}
          </dd>
        </div>
      </dl>

      {latest?.error ? (
        <p className="mt-space-sm break-words font-mono text-code-inline text-error">{latest.error}</p>
      ) : null}

      <div className="mt-space-md grid gap-space-md">
        <figure className="min-w-0">
          <figcaption className="mb-space-xs flex items-baseline justify-between gap-space-sm">
            <MonoLabel>ttft · s</MonoLabel>
            <span className="font-mono text-label-mono tracking-[0.06em] text-text-muted">
              {rangeText(row.series, ttftOf)}
            </span>
          </figcaption>
          <Sparkline points={row.series} accessor={ttftOf} label={`ttft de ${row.id}`} />
        </figure>
        <figure className="min-w-0">
          <figcaption className="mb-space-xs flex items-baseline justify-between gap-space-sm">
            <MonoLabel>tok/s out</MonoLabel>
            <span className="font-mono text-label-mono tracking-[0.06em] text-text-muted">
              {rangeText(row.series, tpsOf)}
            </span>
          </figcaption>
          <Sparkline points={row.series} accessor={tpsOf} label={`tok/s de ${row.id}`} />
        </figure>
      </div>
    </article>
  );
}
