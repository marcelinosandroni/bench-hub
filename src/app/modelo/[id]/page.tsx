import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getModel, getModelHistory, getRanking, getRounds } from "@/features/benchmark/queries";
import { MonoLabel, StatusBadge } from "@/shared/ui/status-badge";
import { StatCard } from "@/shared/ui/stat-card";

const n = (v: number | null | undefined, digits = 2) =>
  v === null || v === undefined ? "—" : v.toFixed(digits);

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  return { title: decodeURIComponent(id) };
}

/** Static data: every known model id prerenders at build — no runtime host access. */
export async function generateStaticParams() {
  const ranking = await getRanking();
  return ranking.map((m) => ({ id: encodeURIComponent(m.id) }));
}

export default async function ModelPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const modelId = decodeURIComponent(id);
  const [model, history, rounds] = await Promise.all([
    getModel(modelId),
    getModelHistory(modelId),
    getRounds(),
  ]);

  if (!model) notFound();

  const speed = model.speed;
  const health = model.health;
  const dead = model.status === "morto";

  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-gutter md:px-gutter-desktop">
      <nav
        className="sticky top-0 z-10 -mx-gutter mb-space-2xl flex items-center justify-between border-b border-border-subtle px-gutter py-space-md backdrop-blur-[12px] md:-mx-gutter-desktop md:px-gutter-desktop"
        style={{ backgroundColor: "rgba(10,13,18,0.82)" }}
      >
        <Link
          href="/"
          className="min-h-[44px] font-mono text-label-mono uppercase tracking-[0.06em] text-text-secondary no-underline transition-colors duration-200 hover:text-primary"
        >
          ← ranking
        </Link>
        <div className="flex items-center gap-space-md">
          {latestDate(rounds) ? <StatusBadge variant="highlight">rodada {latestDate(rounds)}</StatusBadge> : null}
        </div>
      </nav>

      <header className="mb-space-xl">
        <MonoLabel>modelo</MonoLabel>
        <h1 className="mt-space-sm break-all font-mono text-headline-lg font-semibold leading-tight text-text-primary md:text-metric-stat md:leading-[52px]">
          {modelId}
        </h1>
        <div className="mt-space-md flex items-center gap-space-md">
          {dead ? (
            <StatusBadge variant="error">morto</StatusBadge>
          ) : (
            <StatusBadge variant="mint">vivo</StatusBadge>
          )}
          {dead && model.fail ? (
            <span className="font-mono text-code-inline text-error">{model.fail}</span>
          ) : null}
        </div>
      </header>

      <section className="mb-space-2xl grid grid-cols-2 gap-space-sm md:grid-cols-4 md:gap-space-md">
        <StatCard
          label="wall"
          value={speed ? `${n(speed.wall)}s` : "—"}
          note={speed ? "20 primos, teto da rodada" : undefined}
          status={dead ? "dead" : "live"}
        />
        <StatCard label="ttft" value={speed ? `${n(speed.ttft)}s` : "—"} note="1º token do provider" />
        <StatCard
          label="tok/s visível"
          value={n(speed?.tps_out ?? null, 1)}
          unit="conteúdo"
          note="sem tokens de raciocínio"
        />
        <StatCard
          label="tok/s total"
          value={n(speed?.tps_tot ?? null, 1)}
          unit="com rac"
          note={speed?.rac != null ? `${speed.rac} tok pensando` : undefined}
        />
      </section>

      <section className="mb-space-2xl">
        <h2 className="mb-space-md font-sans text-headline-md font-semibold text-text-primary">
          Saúde na rodada
        </h2>
        {health ? (
          <div className="rounded-lg border border-border-subtle bg-surface-raised p-space-md font-mono text-code-inline text-text-secondary md:p-space-lg">
            health: {health.ok ? "respondeu" : "falhou"} · wall {n(health.wall)}s · ttft{" "}
            {n(health.ttft)}s · tokens saída {health.out ?? "—"} · raciocínio{" "}
            {health.rac ?? "—"}
            {health.ok ? "" : ` · motivo: ${model.fail}`}
          </div>
        ) : (
          <p className="font-sans text-body-md text-text-muted">
            Sem registro de health nesta rodada.
          </p>
        )}
      </section>

      <section className="mb-space-3xl">
        <h2 className="mb-space-md font-sans text-headline-md font-semibold text-text-primary">
          Histórico ({history.length} {history.length === 1 ? "rodada" : "rodadas"})
        </h2>
        {history.length === 0 ? (
          <p className="font-sans text-body-md text-text-muted">
            Primeira aparição do modelo — ainda não há histórico.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border-subtle bg-surface-raised px-space-md py-space-sm md:px-space-lg">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle">
                  {["rodada", "status", "wall", "ttft", "tok/s visível", "tok/s total", "raciocínio"].map(
                    (h) => (
                      <th
                        key={h}
                        className="pb-space-sm pr-space-md font-mono text-label-mono uppercase tracking-[0.06em] font-medium text-text-muted"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={`${h.id}-${i}`} className="border-b border-border-subtle/60 last:border-0">
                    <td className="py-space-sm pr-space-md font-mono text-code-inline text-text-secondary">
                      {rounds[i]?.date ?? "—"}
                    </td>
                    <td className="py-space-sm pr-space-md">
                      {h.status === "vivo" ? (
                        <StatusBadge variant="mint">vivo</StatusBadge>
                      ) : (
                        <StatusBadge variant="error">morto</StatusBadge>
                      )}
                    </td>
                    <td className="py-space-sm pr-space-md font-mono text-code-inline text-text-secondary">
                      {h.speed ? `${n(h.speed.wall)}s` : "—"}
                    </td>
                    <td className="py-space-sm pr-space-md font-mono text-code-inline text-text-secondary">
                      {h.speed ? `${n(h.speed.ttft)}s` : "—"}
                    </td>
                    <td className="py-space-sm pr-space-md font-sans text-body-md text-text-primary">
                      {n(h.speed?.tps_out ?? null, 1)}
                    </td>
                    <td className="py-space-sm pr-space-md font-sans text-body-md text-text-secondary">
                      {n(h.speed?.tps_tot ?? null, 1)}
                    </td>
                    <td className="py-space-sm pr-space-md font-mono text-code-inline text-text-muted">
                      {h.speed?.rac != null ? `${h.speed.rac}` : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <footer className="mb-space-3xl border-t border-border-subtle pt-space-lg">
        <MonoLabel>método</MonoLabel>
        <p className="mt-space-sm max-w-[75ch] font-sans text-body-sm text-text-muted">
          Request stateless, um por vez, teto duro por request; tok/s sobre o tempo de
          geração (wall − ttft). Tokens de raciocínio inflam o total sem servir à
          resposta — por isso o visível aparece em destaque. Fonte: skill
          model-benchmark (host Hermes).
        </p>
      </footer>
    </main>
  );
}

function latestDate(rounds: { date: string }[]): string | null {
  return rounds.at(-1)?.date ?? null;
}