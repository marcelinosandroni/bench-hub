# ✅ TASK-5-3 — NIM health collector, publisher and host wiring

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

One 1-minute tick that probes every NVIDIA NIM model of the catalog, appends JSONL
samples on the host and publishes `metrics/series.json` + `metrics/latest.json` to the
orphan branch `metrics-data` of the public repo (raw URL, no redeploy). Host wiring:
crontab tick, plus `NVIDIA_API_KEY` in the Vercel project for all three scopes for the
upcoming server route.

## 📂 Where to touch

- [x] `scripts/nim-metrics-collect.py` — probe catalog, 23 models default, concurrency 8, 12s timeout, tick budget
- [x] `scripts/nim-metrics-publish.py` — JSONL -> `metrics/{series,latest}.json` -> commit/push on `metrics-data`
- [x] `SDD/specs/PLAN.md` — phase 5 checklist
- [x] host: `~/.hermes/scripts/nim-metrics-tick.sh` (flock, collect -> publish, log)
- [x] host: crontab line `* * * * * /home/ec2-user/.hermes/scripts/nim-metrics-tick.sh`
- [x] host: `~/.hermes/scripts/nim-metrics-{collect,publish}.py` — runtime copies of the repo scripts
- [x] Vercel (project `bench-hub`): `NVIDIA_API_KEY` for production, preview and development
- [ ] `src/...` — route/UI reading the remote files — out of scope (next task)

## 🛠️ Micro-steps (dopamine checklist)

- [x] Step 1: collector — `ocbench.default_models()` (`NIM_METRICS_MODELS=all`), `ThreadPoolExecutor(max_workers=8)`, `one_request(timeout=12)`, `BENCH_MAXTOK=64`, trivial prompt; records pending at the 55s deadline as `ok:false, error:"timeout"` and exits hard so the tick never slips
- [x] Step 2: sample schema is exactly `{ts, model, ok, ttft, tps_out, tps_tot, out, rac, error}`; `ok:true` -> `error:null`; `ok:false` -> short error (`timeout`, `http 404`, `http 422`, `conn error: ...`, max 64 chars)
- [x] Step 3: publisher — raw 1-minute points for the last 6h, 5-minute buckets from 7d ago up to the raw window start (no duplicated timeline), `generatedAt`/`cadenceSeconds:60`/`providers:["nvidia"]`; `latest.json` derived from the last point of each model
- [x] Step 4: 400KB cap — while `series.json` exceeds `400 * 1024` bytes the globally oldest points are dropped first (batch drop recomputed until it fits)
- [x] Step 5: publish — local clone `~/.hermes/state/nim-metrics-repo`, commit only when the model data changed, plain push to `origin metrics-data` (no force), one retry after reconciling with the remote; never touches `master` and triggers no deploy
- [x] Step 6: tick shell with `flock -n` on `~/.hermes/state/nim-metrics.lock`, log at `~/.hermes/logs/nim-metrics.log`
- [x] Step 7: crontab line appended, existing lines preserved; manual tick -> JSONL samples, branch created in origin; raw URLs 200 and JSON validated against the contract
- [x] Step 8: Vercel env added in the 3 scopes; gates green

## 🧪 Acceptance criteria (BEHAVIOUR, not commands)

- [x] One tick appends one JSONL line per catalog model (23 on 2026-12-17) with `ts` floored to the minute and the contract fields
- [x] A request exceeding the 12s timeout (or the tick budget) is recorded as `ok:false, error:"timeout"`, never dropped silently
- [x] Models whose chat endpoint is not served (catalog 404/422) are recorded as `ok:false` with `http 404`/`http 422`; `ok:true` rows always carry `error:null`
- [x] Publisher keeps raw points of the last 6h and 5-minute aggregates of `[now-7d, now-6h)`, merges each model series chronologically, drops models with no points
- [x] A `series.json` above 400KB loses its oldest points (old buckets before recent raw) until it fits, and stays schema-valid
- [x] Re-running the publisher without new samples is a no-op (no empty commit, no push)
- [x] The publisher never writes to `master`; it only commits `metrics/series.json` and `metrics/latest.json` on `metrics-data`
- [x] Remote raw URLs for both files return HTTP 200 and parse with the schema of `domain/metrics.ts` (`concurrency`, cadence, providers, per-field rules, cap)
- [x] Two consecutive ticks grow the JSONL and advance `latest.ts`/points in the published files
- [x] `flock` skips a tick if the previous one is still running (logged as `tick skipped`)
- [x] Vercel `NVIDIA_API_KEY` exists for production, preview and development; the value is never printed

## 🔒 Security checklist (any action, query, route or proxy)

- [x] No secret, token or `.env` value written to the repo, logs or evidence; the collector reads the key through `ocbench` (env or `~/.hermes/.env`)
- [x] Vercel value piped through stdin to `vercel env add --sensitive` (not in argv, not echoed); `vercel env ls` shows `Hidden`
- [x] No new route, Server Action or `proxy.ts` change; `metrics-data` only carries public metrics
- [x] Publisher does not force-push and does not touch `master`
- [x] Crontab edit preserved every existing line (backup saved before the change)

## 🏁 Definition of Done (success criteria)

- [x] `pnpm run typecheck` → exit 0
- [x] `pnpm run lint` → exit 0
- [x] `pnpm run test` → 18 passed (18)
- [x] `pnpm run build` → exit 0
- [x] `git push` of `feat/nim-metrics-collector` with conventional English commits
- [x] `metrics-data` branch exists in origin with `metrics/series.json` + `metrics/latest.json`
- [x] Host crontab has the 1-minute tick line and the manual tick produced samples
- [x] Green evidence pasted below
- [x] `specs/PLAN.md` updated to `[x]`

## 🧾 Evidence (real output)

```
$ /home/ec2-user/.hermes/scripts/nim-metrics-tick.sh   # manual tick
=== tick 2026-12-17T18:42:30Z ===
collect: ts=2026-12-17T18:42:00.000Z written=23 ok=11 fail=12 abandoned=0 elapsed=12.9s path=/home/ec2-user/.hermes/state/nim-metrics.jsonl
publish: built models=23
publish: pushed commit=d5c1505 models=23 points=23 bytes=4036 latest=23

$ git ls-remote https://github.com/marcelinosandroni/bench-hub.git refs/heads/metrics-data
d5c1505ee3c5a084fecf35ee2f60115370292cbb	refs/heads/metrics-data

$ curl -s -o series.json -w '%{http_code}' https://raw.githubusercontent.com/marcelinosandroni/bench-hub/metrics-data/metrics/series.json
200
$ curl -s -o latest.json -w '%{http_code}' https://raw.githubusercontent.com/marcelinosandroni/bench-hub/metrics-data/metrics/latest.json
200

$ node validate_metrics.mjs series.json latest.json   # contract check (scratch script)
{
  "seriesBytes": 4036,
  "latestBytes": 2949,
  "generatedAt": "2026-12-17T18:42:43.000Z",
  "models": 23,
  "points": 23,
  "latestModels": 23,
  "okModels": 11,
  "errors": []
}

# second tick, fired by cron at 18:44:01
$ tail -4 ~/.hermes/logs/nim-metrics.log
=== tick 2026-12-17T18:44:01Z ===
collect: ts=2026-12-17T18:44:00.000Z written=23 ok=11 fail=12 abandoned=0 elapsed=13.2s path=/home/ec2-user/.hermes/state/nim-metrics.jsonl
publish: built models=23
publish: pushed commit=7c213f7 models=23 points=46 bytes=6837 latest=23

$ wc -l ~/.hermes/state/nim-metrics.jsonl
46 /home/ec2-user/.hermes/state/nim-metrics.jsonl

$ node validate_metrics.mjs s3.json l3.json   # files checked out from metrics-data commit 7c213f7
{
  "seriesBytes": 6837,
  "latestBytes": 2943,
  "generatedAt": "2026-12-17T18:44:15.000Z",
  "models": 23,
  "points": 46,
  "latestModels": 23,
  "okModels": 11,
  "errors": []
}

$ head -3 ~/.hermes/state/nim-metrics.jsonl
{"ts": "2026-12-17T18:42:00.000Z", "model": "bigcode/starcoder2-15b", "ok": false, "ttft": null, "tps_out": null, "tps_tot": null, "out": null, "rac": null, "error": "http 404"}
{"ts": "2026-12-17T18:42:00.000Z", "model": "fastino/gliner2-pii", "ok": false, ... "error": "http 422"}
{"ts": "2026-12-17T18:42:00.000Z", "model": "google/gemma-3-12b-it", "ok": false, ... "error": "http 404"}

$ crontab -l | tail -2
# nim-metrics (1min): NIM health samples -> metrics-data branch
* * * * * /home/ec2-user/.hermes/scripts/nim-metrics-tick.sh

$ vercel env ls   # values hidden
 name               value     type      environments
 NVIDIA_API_KEY     Hidden    Secret    Production, Preview, Development

$ pnpm run typecheck && pnpm run lint && pnpm run test && pnpm run build
typecheck_exit=0  lint_exit=0  test_exit=0 (18 passed)  build_exit=0
```

## 📝 Notes

- Runtime copies of the two scripts live in `~/.hermes/scripts/` (same content as `scripts/`); the tick calls those paths so it survives worktree cleanup after the merge.
- Raw window is `[now-6h, now]`; the 5-minute buckets cover `[now-7d, now-6h)` to avoid a duplicated timeline in the same series array. With the 400KB ceiling across 23 models the oldest points go first.
- Catalog models that are not chat-served (404/422) and slow first-token models (>12s) show as failures by design — the panel reads provider health, not catalog membership.
- `metrics-data` is an orphan branch; only `metrics/` is tracked there, so publishing never rebases or touches `master`.
- Not in scope: app route/UI consuming the remote files, and any Vercel deploy.
