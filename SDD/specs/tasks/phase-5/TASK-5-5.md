# ✅ TASK-5-5 — 5-minute collection cadence and probe parameters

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

Move the NIM health collection from a 1-minute to a 5-minute cadence and make each
probe long enough (100 tokens) and resilient enough (60s timeout, up to 3 attempts) to
measure real streaming health instead of a one-word reply. All models are probed in
parallel so the worst case (3 x 60s + backoffs) still fits the 5-minute window.

## 📂 Where to touch

- [x] `scripts/nim-metrics-collect.py` — new defaults/env: `NIM_METRICS_MAX_TOKENS=100`, `NIM_METRICS_TIMEOUT=60`, `NIM_METRICS_RETRIES=3`, `NIM_METRICS_CONCURRENCY=0` (all in parallel), `NIM_METRICS_DEADLINE_SECONDS=285`; retry on timeout/conn/http 429/http 5xx with backoff 2s then 5s; `n_attempts` added to the JSONL sample
- [x] `scripts/nim-metrics-publish.py` — `CADENCE = 300` (`NIM_METRICS_CADENCE_SECONDS`), raw grid follows the cadence (5-minute slots), `cadenceSeconds: 300` in `series.json`
- [x] `src/features/benchmark/domain/metrics.ts` — `METRICS_CADENCE_SECONDS = 300`
- [x] `src/features/benchmark/infrastructure/metrics/seed.json` — `cadenceSeconds: 300`
- [x] `tests/metrics.test.ts`, `tests/health.test.ts` — fixtures and cadence assertions updated to 300
- [x] host: `~/.hermes/scripts/nim-metrics-{collect,publish}.py` synced (md5 identical to repo), `nim-metrics-tick.sh` header updated
- [x] host: crontab line `*/5 * * * * /home/ec2-user/.hermes/scripts/nim-metrics-tick.sh` (other lines preserved, backup before edit)
- [x] `SDD/specs/PLAN.md` — phase 5 checklist

## 🛠️ Micro-steps (dopamine checklist)

- [x] Step 1 (RED): tests updated first — `metrics.test.ts` expects `METRICS_CADENCE_SECONDS === 300`, `health.test.ts` expects `HEALTH_POLL_MS === 300_000` and `freshnessState(600, 300) === "live"`; ran `pnpm run test` → 3 failed (60 vs 300) before any source change
- [x] Step 2 (GREEN): cadence constant, seed and tests aligned; `pnpm run test` → 47 passed (47)
- [x] Step 3: collector defaults/env — `BENCH_MAXTOK=100` exported to ocbench, 60s per request, 3 attempts total, all models in parallel (`workers=23`), tick deadline 285s
- [x] Step 4: retry policy — only transient failures (`timeout`, `conn error:`, `http 429`, `http 5xx`) are retried, backoff 2s then 5s; `http 404/422/400` fail on the first attempt; every retry is logged
- [x] Step 5: prompt `Liste os números de 1 a 400, separados por vírgula e espaço, sem pular nenhum.` keeps the stream busy until the 100-token cap
- [x] Step 6: JSONL sample keeps the contract fields plus `n_attempts` (publisher ignores the extra key)
- [x] Step 7: publisher `cadenceSeconds: 300`, raw points on the 5-minute grid; `vercel.json` untouched on `metrics-data`
- [x] Step 8: runtime copies synced, tick header updated, crontab switched to `*/5` with old lines preserved
- [x] Step 9: one manual tick → 23 new lines, retries exercised, published files schema-valid
- [x] Step 10: gates green and branch pushed

## 🧪 Acceptance criteria (BEHAVIOUR, not commands)

- [x] One tick appends 23 JSONL lines (one per catalog model) with `{ts, model, ok, ttft, tps_out, tps_tot, out, rac, error}` and `n_attempts`
- [x] `max_tokens=100` caps the output: `out` and `rac` never exceed 100 (`out_max=100`, `rac_max=100`)
- [x] A model that times out or answers 503/429 is retried up to 3 attempts total with 2s/5s backoff; a model that answers 404/422 is not retried
- [x] Retry lines appear in `~/.hermes/logs/nim-metrics.log` with model, attempt number, error and backoff
- [x] Worst case fits the window: 3 x 60s + 2s + 5s = 187s < 285s tick deadline < 300s cadence
- [x] `series.json` on `metrics-data` carries `cadenceSeconds: 300` and parses with `parseSeriesFile`
- [x] `vercel.json` stays on `metrics-data` (publisher only stages `metrics/series.json` + `metrics/latest.json`)
- [x] Crontab runs the tick every 5 minutes; `model_policy.py` and `peer-outbox.py` lines untouched
- [x] `HEALTH_POLL_MS` and `METRICS_CADENCE_SECONDS` follow the 300s cadence; the board still reads `cadenceSeconds` from the file

## 🔒 Security checklist (any action, query, route or proxy)

- [x] No secret, token or `.env` value written to the repo, logs or evidence; the key is read by `ocbench`
- [x] No new route, Server Action or `proxy.ts` change; `metrics-data` only carries public metrics
- [x] Publisher still does not force-push and does not touch `master`
- [x] Crontab edit preserved every existing line (backup saved before the change)

## 🏁 Definition of Done (success criteria)

- [x] `pnpm run typecheck` → exit 0
- [x] `pnpm run lint` → exit 0
- [x] `pnpm run test` → 47 passed (47)
- [x] `pnpm run build` → exit 0
- [x] `git push` of `feat/nim-collector-5min` with conventional English commits
- [x] Host crontab has the 5-minute tick line and the manual tick produced samples
- [x] Green evidence pasted below
- [x] `specs/PLAN.md` updated to `[x]`

## 🧾 Evidence (real output)

```
$ pnpm run test            # RED, before touching the source
 Test Files  2 failed | 2 passed (4)
      Tests  3 failed | 44 passed (47)
expect(METRICS_CADENCE_SECONDS).toBe(300)  // Received: 60

$ pnpm run typecheck && pnpm run lint && pnpm run test
T=0  L=0  Test Files 4 passed (4) | Tests 47 passed (47)

$ crontab -l | tail -2
# nim-metrics (5min): NIM health samples -> metrics-data branch
*/5 * * * * /home/ec2-user/.hermes/scripts/nim-metrics-tick.sh

$ /home/ec2-user/.hermes/scripts/nim-metrics-tick.sh   # manual tick
lines_before=6164
tick_exit=0 elapsed=69s
lines_after=6187 delta=23

$ tail -6 ~/.hermes/logs/nim-metrics.log
=== tick 2026-12-17T23:10:52Z ===
collect: retry moonshotai/kimi-k3.1-pro attempt 1/3 failed (http 503); backoff 2s
collect: retry nvidia/ising-calibration-1.5-31b attempt 1/3 failed (timeout); backoff 2s
collect: ts=2026-12-17T23:10:00.000Z written=23 ok=15 fail=8 retried_models=2 abandoned=0 elapsed=68.1s max_tokens=100 timeout=60s retries=3 workers=23 path=/home/ec2-user/.hermes/state/nim-metrics.jsonl
publish: built models=23
publish: pushed commit=89b7c67 models=23 points=1265 bytes=155914 latest=23

$ python3 check_tick.py   # last 23 JSONL rows
n_rows 23
ts_set ['2026-12-17T23:10:00.000Z']
models 23
missing_fields []
ok 15 fail 8
out_max 100 out_vals [0, 1, 2, 25, 37, 39, 100]
rac_max 100
ok_with_error []
fail_without_error []
errors [('http 404', 6), ('http 422', 1), ('http 400', 1)]
n_attempts [(1, 21), (2, 2)]
retried [('moonshotai/kimi-k3.1-pro', 2, True, None), ('nvidia/ising-calibration-1.5-31b', 2, True, None)]
{"ts": "2026-12-17T23:10:00.000Z", "model": "minimaxai/minimax-m3.1-flash", "ok": true, "ttft": 26.69, "tps_out": 1.5, "tps_tot": 6.0, "out": 39, "rac": 61, "error": null, "n_attempts": 1}
{"ts": "2026-12-17T23:10:00.000Z", "model": "bigcode/starcoder2-15b", "ok": false, "ttft": null, "tps_out": null, "tps_tot": null, "out": null, "rac": null, "error": "http 404", "n_attempts": 1}

$ git -C ~/.hermes/state/nim-metrics-repo show origin/metrics-data:metrics/series.json | head -c 120
{"generatedAt":"2026-12-17T23:12:00.000Z","cadenceSeconds":300,"providers":["nvidia"],"models":[{"id":"bigcode/starcoder

$ git -C ~/.hermes/state/nim-metrics-repo show origin/metrics-data:vercel.json
{  "git": {    "deploymentEnabled": {      "metrics-data": false    }  }}

$ node validate_metrics_5min.mjs metrics_out    # parseSeriesFile/parseLatestFile on origin/metrics-data 89b7c67
{"cadenceSeconds":300,"constantCadence":300,"providers":["nvidia"],"models":23,"points":1265,"latestModels":23,"okLatest":15,"lastPointTs":"2026-12-17T23:10:00.000Z","outMax":100}

$ md5sum ~/.hermes/scripts/nim-metrics-{collect,publish}.py scripts/nim-metrics-{collect,publish}.py
4db1eecc7812b39475c1c6db497c07a5  (collect, both)
5d22d225d700135a9ecabc8d31ac2846  (publish, both)
```

## 📝 Notes

- Retry backoff is 2s then 5s (`BACKOFFS`); a retry is skipped when the remaining tick budget
  cannot cover the backoff, and the model keeps the last error.
- `n_attempts` lives only in the JSONL; the published contract is unchanged
  (`domain/metrics.ts` Zod schemas strip unknown keys).
- Raw window is still 6h, now on a 5-minute grid (max 72 points/model, 1265 points across 23
  models after the first tick) — the old 1-minute history collapses into 5-minute slots.
- `HEALTH_POLL_MS` derives from `METRICS_CADENCE_SECONDS`, so the board polls every 5 minutes;
  freshness still comes from the file's own `cadenceSeconds`.
- The collector caps output with `BENCH_MAXTOK=100`, so `out + rac <= 100` per sample.
