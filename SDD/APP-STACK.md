# Bench Hub — Stack e Limites

> O que pode ser usado neste app. Base: a stack padrão do template
> ([stacks/next.md](./stacks/next.md)) mais a lei visual ([DESIGN.md](./DESIGN.md)).

## 1. Módulos

Um só deploy: app Next.js na Vercel. Sem backend, sem banco, sem cron.

| Módulo | Runtime | Porta | Persistência |
|---|---|---|---|
| app (Next 16, App Router) | Node 24 | — | Nenhuma (lê snapshot JSON do repo) |

## 2. Versões

| Peça | Versão | Observação |
|---|---|---|
| Next.js | 16.x (App Router, Turbopack) | Stack padrão do template |
| React | 19.x | Server Components por padrão |
| TypeScript | 5.x | Sem `any` em fronteira |
| Tailwind CSS | 4.x | Tokens do `DESIGN.md` em `src/app/theme.css` |
| Node | 24.x | Pinado no CI |

## 3. Bibliotecas aprovadas

- `next`, `react`, `react-dom`, `typescript`, `tailwindcss`, `@tailwindcss/postcss`.
- `zod` — validação do snapshot na fronteira de leitura (`queries.ts`).
- Testes: `vitest` (formato do snapshot) + `@playwright/test` **só no CI**
  (os 3 viewports de `DESIGN.md §4b`).
- Ícones: `lucide-react` (permitido pelo template).
- **Nada de biblioteca de UI além de shadcn** — e nesta fase, componentes
  próprios em `shared/ui` com os tokens (zero dependência de runtime).
- **Proibido:** Redux/Zustand, axios, CSS-in-JS, `next/legacy/image`,
  `middleware.ts` (é `proxy.ts`), route segment configs (`revalidate` etc.) —
  usar `'use cache'` (ver `stacks/next.md §6`).

## 4. Variáveis de ambiente

Nenhuma em runtime: o app é estático-plus-ISR lendo o snapshot do repo.
Snapshot é atualizado por commit (script no host), não por env.

## 5. Comandos

```bash
npm run build          # gate de build
npm run lint           # Biome/ESLint direto (next lint foi removido)
npx tsc --noEmit       # typecheck
node scripts/export-round.mjs   # no host: JSONL -> snapshot (commitado)
```