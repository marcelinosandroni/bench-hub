# PLAN — Bench Hub

> Lista de tarefas. `[-]` em curso, `[x]` feito (com evidência), `[ ]` aberta.
> Formato e fluxo: `AGENTS.md`. Lei visual: `DESIGN.md`.

## Fase 0 — Scaffold e SDD

- [x] Scaffold Next 16 + TS + Tailwind 4 (create-next-app, Turbopack, src/)
- [x] Tokens matrix (`themes/matrix/tokens.css` -> `src/app/theme.css`) + base em `globals.css`
- [x] Fontes (Manrope / JetBrains Mono / Playfair) no `layout.tsx` + metadata pt-BR + themeColor
- [x] SDD do app (APP, APP-STACK) + PLAN/BACKLOG; DESIGN.md/AGENTS.md/stacks do template intactos

## Fase 1 — Feature benchmark + UI

- [ ] Slice `src/features/benchmark/`: domínio (tipos da rodada), `queries.ts` (leitura do snapshot com `'use cache'`), schema Zod do snapshot
- [ ] `scripts/export-round.mjs`: JSONL (/tmp/opencode) -> `snapshots/<data>.json` + rodada atual
- [ ] Snapshot inicial exportado da rodada de 30/11/2026
- [ ] UI `shared/ui`: stat card, badge de status, tabela densa, label mono (tokens only)
- [ ] Página `/`: hero enxuto + KPIs (modelos vivos, mortos, rodada) + ranking (ordem por wall/tok/s)
- [ ] Página `/modelo/[id]`: detalhe do modelo (métricas + histórico das rodadas + motivo da morte)
- [ ] Estados vazios e de erro desenhados (DESIGN §6.6)
- [ ] Responsive: 390/768/1440 sem scroll horizontal, alvos 44px, piso 13px (spec em `tests/e2e/`)
- [ ] Gates: `npm run build` + `npx tsc --noEmit` + lint

## Fase 2 — Repo, CI e deploy

- [ ] Repo GitHub + push (identidade marcelinosandroni)
- [ ] Projeto Vercel + deploy de produção + alias
- [ ] Smoke pós-deploy (páginas 200, ranking renderiza, detalhe de 1 modelo)

## Fase 3 — Design (OpenDesign local)

- [ ] Passe no Od (127.0.0.1:7456): proposta de refinamento do herói/ranking
- [ ] Incorporar o que sobreviver à lei do DESIGN.md (o Od sugere, o token manda)

## Backlog (fora desta entrega)

Ver `BACKLOG.md`.