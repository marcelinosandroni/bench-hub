import "server-only";
import { cache } from "react";
import consolidated from "./infrastructure/snapshots/snapshot.json";
import {
  rankModels,
  SnapshotSchema,
  type ModelRound,
  type Round,
} from "./domain/round";

/** The boundary is validated: a snapshot that does not match is a bug, not data. */
const snapshot = SnapshotSchema.parse(consolidated);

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