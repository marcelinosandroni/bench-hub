# ✅ TASK-5-1 — NIM health time-series metrics foundation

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

Foundation of the NIM health time-series panel: fixed data contract (schemas +
helpers), seed, pnpm/CI baseline and the task's spec — no UI, no collector, no publisher.

## 📂 Where to touch

- [x] `src/features/benchmark/domain/metrics.ts` — schemas + pure helpers of the contract
- [x] `src/features/benchmark/infrastructure/metrics/seed.json` — minimal static seed
- [x] `src/features/benchmark/queries.ts` — seed import + `buildRemoteSeriesUrl` re-export
- [x] `tests/metrics.test.ts` — unit tests of the contract
- [x] `package.json`, `pnpm-workspace.yaml`, `.github/workflows/ci.yml` — pnpm baseline
- [ ] `src/app/...` — route (routing only) — out of scope (later task)

## 🛠️ Micro-steps (dopamine checklist)

- [x] Step 1: pnpm baseline (`packageManager pnpm@12.15.0`, `zod` dependency, `package-lock.json` removed, CI on pnpm, TS pinned to 6.0.3 — typescript-eslint peer is `<6.1.0`)
- [x] Step 2: `domain/metrics.ts` — `SeriesFileSchema`, `LatestFileSchema`, parsers, `buildRemoteSeriesUrl`, `latestFromSeries`, `latestPointOf`
- [x] Step 3: `infrastructure/metrics/seed.json` + static import in `queries.ts` (`getMetricsSeed`, `getMetricsSeedLatest`)
- [x] Step 4: unit tests for the contract (`tests/metrics.test.ts`)
- [x] Step 5: gates green + evidence pasted

## 🧪 Acceptance criteria (BEHAVIOUR, not commands)

- [x] A `series.json` with `generatedAt`, `cadenceSeconds: 60`, `providers: ["nvidia"]` and per-model `series` validates; the shipped seed passes the same schema
- [x] Given a point with `ok: false`, when `error` is missing/null then parsing fails; when `error` is a short string (≤64 chars) then parsing succeeds and `ttft`/`tps_*` may be null
- [x] Given a point with `ok: true`, when `error` is a non-null string then parsing fails
- [x] Invalid input (non-ISO `ts`, negative `ttft`, non-integer `out`/`rac`, `cadenceSeconds: 0`, empty `id`, empty `providers`) → schema rejects it
- [x] Given a `latest.json` with a failed row, when parsed then `ok:false` + short `error` + null metrics are accepted; `ok:false` without `error` is rejected
- [x] `buildRemoteSeriesUrl()` returns `https://raw.githubusercontent.com/marcelinosandroni/bench-hub/metrics-data/metrics/series.json` and `buildRemoteSeriesUrl("latest")` the `latest.json` sibling
- [x] Given a series file, when `latestFromSeries` runs then it returns `ts = generatedAt` and one row per non-empty series with the last point's metrics
- [x] Given a schema mismatch, `parseSeriesFile`/`parseLatestFile` throw an error naming the file and the field path (no silent fallback)

## 🔒 Security checklist (any action, query, route or proxy)

- [x] No Server Action or route added by this task
- [x] Authorization: not applicable — public data, no auth (APP.md rule 6)
- [x] `proxy.ts` untouched
- [x] No secret, token or `.env` value added; only the public raw GitHub URL
- [x] Both static files and the remote file are validated with zod at the boundary

## 🏁 Definition of Done (success criteria)

- [x] `pnpm run typecheck` → exit 0
- [x] `pnpm run lint` → 0 errors, 0 warnings
- [x] `pnpm run test` → 18 passed (18)
- [x] `pnpm run build` → ✓ Compiled successfully
- [x] `pnpm run test:e2e` → not run locally (CI-only Playwright, no UI change in this task; `tests/e2e/ui.spec.ts` untouched)
- [x] Every acceptance criterion above has a test that would fail without this change
- [x] Coverage greps not applicable (no coverage script in this app)
- [x] Zero `any` in the new code
- [x] No dead code: `parseSeriesFile`, `parseLatestFile`, `latestPointOf`, `latestFromSeries`, `buildRemoteSeriesUrl`, `getMetricsSeed`, `getMetricsSeedLatest` exercised by `tests/metrics.test.ts` or imported by `queries.ts`
- [x] UI untouched — no colours/styles added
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
 Test Files  2 passed (2)
      Tests  18 passed (18)
exit 0

$ pnpm run build
✓ Compiled successfully in 5.8s
✓ Generating static pages using 1 worker (25/25) in 597ms
exit 0
```

## 📝 Baseline notes

- Dirty tree at start (`master`, 97f343c): `package.json` bumped next/react/tailwind/ts/eslint/vitest, `pnpm-lock.yaml` untracked, `package-lock.json` deleted. Those bumps were carried into this branch; `typescript` was pinned back to `^6.0.3` because `typescript-eslint@8.74` (via `eslint-config-next@16.5.0`) throws on TS 7.0.
- `zod@^4.6.7` declared in `dependencies` (was imported by `domain/round.ts` without a declaration).
- `tests/snapshot.test.ts` wall sort mirrored only `speed.wall`; `rankModels` falls back to `health.wall`. Fixed the test to use the same fallback (data was not changed).
- `eslint.config.mjs` ignores `SDD/**` (template docs + reference themes are not app code); unused `ReactNode` import removed from `stat-card.tsx` so lint is 0/0.
- Repo visibility: `PUBLIC` (gh: `isPrivate: false`) — raw.githubusercontent URL is readable without a token.
