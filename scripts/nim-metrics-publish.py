#!/usr/bin/env python3
"""nim-metrics-publish.py — JSONL samples -> metrics/{series,latest}.json -> branch metrics-data (TASK-5-3).

Reads ~/.hermes/state/nim-metrics.jsonl and produces the two static files of
the contract in src/features/benchmark/domain/metrics.ts:

  metrics/series.json  {generatedAt, cadenceSeconds: 60, providers: ["nvidia"],
                        models: [{id, series: [point, ...]}]}
  metrics/latest.json  {ts, models: [{ts, id, ...last point fields}]}

Windows:
  - raw 1-minute samples of the last 6h;
  - 5-minute aggregates from 7d ago up to the start of the raw window
    (no duplicated timeline: raw covers [now-6h, now], buckets cover
    [now-7d, now-6h));
  - series.json ceiling 400KB: the oldest points are dropped first, globally
    across models, until the file fits.

Publishing is a plain commit on the orphan branch `metrics-data` of the public
repo (raw.githubusercontent.com), done from a small local clone under
~/.hermes/state/nim-metrics-repo. No deploy, no secrets.

Every publish also guarantees `vercel.json` at the branch root with
{"git": {"deploymentEnabled": {"metrics-data": false}}} so the Vercel project
skips preview deployments for this branch (the config only counts when it lives
on the pushed branch itself).
"""
import collections
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
import time

JSONL_PATH = os.environ.get(
    "NIM_METRICS_JSONL", os.path.expanduser("~/.hermes/state/nim-metrics.jsonl")
)
REPO_DIR = os.environ.get(
    "NIM_METRICS_REPO_DIR", os.path.expanduser("~/.hermes/state/nim-metrics-repo")
)
REMOTE = os.environ.get(
    "NIM_METRICS_REMOTE", "https://github.com/marcelinosandroni/bench-hub.git"
)
BRANCH = os.environ.get("NIM_METRICS_BRANCH", "metrics-data")
VERCEL_FILE = "vercel.json"
MAX_BYTES = int(os.environ.get("NIM_METRICS_MAX_BYTES", str(400 * 1024)))
RAW_WINDOW = 6 * 60 * 60
AGG_WINDOW = 7 * 24 * 60 * 60
BUCKET_SECONDS = 300
CADENCE = 60
PROVIDERS = ["nvidia"]

FIELDS = ("ok", "ttft", "tps_out", "tps_tot", "out", "rac", "error")


def iso(ts):
    return dt.datetime.fromtimestamp(ts, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def parse_ts(value):
    if not isinstance(value, str) or not value:
        return None
    try:
        parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=dt.timezone.utc)
    return parsed.timestamp()


def load_samples(now):
    samples = []
    if not os.path.exists(JSONL_PATH):
        return samples
    with open(JSONL_PATH, "r", encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if not line:
                continue
            try:
                rec = json.loads(line)
            except ValueError:
                continue
            ts = parse_ts(rec.get("ts"))
            model = rec.get("model")
            ok = rec.get("ok")
            if ts is None or not isinstance(model, str) or not model or not isinstance(ok, bool):
                continue
            if ts < now - AGG_WINDOW or ts > now + 60:
                continue
            error = rec.get("error")
            if ok:
                error = None
            elif not isinstance(error, str) or not error:
                error = "error"
            samples.append({
                "ts": ts,
                "model": model,
                "ok": ok,
                "ttft": rec.get("ttft"),
                "tps_out": rec.get("tps_out"),
                "tps_tot": rec.get("tps_tot"),
                "out": rec.get("out"),
                "rac": rec.get("rac"),
                "error": error,
            })
    return samples


def point_of(rec):
    point = {"ts": iso(rec["ts"]), "ok": bool(rec["ok"])}
    for field in ("ttft", "tps_out", "tps_tot", "out", "rac"):
        value = rec.get(field)
        if value is None:
            point[field] = None
        elif field in ("out", "rac"):
            point[field] = int(round(float(value)))
        else:
            point[field] = round(float(value), 2 if field == "ttft" else 1)
    point["error"] = None if point["ok"] else (rec.get("error") or "error")[:64]
    return point


def mean(values, cast=None):
    values = [float(v) for v in values if isinstance(v, (int, float))]
    if not values:
        return None
    value = sum(values) / len(values)
    return int(round(value)) if cast is int else round(value, 2)


def aggregate(bucket_start, records):
    ok_records = [r for r in records if r["ok"]]
    ts = iso(bucket_start)
    if ok_records:
        return {
            "ts": ts,
            "ok": True,
            "ttft": mean([r["ttft"] for r in ok_records if r["ttft"] is not None]),
            "tps_out": mean([r["tps_out"] for r in ok_records if r["tps_out"] is not None]),
            "tps_tot": mean([r["tps_tot"] for r in ok_records if r["tps_tot"] is not None]),
            "out": mean([r["out"] for r in ok_records if r["out"] is not None], int),
            "rac": mean([r["rac"] for r in ok_records if r["rac"] is not None], int),
            "error": None,
        }
    errors = collections.Counter(r["error"] for r in records if r["error"])
    error = (errors.most_common(1)[0][0] if errors else "error")[:64]
    return {
        "ts": ts,
        "ok": False,
        "ttft": None,
        "tps_out": None,
        "tps_tot": None,
        "out": None,
        "rac": None,
        "error": error,
    }


def build_models(samples, now):
    raw_cut = now - RAW_WINDOW
    raw = collections.defaultdict(dict)  # model -> minute ts -> record
    buckets = collections.defaultdict(lambda: collections.defaultdict(list))
    for rec in samples:
        if rec["ts"] >= raw_cut:
            minute = int(rec["ts"] // 60 * 60)
            raw[rec["model"]][minute] = rec
        else:
            start = int(rec["ts"] // BUCKET_SECONDS * BUCKET_SECONDS)
            buckets[rec["model"]][start].append(rec)

    models = []
    for model in sorted(set(raw) | set(buckets)):
        series = [point_of(raw[model][minute]) for minute in sorted(raw[model])]
        series += [
            aggregate(start, buckets[model][start]) for start in sorted(buckets[model])
        ]
        models.append({"id": model, "series": series})
    return models


def encode(doc):
    return (json.dumps(doc, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def trim_to_cap(models, now):
    doc = {
        "generatedAt": iso(now),
        "cadenceSeconds": CADENCE,
        "providers": PROVIDERS,
        "models": models,
    }
    raw = encode(doc)
    while len(raw) > MAX_BYTES:
        total_points = sum(len(m["series"]) for m in models)
        if total_points == 0:
            break
        overflow = len(raw) - MAX_BYTES
        per_point = max(1.0, len(raw) / max(1, total_points))
        drop = max(1, int(overflow / per_point) + 1)
        drop = min(drop, total_points)
        # oldest points first, globally across models
        all_points = sorted(
            (p["ts"], idx, pos)
            for idx, model in enumerate(models)
            for pos, p in enumerate(model["series"])
        )
        removed = collections.defaultdict(set)
        for _, idx, pos in all_points[:drop]:
            removed[idx].add(pos)
        models = [
            {
                "id": model["id"],
                "series": [p for pos, p in enumerate(model["series"]) if pos not in removed[idx]],
            }
            for idx, model in enumerate(models)
        ]
        models = [m for m in models if m["series"]]
        doc = dict(doc, models=models)
        raw = encode(doc)
    return doc, raw


def build_latest(series_doc):
    latest_models = []
    for model in series_doc["models"]:
        if not model["series"]:
            continue
        last = model["series"][-1]
        row = {"ts": last["ts"], "id": model["id"]}
        row.update({field: last[field] for field in FIELDS})
        latest_models.append(row)
    return {"ts": series_doc["generatedAt"], "models": latest_models}


def vercel_bytes():
    """Vercel config that disables preview deployments for BRANCH."""
    doc = {"git": {"deploymentEnabled": {BRANCH: False}}}
    return (json.dumps(doc, indent=2) + "\n").encode("utf-8")


def ensure_vercel_json(path):
    """Write vercel.json when missing or stale; returns True when it changed."""
    raw = vercel_bytes()
    try:
        with open(path, "rb") as fh:
            if fh.read() == raw:
                return False
    except OSError:
        pass
    with open(path, "wb") as fh:
        fh.write(raw)
    return True


def git(args, check=True):
    proc = subprocess.run(["git", *args], cwd=REPO_DIR, capture_output=True, text=True)
    if check and proc.returncode != 0:
        raise RuntimeError(
            f"git {' '.join(args)} failed ({proc.returncode}): {(proc.stderr or proc.stdout).strip()[:300]}"
        )
    return proc


def ensure_repo():
    if not os.path.isdir(os.path.join(REPO_DIR, ".git")):
        if os.path.isdir(REPO_DIR) and os.listdir(REPO_DIR):
            shutil.rmtree(REPO_DIR)
        os.makedirs(REPO_DIR, exist_ok=True)
        git(["init", "-q"])
        if git(["remote", "get-url", "origin"], check=False).returncode != 0:
            git(["remote", "add", "origin", REMOTE])
    else:
        current = git(["remote", "get-url", "origin"], check=False)
        if current.returncode != 0:
            git(["remote", "add", "origin", REMOTE])
        elif current.stdout.strip() != REMOTE:
            git(["remote", "set-url", "origin", REMOTE])


def checkout_branch():
    ensure_repo()
    fetched = git(["fetch", "-q", "origin", BRANCH], check=False)
    if fetched.returncode == 0 and git(
        ["rev-parse", "--verify", "-q", f"refs/remotes/origin/{BRANCH}"], check=False
    ).returncode == 0:
        exists = True
    else:
        exists = False
    if exists:
        git(["checkout", "-q", "-B", BRANCH])
        git(["reset", "-q", "--hard", f"refs/remotes/origin/{BRANCH}"])
        git(["clean", "-qfd"])
    else:
        git(["checkout", "-q", "--orphan", BRANCH])
        git(["rm", "-rqf", "--ignore-unmatch", "."])
        git(["clean", "-qfd"])
    return exists


def reconcile_with_remote():
    fetched = git(["fetch", "-q", "origin", BRANCH], check=False)
    if (
        fetched.returncode == 0
        and git(
            ["rev-parse", "--verify", "-q", f"refs/remotes/origin/{BRANCH}"], check=False
        ).returncode
        == 0
    ):
        git(["reset", "-q", "--hard", f"refs/remotes/origin/{BRANCH}"])
        return True
    return False


def write_and_push(series_doc, series_raw, latest_doc, latest_raw, log):
    for attempt in (1, 2):
        if attempt == 2:
            reconcile_with_remote()
        metrics_dir = os.path.join(REPO_DIR, "metrics")
        os.makedirs(metrics_dir, exist_ok=True)
        series_path = os.path.join(metrics_dir, "series.json")
        latest_path = os.path.join(metrics_dir, "latest.json")

        existing = None
        if os.path.exists(series_path):
            try:
                with open(series_path, "r", encoding="utf-8") as fh:
                    existing = json.load(fh)
            except (ValueError, OSError):
                existing = None
        existing_latest = None
        if os.path.exists(latest_path):
            try:
                with open(latest_path, "r", encoding="utf-8") as fh:
                    existing_latest = json.load(fh)
            except (ValueError, OSError):
                existing_latest = None
        metrics_changed = not (
            isinstance(existing, dict)
            and existing.get("models") == series_doc["models"]
            and existing.get("providers") == series_doc["providers"]
            and existing.get("cadenceSeconds") == series_doc["cadenceSeconds"]
            and isinstance(existing_latest, dict)
            and existing_latest == latest_doc
        )
        if metrics_changed:
            with open(series_path, "wb") as fh:
                fh.write(series_raw)
            with open(latest_path, "wb") as fh:
                fh.write(latest_raw)
        ensure_vercel_json(os.path.join(REPO_DIR, VERCEL_FILE))

        git(["add", "metrics/series.json", "metrics/latest.json", VERCEL_FILE])
        if git(["diff", "--cached", "--quiet"], check=False).returncode == 0:
            log("publish: unchanged")
            return 0
        message = (
            "chore(metrics): update NIM health series"
            if metrics_changed
            else "chore(vercel): keep vercel.json on metrics-data"
        )
        git(["commit", "-q", "-m", message])
        sha = git(["rev-parse", "--short", "HEAD"]).stdout.strip()
        push = git(["push", "-q", "origin", BRANCH], check=False)
        if push.returncode == 0:
            log(
                f"publish: pushed commit={sha} models={len(series_doc['models'])} "
                f"points={sum(len(m['series']) for m in series_doc['models'])} "
                f"bytes={len(series_raw)} latest={len(latest_doc['models'])}"
            )
            return 0
        log(f"publish: push attempt {attempt} failed: {(push.stderr or push.stdout).strip()[:300]}")
    return 1


def main():
    def log(message):
        print(message, flush=True)

    now = time.time()
    samples = load_samples(now)
    if not samples:
        log(f"publish: no samples in {JSONL_PATH} (last 7d)")
        return 0
    models = build_models(samples, now)
    if not models:
        log("publish: no models built")
        return 0
    series_doc, series_raw = trim_to_cap(models, now)
    latest_doc = build_latest(series_doc)
    latest_raw = encode(latest_doc)
    log(f"publish: built models={len(series_doc['models'])}")
    try:
        checkout_branch()
    except RuntimeError as exc:
        print(f"publish: error {exc}", file=sys.stderr, flush=True)
        return 1
    code = write_and_push(series_doc, series_raw, latest_doc, latest_raw, log)
    return code


if __name__ == "__main__":
    sys.exit(main())
