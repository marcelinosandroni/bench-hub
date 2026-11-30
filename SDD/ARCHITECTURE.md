# ARCHITECTURE — Bench Hub

> Limites de módulo: `stacks/architecture.md`. Estrutura: `stacks/next.md §2`.
> **Um slice de domínio**: `benchmark`. O app é um painel de leitura; a coleta
> acontece no host (skill `model-benchmark`) e entra no repo como snapshot.

## Fluxo do dado

```text
host: /tmp/opencode/<modo>.jsonl      (skill model-benchmark, rodadas medidas)
   │  scripts/export-round.mjs  (roda no host, commita)
   ▼
repo: src/features/benchmark/infrastructure/snapshots/<AAAA-MM-DD>.json
   │  features/benchmark/queries.ts   ("use cache"; Zod na fronteira)
   ▼
UI:   app/page.tsx (ranking)  ·  app/modelo/[id]/page.tsx (detalhe)
```

Regras decorrentes:

1. **`app/` só roteia.** Página delega para `features/benchmark/ui/*` e lê por
   `queries.ts` — zero fetch/fs em `page.tsx`.
2. **Snapshot é contrato versionado.** Schema em
   `features/benchmark/domain/round.ts`; leitura que não valida é bug.
3. **Host → repo, nunca host → runtime.** A Vercel não acessa a caixa; dado
   velho é melhor que dado indisponível.
4. **`shared/ui` é genérico** (stat card, badge, tabela) — nenhum substantivo de
   domínio no nome (lei de reuso do `DESIGN.md`).
5. **Sem dependência nova sem ADR** (`APP-STACK.md §3`).