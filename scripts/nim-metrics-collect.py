#!/usr/bin/env python3
"""nim-metrics-collect.py — one NIM health tick (TASK-5-3, TASK-5-5).

Probes every model of the NIM catalog (or $NIM_METRICS_MODELS) with a short
prompt and appends one JSONL sample per model to ~/.hermes/state/nim-metrics.jsonl.

Contract (src/features/benchmark/domain/metrics.ts):
  {ts, model, ok, ttft, tps_out, tps_tot, out, rac, error} (+ n_attempts)

Parameters (5-minute cadence, see TASK-5-5):
  - all catalog models by default (NIM_METRICS_MODELS=all), ALL models in
    parallel (NIM_METRICS_CONCURRENCY=0 means one worker per model).
  - output cap NIM_METRICS_MAX_TOKENS=100 (exported as BENCH_MAXTOK to ocbench).
  - NIM_METRICS_TIMEOUT=60 seconds per request.
  - NIM_METRICS_RETRIES=3 attempts per model in total, only for retryable
    failures (timeout, connection error, http 429 and http 5xx), with a short
    backoff (2s, 5s). Deterministic answers like http 404/422 are not retried.
  - hard tick budget (NIM_METRICS_DEADLINE_SECONDS=285): worst case is
    3 attempts x 60s + 2s + 5s = 187s, so the tick still fits the 5-minute
    window; requests still pending at the deadline are recorded with
    ok=false, error="timeout".
  - the API key is read by ocbench from the env or ~/.hermes/.env and is never
    printed here.
"""
import concurrent.futures as cf
import datetime as dt
import json
import os
import sys
import time

OCBENCH_DIR = os.environ.get(
    "NIM_METRICS_OCBENCH_DIR",
    "/home/ec2-user/.hermes/skills/software-development/model-benchmark/scripts",
)
sys.path.insert(0, OCBENCH_DIR)
import ocbench  # noqa: E402

JSONL_PATH = os.environ.get(
    "NIM_METRICS_JSONL", os.path.expanduser("~/.hermes/state/nim-metrics.jsonl")
)
# 0 = one worker per model (all models in parallel).
CONCURRENCY = int(os.environ.get("NIM_METRICS_CONCURRENCY", "0"))
TIMEOUT = float(os.environ.get("NIM_METRICS_TIMEOUT", "60"))
RETRIES = max(1, int(os.environ.get("NIM_METRICS_RETRIES", "3")))
BACKOFFS = (2.0, 5.0)
DEADLINE = float(os.environ.get("NIM_METRICS_DEADLINE_SECONDS", "285"))
MAX_TOKENS = int(os.environ.get("NIM_METRICS_MAX_TOKENS", "100"))
PROMPT = os.environ.get(
    "NIM_METRICS_PROMPT",
    "Liste os números de 1 a 400, separados por vírgula e espaço, sem pular nenhum.",
)
os.environ["BENCH_MAXTOK"] = str(MAX_TOKENS)

# Set by main(): absolute monotonic-ish (time.time) deadline of the tick.
DEADLINE_AT = None


def minute_iso(now=None):
    now = now or dt.datetime.now(dt.timezone.utc)
    return now.strftime("%Y-%m-%dT%H:%M:00.000Z")


def resolve_models():
    raw = os.environ.get("NIM_METRICS_MODELS", "all").strip()
    if raw.lower() in ("", "all"):
        try:
            models = ocbench.default_models()
        except Exception:
            models = []
        return sorted({str(m) for m in models})
    return sorted({m.strip() for m in raw.split(",") if m.strip()})


def short_error(err):
    err = (err or "error").strip()
    low = err.lower()
    if "timed out" in low or "timeout" in low:
        return "timeout"
    if err.startswith("http "):
        return err[:64]
    if low.startswith("conn:"):
        return ("conn error: " + err[5:].strip())[:64]
    return err[:64]


def retryable(error):
    """Only transient failures are retried; 404/422 (not chat-served) are not."""
    if not error:
        return False
    if error == "timeout":
        return True
    if error.startswith("conn error:"):
        return True
    if error.startswith("http "):
        code = error[5:].strip()
        if code == "429":
            return True
        if code[:1] == "5" and code.isdigit():
            return True
    return False


def num(value, digits=None, cast=None):
    if value is None:
        return None
    try:
        out = float(value)
    except (TypeError, ValueError):
        return None
    if out < 0:
        out = 0.0
    if cast is int:
        return int(round(out))
    if digits is not None:
        return round(out, digits)
    return out


def probe_once(model):
    try:
        rec = ocbench.one_request(model, PROMPT, timeout=TIMEOUT)
    except Exception as exc:  # never let one model kill the tick
        return {"ok": False, "error": short_error(str(exc))}
    if rec.get("ok"):
        return {
            "ok": True,
            "ttft": num(rec.get("ttft"), 2),
            "tps_out": num(rec.get("tps_out"), 1),
            "tps_tot": num(rec.get("tps_tot"), 1),
            "out": num(rec.get("out"), cast=int),
            "rac": num(rec.get("rac"), cast=int),
            "error": None,
        }
    return {
        "ok": False,
        "ttft": None,
        "tps_out": None,
        "tps_tot": None,
        "out": None,
        "rac": None,
        "error": short_error(rec.get("error")),
    }


def backoff_for(attempt):
    return BACKOFFS[min(attempt - 1, len(BACKOFFS) - 1)]


def probe(model):
    """Up to RETRIES attempts per model; returns the last result + n_attempts."""
    last = {"ok": False, "ttft": None, "tps_out": None, "tps_tot": None,
            "out": None, "rac": None, "error": "timeout"}
    attempts = 0
    for attempt in range(1, RETRIES + 1):
        if DEADLINE_AT is not None and time.time() >= DEADLINE_AT:
            break
        attempts = attempt
        data = probe_once(model)
        data["n_attempts"] = attempt
        if data["ok"]:
            return data
        last = data
        if attempt >= RETRIES or not retryable(data.get("error")):
            break
        delay = backoff_for(attempt)
        if DEADLINE_AT is not None and time.time() + delay >= DEADLINE_AT:
            print(
                f"collect: retry {model} attempt {attempt}/{RETRIES} failed "
                f"({data.get('error')}); no budget for backoff {delay:g}s",
                flush=True,
            )
            break
        print(
            f"collect: retry {model} attempt {attempt}/{RETRIES} failed "
            f"({data.get('error')}); backoff {delay:g}s",
            flush=True,
        )
        time.sleep(delay)
    last["n_attempts"] = max(1, attempts)
    return last


def sample(model, ts, data):
    return {
        "ts": ts,
        "model": model,
        "ok": bool(data["ok"]),
        "ttft": data.get("ttft"),
        "tps_out": data.get("tps_out"),
        "tps_tot": data.get("tps_tot"),
        "out": data.get("out"),
        "rac": data.get("rac"),
        "error": data.get("error"),
        "n_attempts": data.get("n_attempts"),
    }


def main():
    global DEADLINE_AT
    started = time.time()
    deadline = started + DEADLINE
    DEADLINE_AT = deadline
    ts = minute_iso()
    models = resolve_models()
    if not models:
        print(f"collect: no models resolved (NIM_METRICS_MODELS={os.environ.get('NIM_METRICS_MODELS', 'all')})", flush=True)
        return
    workers = len(models) if CONCURRENCY <= 0 else CONCURRENCY
    results = {}
    ex = cf.ThreadPoolExecutor(max_workers=workers)
    futs = {ex.submit(probe, m): m for m in models}
    done, pending = cf.wait(futs, timeout=max(0.0, deadline - time.time()))
    for fut in done:
        model = futs[fut]
        try:
            results[model] = fut.result()
        except Exception as exc:
            results[model] = {"ok": False, "error": short_error(str(exc)), "n_attempts": None}
    for fut in pending:
        model = futs[fut]
        fut.cancel()
        results[model] = {"ok": False, "error": "timeout", "n_attempts": None}
    ex.shutdown(wait=False, cancel_futures=True)

    os.makedirs(os.path.dirname(JSONL_PATH) or ".", exist_ok=True)
    written = 0
    with open(JSONL_PATH, "a", encoding="utf-8") as fh:
        for model in models:
            data = results.get(model) or {"ok": False, "error": "timeout"}
            fh.write(json.dumps(sample(model, ts, data), ensure_ascii=False) + "\n")
            written += 1
        fh.flush()
        os.fsync(fh.fileno())

    ok_count = sum(1 for m in models if results.get(m, {}).get("ok"))
    retried = sum(1 for m in models if (results.get(m, {}).get("n_attempts") or 1) > 1)
    elapsed = round(time.time() - started, 1)
    print(
        f"collect: ts={ts} written={written} ok={ok_count} fail={written - ok_count} "
        f"retried_models={retried} abandoned={len(pending)} elapsed={elapsed}s "
        f"max_tokens={MAX_TOKENS} timeout={TIMEOUT:g}s retries={RETRIES} workers={workers} "
        f"path={JSONL_PATH}",
        flush=True,
    )
    # Pending sockets may still be open; exit hard so the tick never slips.
    sys.stdout.flush()
    sys.stderr.flush()
    if pending:
        os._exit(0)


if __name__ == "__main__":
    main()
