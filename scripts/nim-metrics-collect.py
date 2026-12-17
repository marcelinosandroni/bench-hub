#!/usr/bin/env python3
"""nim-metrics-collect.py — one NIM health tick (TASK-5-3).

Probes every model of the NIM catalog (or $NIM_METRICS_MODELS) with a trivial
prompt and appends one JSONL sample per model to ~/.hermes/state/nim-metrics.jsonl.

Contract (src/features/benchmark/domain/metrics.ts):
  {ts, model, ok, ttft, tps_out, tps_tot, out, rac, error}

Rules:
  - all catalog models by default (NIM_METRICS_MODELS=all), concurrency 8,
    12s timeout per request.
  - hard tick budget (NIM_METRICS_DEADLINE_SECONDS=55): requests still pending
    at the deadline are abandoned and recorded with ok=false, error="timeout".
  - the API key is read by ocbench from the env or ~/.hermes/.env and is never
    printed here.
"""
import concurrent.futures as cf
import datetime as dt
import json
import os
import re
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
CONCURRENCY = int(os.environ.get("NIM_METRICS_CONCURRENCY", "8"))
TIMEOUT = float(os.environ.get("NIM_METRICS_TIMEOUT", "12"))
DEADLINE = float(os.environ.get("NIM_METRICS_DEADLINE_SECONDS", "55"))
PROMPT = os.environ.get("NIM_METRICS_PROMPT", "Reply with the single word: ok")
os.environ.setdefault("BENCH_MAXTOK", "64")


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


def probe(model):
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
    }


def main():
    started = time.time()
    deadline = started + DEADLINE
    ts = minute_iso()
    models = resolve_models()
    if not models:
        print(f"collect: no models resolved (NIM_METRICS_MODELS={os.environ.get('NIM_METRICS_MODELS', 'all')})", flush=True)
        return
    results = {}
    ex = cf.ThreadPoolExecutor(max_workers=CONCURRENCY)
    futs = {ex.submit(probe, m): m for m in models}
    done, pending = cf.wait(futs, timeout=max(0.0, deadline - time.time()))
    for fut in done:
        model = futs[fut]
        try:
            results[model] = fut.result()
        except Exception as exc:
            results[model] = {"ok": False, "error": short_error(str(exc))}
    for fut in pending:
        model = futs[fut]
        fut.cancel()
        results[model] = {"ok": False, "error": "timeout"}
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
    elapsed = round(time.time() - started, 1)
    print(
        f"collect: ts={ts} written={written} ok={ok_count} fail={written - ok_count} "
        f"abandoned={len(pending)} elapsed={elapsed}s path={JSONL_PATH}",
        flush=True,
    )
    # Pending sockets may still be open; exit hard so the 60s tick never slips.
    sys.stdout.flush()
    sys.stderr.flush()
    if pending:
        os._exit(0)


if __name__ == "__main__":
    main()
