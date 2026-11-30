#!/usr/bin/env node
/**
 * Export a measured round from the host JSONL into the app snapshot.
 *
 * The benchmark skill (model-benchmark) appends one JSON per model per mode to
 * /tmp/opencode/<mode>.jsonl. A "round" is deduplicated by (mode, model),
 * keeping the LAST record — the files are append-only and hold several days,
 * so last-write-wins reconstructs the newest round while older days stay in
 * their own dated snapshot files.
 *
 * Usage (on the host):
 *   node scripts/export-round.mjs [--teto 45] [--no-seq] [--dir /tmp/opencode]
 *
 * Output: src/features/benchmark/infrastructure/snapshots/<YYYY-MM-DD>.json
 */
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const OUT_DIR = join(ROOT, "src/features/benchmark/infrastructure/snapshots");

function parseArgs(argv) {
  const out = { teto: 45, seq: true, dir: "/tmp/opencode" };
  for (let i = 2; i < argv.length; i += 2) {
    const flag = argv[i];
    const val = argv[i + 1];
    if (flag === "--teto") out.teto = Number(val);
    if (flag === "--no-seq") { out.seq = false; i -= 1; }
    if (flag === "--dir") out.dir = val;
  }
  return out;
}

/** Dedup by (mode, model), last record wins, then merge health+speed per model. */
export function mergeRound(records) {
  const last = new Map();
  for (const rec of records) {
    const key = `${rec.mode}|${rec.model}`;
    last.set(key, rec);
  }
  const models = new Map();
  for (const rec of last.values()) {
    let m = models.get(rec.model);
    if (!m) {
      m = { id: rec.model, status: "morto", fail: null, health: null, speed: null };
      models.set(rec.model, m);
    }
    if (rec.mode === "health") m.health = pick(rec, ["ok", "wall", "ttft", "tps_tot", "out", "rac"]);
    if (rec.mode === "speed") m.speed = pick(rec, ["ok", "wall", "ttft", "tps_tot", "tps_out", "out", "rac", "primos"]);
    if (rec.ok) {
      m.status = "vivo";
      m.fail = null;
    } else if (!m.fail) {
      m.fail = rec.error || "desconhecido";
    }
  }
  return [...models.values()];
}

function pick(rec, keys) {
  const out = {};
  for (const k of keys) if (rec[k] !== undefined) out[k] = rec[k];
  return out;
}

export function readJsonl(path) {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .filter((l) => l.trim().startsWith("{"))
    .map((l) => {
      try { return JSON.parse(l); } catch { return null; }
    })
    .filter(Boolean);
}

export function existingDates(outDir) {
  if (!existsSync(outDir)) return [];
  return readdirSync(outDir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
    .map((f) => f.replace(".json", ""))
    .sort();
}

const args = parseArgs(process.argv);
const records = [
  ...readJsonl(join(args.dir, "health.jsonl")),
  ...readJsonl(join(args.dir, "speed.jsonl")),
];
if (records.length === 0) {
  console.error("nenhum registro em " + args.dir + " — rode a skill model-benchmark primeiro");
  process.exit(1);
}

const models = mergeRound(records);
const alive = models.filter((m) => m.status === "vivo").length;
const today = new Date().toISOString().slice(0, 10);
const snapshot = {
  date: today,
  provider: "NVIDIA NIM (integrate.api.nvidia.com)",
  teto_s: args.teto,
  sequencial: args.seq,
  method: "requests stateless, 1 por vez, teto por request; tok/s sobre (wall - ttft)",
  models,
};

mkdirSync(OUT_DIR, { recursive: true });
const outPath = join(OUT_DIR, `${today}.json`);
writeFileSync(outPath, JSON.stringify(snapshot, null, 2) + "\n");

// Consolidated snapshot: every dated file merged, ordered by date, statically
// imported by the app (zero runtime fs — works on Vercel with no tracing).
const days = existingDates(OUT_DIR);
const rounds = days.map((d) => JSON.parse(readFileSync(join(OUT_DIR, `${d}.json`), "utf8")));
const consolidated = { provider: snapshot.provider, rounds };
writeFileSync(join(OUT_DIR, "snapshot.json"), JSON.stringify(consolidated, null, 2) + "\n");

console.log(`snapshot: ${outPath}`);
console.log(`modelos: ${models.length} | vivos: ${alive} | mortos: ${models.length - alive}`);
console.log(`rodadas no repo: ${days.join(", ") || "(nenhuma)"}`);