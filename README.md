# Bench Hub

Painel público do **ranking medido** dos modelos de chat do provider NVIDIA NIM:
quem responde, com que latência e com que velocidade de tokens — com o método e
o histórico das rodadas. Dado só de request real; modelo morto continua no
ranking, com o motivo.

- Stack: Next 16 (App Router, Turbopack) + React 19 + TypeScript + Tailwind 4,
  zero biblioteca de UI — componentes próprios com os tokens.
- Lei visual: [`SDD/DESIGN.md`](SDD/DESIGN.md) (matrix, dark-only). Regras do
  agente: [`SDD/AGENTS.md`](SDD/AGENTS.md). Stack: [`SDD/APP-STACK.md`](SDD/APP-STACK.md).
- Deploy: Vercel. CI (GitHub Actions): typecheck → unit → build → E2E nos 3
  viewports do DESIGN (390/768/1440).

## Atualizar o ranking (no host Hermes)

```bash
# 1. rodar a rodada (skill model-benchmark do host)
python3 ~/.hermes/skills/software-development/model-benchmark/scripts/health.py
python3 ~/.hermes/skills/software-development/model-benchmark/scripts/speed.py <ids...>

# 2. exportar o snapshot (JSONL -> snapshots/<data>.json + consolidado)
node scripts/export-round.mjs --teto 45 --seq

# 3. commitar — o commit redeploya a Vercel
```

O app lê apenas `src/features/benchmark/infrastructure/snapshots/snapshot.json`
importado estaticamente: runtime não depende do host.

## Desenvolvimento

```bash
npm install
npm run dev            # localhost:3000
npm run build          # gate de build
npx tsc --noEmit       # typecheck
npx vitest --run       # contrato do snapshot
npx playwright test    # E2E (CI)
```