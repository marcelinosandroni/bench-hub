import { z } from "zod";

/**
 * The snapshot contract (APP.md "Fonte da verdade do dado"). One round = one day
 * of measured requests; the consolidated file is the static import the app reads.
 */

export const MetricsSchema = z.object({
  ok: z.boolean(),
  wall: z.number().nullish(),
  ttft: z.number().nullish(),
  tps_tot: z.number().nullish(),
  tps_out: z.number().nullish(),
  out: z.number().nullish(),
  rac: z.number().nullish(),
  primos: z.union([z.number(), z.string()]).nullish(),
  error: z.string().optional(),
});

export const ModelRoundSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["vivo", "morto"]),
  fail: z.string().nullable(),
  health: MetricsSchema.nullable(),
  speed: MetricsSchema.nullable(),
});

export const RoundSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  provider: z.string(),
  teto_s: z.number(),
  sequencial: z.boolean(),
  method: z.string(),
  models: z.array(ModelRoundSchema),
});

export const SnapshotSchema = z.object({
  provider: z.string(),
  rounds: z.array(RoundSchema),
});

export type Metrics = z.infer<typeof MetricsSchema>;
export type ModelRound = z.infer<typeof ModelRoundSchema>;
export type Round = z.infer<typeof RoundSchema>;
export type Snapshot = z.infer<typeof SnapshotSchema>;

/** A model ranked for the table: alive first, then dead; wall ascending when alive. */
export function rankModels(models: ModelRound[]): ModelRound[] {
  return [...models].sort((a, b) => {
    if (a.status !== b.status) return a.status === "vivo" ? -1 : 1;
    const wa = a.speed?.wall ?? a.health?.wall ?? Number.POSITIVE_INFINITY;
    const wb = b.speed?.wall ?? b.health?.wall ?? Number.POSITIVE_INFINITY;
    return wa - wb;
  });
}