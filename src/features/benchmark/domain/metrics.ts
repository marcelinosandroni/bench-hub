import { z } from "zod";

/**
 * Time-series health contract for the NVIDIA NIM models (SDD/specs/tasks/phase-5/TASK-5-1.md).
 *
 * Two static files live on the `metrics-data` branch of the public repo:
 *   metrics/series.json  — 5-minute raw points (last 6h) + 5-minute aggregates (last 7d)
 *   metrics/latest.json  — the last point of every model
 * The app reads them over HTTPS; the publisher prunes the oldest points above ~400KB.
 */

/** Probe cadence of the collector/cron tick: every 5 minutes. */
export const METRICS_CADENCE_SECONDS = 300;
/** Raw 5-minute window kept by the publisher: the last 6 hours. */
export const METRICS_RAW_WINDOW_SECONDS = 6 * 60 * 60;
/** Aggregate 5-minute window kept by the publisher: the last 7 days. */
export const METRICS_AGGREGATE_WINDOW_SECONDS = 7 * 24 * 60 * 60;
/** Size ceiling of `series.json`; the publisher cuts the oldest points first. */
export const METRICS_SERIES_MAX_BYTES = 400 * 1024;
export const METRICS_REPO_SLUG = "marcelinosandroni/bench-hub";
export const METRICS_DATA_BRANCH = "metrics-data";
export const METRICS_DATA_DIR = "metrics";
export const METRICS_PROVIDER = "nvidia";

export type MetricsFileKind = "series" | "latest";

const IsoTimestampSchema = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), {
    message: "invalid ISO timestamp",
  });

const MetricFields = {
  ok: z.boolean(),
  ttft: z.number().nonnegative().nullable(),
  tps_out: z.number().nonnegative().nullable(),
  tps_tot: z.number().nonnegative().nullable(),
  out: z.number().int().nonnegative().nullable(),
  rac: z.number().int().nonnegative().nullable(),
  error: z.string().min(1).max(64).nullable(),
};

/**
 * `ok: true` carries no error; `ok: false` must carry a short error string
 * (`http 429`, `timeout`, `http 404`). The rest may be null on failure.
 */
function refineStatus(
  value: { ok: boolean; error: string | null },
  ctx: z.RefinementCtx,
): void {
  if (value.ok && value.error !== null) {
    ctx.addIssue({
      code: "custom",
      path: ["error"],
      message: "error must be null when ok is true",
    });
  }
  if (!value.ok && value.error === null) {
    ctx.addIssue({
      code: "custom",
      path: ["error"],
      message: "error is required when ok is false",
    });
  }
}

export const MetricsPointSchema = z
  .object({
    ts: IsoTimestampSchema,
    ...MetricFields,
  })
  .superRefine(refineStatus);

export const ModelSeriesSchema = z.object({
  id: z.string().min(1),
  series: z.array(MetricsPointSchema),
});

export const SeriesFileSchema = z.object({
  generatedAt: IsoTimestampSchema,
  cadenceSeconds: z.number().int().positive(),
  providers: z.array(z.string().min(1)).min(1),
  models: z.array(ModelSeriesSchema),
});

export const LatestModelSchema = z
  .object({
    ts: IsoTimestampSchema,
    id: z.string().min(1),
    ...MetricFields,
  })
  .superRefine(refineStatus);

export const LatestFileSchema = z.object({
  ts: IsoTimestampSchema,
  models: z.array(LatestModelSchema),
});

export type MetricsPoint = z.infer<typeof MetricsPointSchema>;
export type ModelSeries = z.infer<typeof ModelSeriesSchema>;
export type SeriesFile = z.infer<typeof SeriesFileSchema>;
export type LatestModel = z.infer<typeof LatestModelSchema>;
export type LatestFile = z.infer<typeof LatestFileSchema>;

function parseOrThrow<T>(schema: z.ZodType<T>, input: unknown, file: string): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    const first = result.error.issues[0];
    throw new Error(
      `invalid metrics file ${file}: ${first?.path.join(".") || "(root)"} — ${
        first?.message ?? "unknown error"
      }`,
    );
  }
  return result.data;
}

/** Boundary parse of `series.json`; a mismatch is a bug, not data. */
export function parseSeriesFile(input: unknown): SeriesFile {
  return parseOrThrow(SeriesFileSchema, input, "series.json");
}

/** Boundary parse of `latest.json`; a mismatch is a bug, not data. */
export function parseLatestFile(input: unknown): LatestFile {
  return parseOrThrow(LatestFileSchema, input, "latest.json");
}

/** Public raw URL of a metrics file on the `metrics-data` branch. */
export function buildRemoteSeriesUrl(kind: MetricsFileKind = "series"): string {
  return `https://raw.githubusercontent.com/${METRICS_REPO_SLUG}/${METRICS_DATA_BRANCH}/${METRICS_DATA_DIR}/${kind}.json`;
}

/** Last point of a model's series, or null when the series is empty. */
export function latestPointOf(model: ModelSeries): MetricsPoint | null {
  return model.series.at(-1) ?? null;
}

/** Derives `latest.json` from a series file: one row per non-empty series. */
export function latestFromSeries(file: SeriesFile): LatestFile {
  const models: LatestModel[] = [];
  for (const model of file.models) {
    const last = latestPointOf(model);
    if (!last) continue;
    models.push({
      ts: last.ts,
      id: model.id,
      ok: last.ok,
      ttft: last.ttft,
      tps_out: last.tps_out,
      tps_tot: last.tps_tot,
      out: last.out,
      rac: last.rac,
      error: last.error,
    });
  }
  return { ts: file.generatedAt, models };
}
