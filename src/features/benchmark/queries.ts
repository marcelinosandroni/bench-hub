import "server-only";
import { cache } from "react";
import consolidated from "./infrastructure/snapshots/snapshot.json";
import metricsSeedJson from "./infrastructure/metrics/seed.json";
import {
  rankModels,
  SnapshotSchema,
  type ModelRound,
  type Round,
} from "./domain/round";
import {
  buildRemoteSeriesUrl,
  latestFromSeries,
  SeriesFileSchema,
  type LatestFile,
  type SeriesFile,
} from "./domain/metrics";

/** The boundary is validated: a snapshot that does not match is a bug, not data. */
const snapshot = SnapshotSchema.parse(consolidated);

/** Static seed of the time-series contract; the live file is fetched remotely. */
const metricsSeed: SeriesFile = SeriesFileSchema.parse(metricsSeedJson);

export const getRounds = cache(async (): Promise<Round[]> => snapshot.rounds);

export const getLatestRound = cache(async (): Promise<Round | null> =>
  snapshot.rounds.at(-1) ?? null,
);

export const getRanking = cache(async (): Promise<ModelRound[]> => {
  const latest = snapshot.rounds.at(-1);
  return latest ? rankModels(latest.models) : [];
});

export const getModelHistory = cache(async (id: string): Promise<ModelRound[]> => {
  const out: ModelRound[] = [];
  for (const round of snapshot.rounds) {
    const m = round.models.find((x) => x.id === id);
    if (m) out.push(m);
  }
  return out;
});

export const getModel = cache(async (id: string): Promise<ModelRound | null> => {
  const latest = snapshot.rounds.at(-1);
  return latest?.models.find((m) => m.id === id) ?? null;
});

/** Time-series seed shipped with the app until the remote file is wired in. */
export const getMetricsSeed = cache(async (): Promise<SeriesFile> => metricsSeed);

/** Latest row per model derived from the seed (`latest.json` shape). */
export const getMetricsSeedLatest = cache(async (): Promise<LatestFile> =>
  latestFromSeries(metricsSeed),
);

export { buildRemoteSeriesUrl };
