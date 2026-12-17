import type { Metadata } from "next";
import Link from "next/link";
import {
  getLatestRound,
  getMetricsSeed,
  getRanking,
  getRounds,
} from "@/features/benchmark/queries";
import { RankingTable } from "@/features/benchmark/ui/ranking-table";
import { RankingWindow } from "@/features/benchmark/ui/ranking-window";
import { EmptyState } from "@/shared/ui/empty-state";
import { MonoLabel, StatusBadge } from "@/shared/ui/status-badge";
import { StatCard } from "@/shared/ui/stat-card";

export const metadata: Metadata = {
  title: "Ranking medido dos modelos",
  description:
    "Quem responde, com que latência e com que velocidade de tokens — rodada sequencial, teto por request, sem paralelismo.",
};

export default async function Home() {
  const [ranking, latest, rounds, metricsSeed] = await Promise.all([
    getRanking(),
    getLatestRound(),
    getRounds(),
    getMetricsSeed(),
  ]);

  const alive = ranking.filter((m) => m.status === "vivo");
  const dead = ranking.filter((m) => m.status === "morto");
  const times = alive
    .map((m) => m.speed?.wall ?? null)
    .filter((w): w is number => w !== null);
  const fastest = times.length ? Math.min(...times) : null;
  const bestTps = alive.reduce<number | null>((acc, m) => {
    const v = m.speed?.tps_out ?? null;
    if (v === null) return acc;
    return acc === null ? v : Math.max(acc, v);
  }, null);

  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-gutter md:px-gutter-desktop">
      {/* Nav rail — glass, hairline (DESIGN §3) */}
      <nav className="sticky top-0 z-10 -mx-gutter mb-space-2xl flex flex-wrap items-center justify-between gap-x-space-md gap-y-space-sm border-b border-border-subtle bg-surface-base/80 px-gutter py-space-md backdrop-blur-[12px] md:-mx-gutter-desktop md:px-gutter-desktop">
        <div className="flex min-w-0 items-center gap-space-md">
          <span className="font-sans text-headline-sm font-semibold text-text-primary">Bench Hub</span>
          <MonoLabel>modelos · provider nim</MonoLabel>
        </div>
        <div className="flex shrink-0 items-center gap-space-md">
          {latest ? <StatusBadge variant="highlight">rodada {latest.date}</StatusBadge> : null}
          <Link
            href="/saude"
            className="inline-flex min-h-11 items-center rounded border border-border-subtle px-3 font-mono text-label-mono uppercase tracking-[0.06em] text-text-secondary no-underline transition-colors duration-200 hover:border-border-prominent hover:text-text-primary"
          >
            saúde
          </Link>
        </div>
      </nav>

      {/* Hero — one focal element, one accent */}
      <header className="mb-space-xl">
        <MonoLabel>benchmark medido · {latest?.provider ?? "provider"}</MonoLabel>
        <h1 className="mt-space-sm font-sans text-display-hero-mobile font-extrabold leading-tight tracking-[-0.025em] text-text-primary md:text-display-hero md:leading-[72px] md:tracking-[-0.035em]">
          Ranking medido
          <span className="text-primary">.</span>
        </h1>
        <p className="mt-space-md max-w-[65ch] font-sans text-body-lg text-text-secondary">
          Cada número nasceu de um request real: sequencial, um por vez, teto duro por
          request. Nada de estimativa, tier por fama ou &ldquo;parecia bom&rdquo; — modelo
          morto continua no ranking, com o motivo.
        </p>
      </header>

      {/* KPI cluster */}
      <section className="mb-space-2xl grid grid-cols-2 gap-space-sm md:grid-cols-4 md:gap-space-md">
        <StatCard
          label="modelos vivos"
          value={String(alive.length)}
          note={`de ${ranking.length} descobertos`}
          status="live"
        />
        <StatCard
          label="mortos"
          value={String(dead.length)}
          note="404, 422, 500 ou timeout"
          status={dead.length ? "dead" : "neutral"}
        />
        <StatCard
          label="mais rápido"
          value={fastest !== null ? `${fastest.toFixed(2)}s` : "—"}
          unit="wall"
          note="rodada atual, 20 primos"
        />
        <StatCard
          label="tok/s visível"
          value={bestTps !== null ? bestTps.toFixed(1) : "—"}
          unit="máx"
          note="conteúdo, sem raciocínio"
        />
      </section>

      {/* Moving-window ranking (TASK-5-4): means per model over the selected
          window (3h / 6h / 12h / 24h / 1 week) from the remote series file,
          seeded server-side so the first paint has no hydration mismatch. */}
      <RankingWindow initial={metricsSeed} />

      {/* Snapshot daily ranking — kept as it was (TASK-5-4 does not change it):
          one measured round per day, columns status/model/tok/s/wall/ttft/rac. */}
      <section className="mb-space-2xl">
        <div className="mb-space-md flex items-baseline justify-between">
          <h2 className="font-sans text-headline-lg font-bold text-text-primary">Ranking</h2>
          <MonoLabel>
            {latest
              ? `${latest.date} · teto ${latest.teto_s}s · ${latest.sequencial ? "sequencial" : "paralelo"}`
              : "sem rodada"}
          </MonoLabel>
        </div>
        {ranking.length === 0 ? (
          <EmptyState label="sem rodada" title="Nenhuma rodada medida ainda.">
            Rode a skill{" "}
            <code className="font-mono text-code-inline text-text-primary">model-benchmark</code> no
            host e exporte o snapshot.
          </EmptyState>
        ) : (
          <div className="rounded-lg border border-border-subtle bg-surface-raised px-space-md py-space-sm md:px-space-lg">
            <RankingTable models={ranking} />
          </div>
        )}
      </section>

      {/* Method — the number is only honest with its method attached */}
      <footer className="mb-space-3xl border-t border-border-subtle pt-space-lg">
        <MonoLabel>método</MonoLabel>
        <p className="mt-space-sm max-w-[75ch] font-sans text-body-sm text-text-muted">
          {latest?.method ?? "—"} · tok/s medido sobre o tempo de geração (wall − ttft) ·
          raciocínio listado à parte porque infla o total sem servir a resposta · rodadas
          no repo: {rounds.map((r) => r.date).join(", ") || "nenhuma"}. Fonte: skill
          model-benchmark (host Hermes).
        </p>
      </footer>
    </main>
  );
}