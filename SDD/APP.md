# Bench Hub — Regras do App

> O que este app é. Stack: [`APP-STACK.md`](./APP-STACK.md). Lei visual: [`DESIGN.md`](./DESIGN.md).

## O que é

Um painel público que mostra o **ranking medido** dos modelos de chat do provider
(NVIDIA NIM), produzido pela skill `model-benchmark` deste host: quem responde,
com que latência e com que velocidade de tokens — com o método e as rodadas
anteriores visíveis, porque número sem método e sem histórico é decoração.

## Regras

1. **Dado só de rodada medida.** Nada de estimativa, tier por fama ou "parecia
   bom". Cada carta do ranking carrega unidade, janela de data e ressalva.
2. **Honestidade antes de estética.** Ausente é estado desenhado (`§6.6`), não
   buraco: rodada sem modelo morto continua listando o modelo como morto.
3. **Modelo morto continua no ranking.** Com `status = morto` e o motivo
   (`http 404`, `timeout > teto`). Esconder morto falseia o ranking.
4. **Comparar pelo campo certo.** `tok/s` de conteúdo (visível) e total
   (com raciocínio) são coisas diferentes e aparecem nos dois.
5. **Idioma:** UI em pt-BR (dono lê); código, identificadores, commits e docs
   do template em inglês (regra do template `AGENTS.md`, ADR do ConsigPort).
6. **Público de propósito.** Um painel de benchmark não tem segredo; sem login.
   O dado é de provider público de dev.
7. **Fora do escopo (v1):** executar benchmark pelo app, concorrência, auth,
   i18n, histórico maior que as rodadas gravadas no JSON.

## Fonte da verdade do dado

- Rodadas: JSONL em `/tmp/opencode/<modo>.jsonl` no host (skill `model-benchmark`).
- Snapshot: `src/features/benchmark/infrastructure/snapshots/*.json` — gerado por
  `scripts/export-round.mjs` (lê os JSONL, anexa rodada, grava). O app lê só o
  snapshot: runtime não depende do host (a Vercel não vê a caixa).