# PLAN — Bench Hub

> Lista de tarefas. `[-]` em curso, `[x]` feito (com evidência), `[ ]` aberta.
> Formato e fluxo: `AGENTS.md`. Lei visual: `DESIGN.md`.

## Fase 0 — Scaffold e SDD

- [x] Scaffold Next 16 + TS + Tailwind 4 (create-next-app, Turbopack, src/)
- [x] Tokens matrix (`themes/matrix/tokens.css` -> `src/app/theme.css`) + base em `globals.css`
- [x] Fontes (Manrope / JetBrains Mono / Playfair) no `layout.tsx` + metadata pt-BR + themeColor
- [x] SDD do app (APP, APP-STACK) + PLAN/BACKLOG; DESIGN.md/AGENTS.md/stacks do template intactos

## Fase 1 — Feature benchmark + UI

- [x] Slice `src/features/benchmark/`: domínio (tipos da rodada), `queries.ts` (leitura do snapshot com `'use cache'`), schema Zod do snapshot
- [x] `scripts/export-round.mjs`: JSONL (/tmp/opencode) -> `snapshots/<data>.json` + rodada atual
- [x] Snapshot inicial exportado (2026-11-30: 20 modelos, 10 vivos/10 mortos) da rodada de 30/11/2026
- [x] UI `shared/ui`: stat card, badge de status, tabela densa, label mono (tokens only)
- [x] Página `/`: hero + 4 KPIs + ranking (build: 25 rotas, 21 detalhes estáticos) hero enxuto + KPIs (modelos vivos, mortos, rodada) + ranking (ordem por wall/tok/s)
- [x] Página `/modelo/[id]`: detalhe do modelo (métricas + histórico das rodadas + motivo da morte)
- [x] Estados vazios (sem rodada) desenhados desenhados (DESIGN §6.6)
- [x] Responsive: spec Playwright dos 3 viewports em tests/e2e (roda no CI) sem scroll horizontal, alvos 44px, piso 13px (spec em `tests/e2e/`)
- [x] Gates: tsc + vitest(3/3) + build locais; remoto corrigido (@playwright/test devDep) + `npx tsc --noEmit` + lint

## Fase 2 — Repo, CI e deploy

- [x] Repo GitHub + push (marcelinosandroni/bench-hub) (identidade marcelinosandroni)
- [x] Projeto Vercel + deploy produção: bench-hub-ten.vercel.app
- [x] Smoke pós-deploy: home 200 + detalhe 200 + tokens matrix no CSS de produção, ranking renderiza, detalhe de 1 modelo)

## Fase 3 — Design (OpenDesign local)

- [ ] Passe no Od (127.0.0.1:7456): BLOQUEADO — Od precisa de sign-up/chave de IA do usuário; enquanto isso o design segue a lei do DESIGN.md
- [ ] Incorporar o que sobreviver à lei do DESIGN.md (o Od sugere, o token manda)

## Fase 5 — Health em série dos modelos NVIDIA NIM

- [x] [TASK-5-1 — Foundation: contract, schemas, pnpm baseline, CI](./tasks/phase-5/TASK-5-1.md) (evidência no arquivo)
- [x] [TASK-5-2 — Health UI: sparkline, health board, `/saude`, e2e 3 viewports](./tasks/phase-5/TASK-5-2.md) (evidência no arquivo)
- [x] [TASK-5-3 — Collector, publisher, crontab tick and Vercel env](./tasks/phase-5/TASK-5-3.md) (evidência no arquivo)
- [x] [TASK-5-4 — Ranking with a moving window: aggregates, chips and window table on `/`](./tasks/phase-5/TASK-5-4.md) (evidência no arquivo)
- [x] [TASK-5-5 — 5-minute cadence and probe parameters: 100 tokens, 60s timeout, 3 attempts](./tasks/phase-5/TASK-5-5.md) (evidência no arquivo)

## Backlog (fora desta entrega)

Ver `BACKLOG.md`.