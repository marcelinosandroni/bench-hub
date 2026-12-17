import { describe, expect, it } from "vitest";
import consolidated from "../src/features/benchmark/infrastructure/snapshots/snapshot.json";
import { SnapshotSchema, rankModels } from "../src/features/benchmark/domain/round";

/**
 * The snapshot is the app's only data source: the boundary contract is the test.
 * A snapshot that fails here is a bad commit, not a runtime surprise.
 */
describe("snapshot contract", () => {
  it("validates the real consolidated snapshot", () => {
    const parsed = SnapshotSchema.parse(consolidated);
    expect(parsed.rounds.length).toBeGreaterThan(0);
  });

  it("keeps every failure reason attached (APP.md rule 3)", () => {
    const parsed = SnapshotSchema.parse(consolidated);
    for (const round of parsed.rounds) {
      for (const m of round.models) {
        if (m.status === "morto") expect(m.fail).toBeTruthy();
      }
    }
  });

  it("ranks alive before dead and by wall ascending", () => {
    const parsed = SnapshotSchema.parse(consolidated);
    const models = parsed.rounds.at(-1)!.models;
    const ranked = rankModels(models);
    const firstDead = ranked.findIndex((m) => m.status === "morto");
    const lastAlive = ranked.map((m) => m.status).lastIndexOf("vivo");
    expect(lastAlive).toBeLessThan(firstDead === -1 ? Infinity : firstDead + 1);
    const walls = ranked
      .filter((m) => m.status === "vivo")
      .map((m) => m.speed?.wall ?? m.health?.wall ?? Number.POSITIVE_INFINITY);
    const sorted = [...walls].sort((a, b) => a - b);
    expect(walls).toEqual(sorted);
  });
});