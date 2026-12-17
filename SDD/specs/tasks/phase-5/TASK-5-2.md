# ✅ TASK-5-2 — NIM health UI: sparkline, health board and `/saude`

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

The UI front of the NIM health series: a token-only inline SVG sparkline, the client
health board (`/saude`) that polls the remote series file every 60s and degrades to the
last known data, the page that hosts it, the `Saúde` link in the home nav, unit tests
and the three-viewport E2E audit. No collector, no publisher, no schema change.

## 📂 Where to touch

- [x] `src/shared/ui/sparkline-path.ts` — pure geometry (segments, dots, min/max, range)
- [x] `src/shared/ui/sparkline.tsx` — inline SVG, `var(--color-*)` only, null = gap, `aria-label`, fluid width
- [x] `src/shared/ui/empty-state.tsx` — `EmptyState` primitive (DESIGN §6.6) in `shared/ui`
- [x] `src/features/benchmark/domain/health.ts` — `summarizeHealth`, `percentile`, `modelHealthRows`, `formatAge`, `formatUtcClock`, `freshnessState`, `HEALTH_POLL_MS`
- [x] `src/features/benchmark/ui/health-board.tsx` — `'use client'` board: 60s poll, StatCard KPIs, per-model cards with sparklines
- [x] `src/app/saude/page.tsx` — server component, metadata pt-BR, seed or `EmptyState`
- [x] `src/app/page.tsx` — `Saúde` link in the nav rail (44px), nav glass via token, `EmptyState` reused
- [x] `src/shared/ui/stat-card.tsx` — hover glow moved inside the card (no box outside the viewport)
- [x] `src/features/benchmark/ui/ranking-table.tsx` — model link is a 44px tap target
- [x] `tests/sparkline.test.ts`, `tests/health.test.ts` — unit tests
- [x] `tests/e2e/saude.spec.ts`, `tests/e2e/audit.ts`, `tests/e2e/ui.spec.ts` — 3 viewports + shared geometric audit
- [x] `playwright.config.ts` — `baseURL` + `webServer` (`next start -p 3100`) so the suite actually runs
- [x] `package.json` — `test:e2e` script
- [x] `SDD/specs/PLAN.md` — task marked `[x]`

## 🛠️ Micro-steps (dopamine checklist)

- [x] Step 1: pure sparkline geometry + unit tests (gaps, isolated dots, flat series, bounds)
- [x] Step 2: `Sparkline` SVG component on tokens + `EmptyState`
- [x] Step 3: `domain/health.ts` aggregates and formatting helpers + unit tests
- [x] Step 4: `HealthBoard` client island (seed as initial state, poll every 60s, fallback keeps data)
- [x] Step 5: `/saude` page + home nav link
- [x] Step 6: E2E across 390/768/1440 + make the pre-existing suite runnable and green
- [x] Step 7: gates + evidence pasted

## 🧪 Acceptance criteria (BEHAVIOUR, not commands)

- [x] `Sparkline` renders an inline `<svg role="img">` with an `aria-label`, colours only via `var(--color-*)`, and no library dependency
- [x] A `null` (or failed point, via the accessor) breaks the line and keeps its time slot; a run of one valid point renders as a dot, never a line to zero
- [x] A flat series is centred instead of dividing by zero; an all-null series renders the `sem dados` fallback
- [x] The sparkline is fluid (`w-full`, viewBox aspect) and stays inside its card at 390/768/1440
- [x] `HealthBoard` starts from the `initial` `SeriesFile` prop; the first client render equals the server render (no `Date.now()` in render; clock is UTC)
- [x] Every 60s the board calls `fetch(buildRemoteSeriesUrl('series') + '?t=' + Date.now(), { cache: 'no-store' })` and validates the body with `parseSeriesFile`
- [x] A 404 / network failure / invalid body keeps the last data on screen and flips the indicator to `offline · últimos dados`; a success flips it to `ao vivo`
- [x] The indicator always shows `dados de HH:MM UTC` from `generatedAt`; the relative age only appears after mount
- [x] KPIs via `StatCard` (label-mono header + number + mandatory note): models alive X/N, 24h uptime %, p50 TTFT, p95 TTFT, median tok/s — each with its window and caveat
- [x] Uptime counts failed points in the denominator and keeps them out of TTFT/tok/s; a window with no points shows `—` and says so in the note
- [x] One card per model: `StatusBadge` (vivo / falha / sem dados), latest point (`latestPointOf`) metrics and error, TTFT and tok/s sparklines with min–max/count readout and last-point clock
- [x] Models are ordered by health then id (alive first, then id ascending)
- [x] `/saude` is a server component with pt-BR `metadata`, the same nav/footer register as the home page, and `EmptyState` when the seed has no models
- [x] The home nav has a visible `saúde` link (≥44px) to `/saude`; `/saude` links back to `/`
- [x] No hex/rgba literal in any new component; every colour is a token or CSS variable
- [x] E2E visits `/saude` at 390, 768 and 1440: heading visible, `scrollWidth <= clientWidth`, no uncontained offender, every `a`/`button` ≥ 44×44
- [x] E2E stubs the remote file to 404 and asserts the fallback indicator and the seed still rendering

## 🔒 Security checklist (any action, query, route or proxy)

- [x] No Server Action or API route added
- [x] Authorization: none — public data, no auth (APP.md rule 6)
- [x] `proxy.ts` untouched
- [x] No secret or env value added; only the public raw GitHub URL already exported by `domain/metrics.ts`
- [x] The remote payload is validated with `parseSeriesFile` at the boundary; an invalid body is treated as a failed poll, not rendered
- [x] Remote fetch is `cache: 'no-store'` with an 8s `AbortSignal.timeout`; no user input reaches the URL

## 🏁 Definition of Done (success criteria)

- [x] `pnpm run typecheck` → exit 0
- [x] `pnpm run lint` → 0 errors, 0 warnings
- [x] `pnpm run test` → 4 files, 46 passed
- [x] `pnpm run build` → ✓ Compiled successfully; `/saude` prerendered static (26 pages)
- [x] `pnpm exec playwright test` → 22 passed (both projects × 11 tests)
- [x] Every acceptance criterion above has a test that would fail without this change
- [x] Zero `any` in the new code
- [x] No dead code: every helper in `sparkline-path.ts` and `domain/health.ts` is exercised by a unit test or imported by the board/page
- [x] Green evidence pasted below
- [x] `specs/PLAN.md` updated to `[x]`

## 🧾 Evidence (real output)

```
$ pnpm run typecheck
$ tsc --noEmit
exit 0

$ pnpm run lint
$ eslint
exit 0

$ pnpm run test
 Test Files  4 passed (4)
      Tests  46 passed (46)
exit 0

$ pnpm run build
✓ Compiled successfully in 5.1s
  Finished TypeScript in 4.4s
✓ Generating static pages using 1 worker (26/26) in 622ms
Route (app)
┌ ○ /
├ ○ /_not-found
├   /modelo/[id]
└ ○ /saude
exit 0

$ CI=1 pnpm exec playwright test
Running 22 tests using 1 worker
  22 passed (8.7s)
exit 0
```

Post-build DOM audit of `/saude` (production server, remote stubbed to 404):

```
mobile  {"h1":"Saúde dos modelos.","articles":2,"svgs":4,"status":"offline · últimos dados","scrollWidth":390,"clientWidth":390}
desktop {"h1":"Saúde dos modelos.","articles":2,"svgs":4,"status":"offline · últimos dados","scrollWidth":1440,"clientWidth":1440}

cards: [stepfun-ai/step-5-preview → badge "vivo", 408×363, overflowingChildren: []; nvidia/nemotron-3-ultra-550b → badge "falha", 408×363, overflowingChildren: []]
kpi: ["modelos vivos 1/2 · ok no último ponto de cada série", "uptime 24h 66.7% · ok / total · 6 pontos",
      "p50 ttft 1.31s", "p95 ttft 3.02s", "median tok/s 22.1 tok/s"]
sparklines: path "M 4 40 L 120 4" with stroke "var(--color-secondary)"; failed points render as gaps (no path) and isolated ok points as dots
```

## 📝 Notes

- The board owns the KPI `StatCard` cluster (not the server page): they must follow the
  polled file, and duplicating the same numbers in two places would let them drift. The
  page renders the heading, the seed or `EmptyState`, the board and the method footer.
- Hydration: the first render uses only the `initial` prop and a UTC clock derived from
  `generatedAt`; `Date.now()` is read after mount (deferred timer), so server and client
  markup match.
- Remote fallback is the expected path today: the `metrics-data` branch is not published
  yet, so the first poll 404s and the indicator reads `offline · últimos dados` while the
  seed stays on screen. No error state replaces the data.
- Pre-existing E2E debt surfaced by making the suite runnable (it had no `baseURL` /
  `webServer`, so it never ran):
  - `StatCard`'s hover glow was a `-right-12` circle leaking past the card box; it is now
    an `inset-0` radial gradient on the `--kpi-accent-glow` token.
  - Ranking model links were ~20px tall; they are now `inline-flex min-h-11` (44px).
  - The geometric audit moved to `tests/e2e/audit.ts` and now ignores boxes contained
    by an `overflow-x` ancestor (the dense table inside `overflow-x-auto`); the hard
    `scrollWidth <= clientWidth` assertion is unchanged.
- `playwright.config.ts` drives `next start -p 3100` (needs `pnpm run build` first);
  the CI workflow already builds before running Playwright, so no CI change is needed.
