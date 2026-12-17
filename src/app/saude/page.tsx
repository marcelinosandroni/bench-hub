import type { Metadata } from "next";
import Link from "next/link";
import {
  METRICS_AGGREGATE_WINDOW_SECONDS,
  METRICS_CADENCE_SECONDS,
  METRICS_RAW_WINDOW_SECONDS,
} from "@/features/benchmark/domain/metrics";
import { getMetricsSeed } from "@/features/benchmark/queries";
import { HealthBoard } from "@/features/benchmark/ui/health-board";
import { EmptyState } from "@/shared/ui/empty-state";
import { MonoLabel } from "@/shared/ui/status-badge";

export const metadata: Metadata = {
  title: "Saúde dos modelos",
  description:
    `Série de saúde dos modelos NVIDIA NIM: uptime, TTFT e velocidade de tokens a cada ${METRICS_CADENCE_SECONDS} segundos nas últimas ${METRICS_RAW_WINDOW_SECONDS / 3600} horas, com agregados de 5 minutos por ${METRICS_AGGREGATE_WINDOW_SECONDS / 86400} dias.`,
};

export default async function HealthPage() {
  const seed = await getMetricsSeed();
  const empty = seed.models.length === 0;

  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-gutter md:px-gutter-desktop">
      {/* Nav rail — glass, hairline (DESIGN §3), same register as the home rail */}
      <nav className="sticky top-0 z-10 -mx-gutter mb-space-2xl flex flex-wrap items-center justify-between gap-x-space-md gap-y-space-sm border-b border-border-subtle bg-surface-base/80 px-gutter py-space-md backdrop-blur-[12px] md:-mx-gutter-desktop md:px-gutter-desktop">
        <div className="flex min-w-0 items-center gap-space-md">
          <span className="font-sans text-headline-sm font-semibold text-text-primary">Bench Hub</span>
          <MonoLabel>saúde · série {seed.cadenceSeconds}s</MonoLabel>
        </div>
        <div className="flex shrink-0 items-center gap-space-md">
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded border border-border-subtle px-3 font-mono text-label-mono uppercase tracking-[0.06em] text-text-secondary no-underline transition-colors duration-200 hover:border-border-prominent hover:text-text-primary"
          >
            ← ranking
          </Link>
        </div>
      </nav>

      {/* Hero — one focal element, one accent */}
      <header className="mb-space-xl">
        <MonoLabel>séries de saúde · {seed.providers.join(", ")}</MonoLabel>
        <h1 className="mt-space-sm font-sans text-display-hero-mobile font-extrabold leading-tight tracking-[-0.025em] text-text-primary md:text-display-hero md:leading-[72px] md:tracking-[-0.035em]">
          Saúde dos modelos
          <span className="text-primary">.</span>
        </h1>
        <p className="mt-space-md max-w-[65ch] font-sans text-body-lg text-text-secondary">
          Cada ponto é uma leitura real do provider, a cada {seed.cadenceSeconds} segundos: ok ou
          falha, TTFT e velocidade de tokens. A linha quebra onde a leitura falhou — falha é buraco,
          não zero. O painel relê a série pública a cada {seed.cadenceSeconds} segundos; se o remoto não responder, fica o
          último dado conhecido.
        </p>
      </header>

      {empty ? (
        <div className="mb-space-2xl">
          <EmptyState label="sem série" title="Nenhuma leitura de saúde ainda.">
            O seed estático não tem modelos e o arquivo remoto (
            <code className="font-mono text-code-inline text-text-primary">metrics/series.json</code> no
            branch{" "}
            <code className="font-mono text-code-inline text-text-primary">metrics-data</code>) ainda
            não foi publicado pelo coletor.
          </EmptyState>
        </div>
      ) : (
        <HealthBoard initial={seed} />
      )}

      {/* Method — the number is only honest with its method attached */}
      <footer className="mb-space-3xl border-t border-border-subtle pt-space-lg">
        <MonoLabel>método</MonoLabel>
        <p className="mt-space-sm max-w-[75ch] font-sans text-body-sm text-text-muted">
          Contrato: um ponto a cada {seed.cadenceSeconds} s nas últimas {METRICS_RAW_WINDOW_SECONDS / 3600}h, agregados de 5 min por {METRICS_AGGREGATE_WINDOW_SECONDS / 86400} dias, teto de 400 KB
          por arquivo. Indicadores (24h) usam só as leituras do último dia da série; falhas contam no
          uptime e ficam fora de TTFT e tok/s. Fonte:{" "}
          <code className="font-mono text-code-inline text-text-muted">metrics/series.json</code> no
          branch <code className="font-mono text-code-inline text-text-muted">metrics-data</code>.
        </p>
      </footer>
    </main>
  );
}
