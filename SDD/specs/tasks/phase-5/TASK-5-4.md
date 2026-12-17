# ✅ TASK-5-4 — Ranking with a moving window

> 🛑 **FIXED RULE (AI agent, READ THIS):**
> 1. The dev has ADHD, time blindness, and zero patience for junk.
> 2. If the whole task takes more than 1 hour, **SPLIT IT INTO TWO TASKS NOW.**
> 3. Deliver one step of code, wait for it to be tested, and **only then** move to the
>    next one.
> 4. The task filename is always `TASK-PHASE-TASK` (e.g. `TASK-1.1.md`).
> 5. Always keep it in `tasks/` and in the phase subfolder (`tasks/phase-1/`).
> 6. **EDITING ABOVE THE LINE IS FORBIDDEN.** You are only allowed to fill in the data
>    BELOW the `---` line.

---

## 🎯 Task objective

Give `/` a moving-window view of the health series: pure window/aggregate functions
and a ranked table of per-model means (uptime, TTFT avg/p95, tok/s avg, samples) for
the selected window — 3h / 6h / 12h / 24h / 1 week, default 24h — fed by the remote
`series.json` with the server seed as the first paint. The snapshot daily ranking
stays exactly as it was.

## 📂 Where to touch

- [x] `src/features/benchmark/domain/window.ts` — `WINDOWS`, `DEFAULT_WINDOW_HOURS`, `filterByWindow`, `aggregateWindow`, `compareWindowRows`, `modelWindowRows`
- [x] `src/features/benchmark/ui/ranking-window.tsx` — client island: segmented chips, window table, 60s poll with cache-bust and seed fallback
- [x] `src/app/page.tsx` — server seed into `RankingWindow`, snapshot ranking untouched
- [x] `tests/window.test.ts` — unit tests of the window/aggregate functions
- [x] `tests/e2e/ranking-window.spec.ts` — chips, window switch, keyboard, 404 fallback, 3 viewports, 44px targets
- [x] `SDD/specs/PLAN.md` — phase 5 checklist

## 🛠️ Micro-steps (dopamine checklist)

- [x] Step 1: `window.ts` — reference windows `[3, 6, 12, 24, 168]` h, default 24h; `filterByWindow(points, hours, now)` inclusive on both ends; `aggregateWindow(points)` → `{n, okCount, uptimePct, avgTtft, p50Ttft, p95Ttft, avgTpsOut, lastTs, lastOk}`; failed points feed `n`/`uptimePct` only
- [x] Step 2: `modelWindowRows(file, hours, now)` + `compareWindowRows` — ordered by availability (uptime desc), then average TTFT (asc), then id; rows without data sink to the bottom
- [x] Step 3: `RankingWindow` client component — `'use client'`, initial state = server seed, window anchored on `file.generatedAt` (deterministic SSR/hydration), poll of `series.json` every 60s with `?t=<ms>` cache-bust, 404/error keeps last data and flags "seed local · remoto indisponível"; chips are native `<button>` with `aria-pressed`, `min-h-11 min-w-11`, `focus-visible` outline token
- [x] Step 4: table "média da janela selecionada" — modelo, status (último ponto da janela), uptime % (N ok de M), TTFT médio, p95 TTFT, tok/s médio, amostras; caption states window and ordering; no snapshot columns altered
- [x] Step 5: unit tests (`tests/window.test.ts`, 14 cases) and e2e (`tests/e2e/ranking-window.spec.ts`, 8 cases × 2 projects)

## 🧪 Acceptance criteria (BEHAVIOUR, not commands)

- [x] Given a point exactly on the window start, when `filterByWindow` runs, then it is included; a point 1ms older or newer than `now` is excluded
- [x] Given failed points with partial ttft/tps values, when `aggregateWindow` runs, then they count in `n` and `uptimePct` and never in `avgTtft`/`p50`/`p95`/`avgTpsOut`
- [x] Given an empty set or only failures, then uptime is `null` (empty) or `0` (failures) and all metric fields are `null`
- [x] Given the series file, when `/` loads, then 24h chip is `aria-pressed="true"`, the other four are `"false"`, and the table caption reads "média da janela selecionada · 24h"
- [x] Given the user activates 6h then 1 semana, then `aria-pressed` moves, the caption follows, and the aggregates change (24h: 3 ok de 4 / 75.0% → 6h: 2 ok de 3 / 66.7% → 1 semana: 4 ok de 5 / 80.0%)
- [x] Given keyboard only (focus + Enter/Space), the chips switch the window and the table updates
- [x] Given the remote file 404s, then the seed stays on screen, the status reads "seed local · remoto indisponível", and the chips keep working
- [x] Given 390, 768 and 1440 widths, then no horizontal page scroll; every `a`/`button` (chips included) has a box ≥ 44×44
- [x] Rows are ordered by uptime desc then average TTFT asc (fixture: beta/fast → alpha/slow → gamma/dead → delta/empty)
- [x] The snapshot daily ranking (`RankingTable`) renders unchanged below the moving-window section

## 🔒 Security checklist (any action, query, route or proxy)

- [x] No new route, Server Action, proxy or secret; client fetch reads the public raw `metrics/series.json` only
- [x] No `NVIDIA_API_KEY` or any env value reaches the client bundle
- [x] Remote JSON is parsed through `parseSeriesFile` (Zod boundary) before touching state; a malformed payload is treated as offline
- [x] Data contract untouched: `series.json` schema and publisher/collector/crontab not modified; cadence read from `cadenceSeconds` (fixture uses 300)
- [x] `/saude` untouched; no new UI/chart dependency

## 🏁 Definition of Done (success criteria)

- [x] `pnpm run typecheck` → exit 0
- [x] `pnpm run lint` → exit 0
- [x] `pnpm run test` → 58 passed (58)
- [x] `pnpm run build` → exit 0
- [x] `CI=1 pnpm exec playwright test` → 38 passed (38)
- [x] Every acceptance criterion above has a test that would fail without this change
- [x] Zero `any` in the new code; every new export is imported somewhere
- [x] Colours/styles use `src/app/theme.css` tokens only (no hex/rgba in the new component)
- [x] Green evidence pasted below
- [x] `specs/PLAN.md` updated to `[x]`

## 🧾 Evidence (real output)

```
$ pnpm run typecheck
$ tsc --noEmit
typecheck_exit=0

$ pnpm run lint
$ eslint
lint_exit=0

$ pnpm run test
 Test Files  5 passed (5)
      Tests  58 passed (58)
test_exit=0

$ pnpm run build
Route (app)
┌ ○ /
├ ○ /_not-found
├   /modelo/[id]
│ ├ ◐ /modelo/[id]
│ ├ ○ /modelo/nvidia%252Fnemotron-3.5-bolt-e4b
│ ├ ○ /modelo/nvidia%252Fnemotron-3-ultra-550b-a55b
│ └ ○ [+18 more paths]
└ ○ /saude
build_exit=0

$ CI=1 pnpm exec playwright test
Running 38 tests using 1 worker
  38 passed (14.1s)
e2e_exit=0
```

## 📝 Notes

- The window is anchored on the file's `generatedAt`, not the browser clock: server render and hydration compute the same numbers byte for byte, and the window slides as the polled file advances. The card states the anchor (`âncora HH:MM UTC`).
- Poll cadence is 60s fixed (cache-bust `?t=`), independent of `cadenceSeconds`; the cadence shown in the UI comes from the file (fixture/series can be 300s).
- The existing snapshot daily ranking (`RankingTable`) is kept exactly as it was; the new section sits above it ("Média móvel") and its rows have no links, so the old ranking/detail flows are unchanged.
- `latest.json` is not consumed by this task — `series.json` already carries the raw points and 5-minute buckets of the 7-day window.
