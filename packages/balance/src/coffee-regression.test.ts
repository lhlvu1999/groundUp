import { createHash } from "node:crypto";
import { archivedModels, coffeeShopModel } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type { GameOutput, ModelDefinition, Policy } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import { headlessInitial } from "./headless";

/**
 * Rule zero for the second business (ONLINE_STORE_PLAN.md): the coffee shop must replay to the
 * exact same numbers after any engine change. Saved runs, exports and database rows are
 * replayed by the engine, so a silent change would corrupt them.
 *
 * Each case plays a whole run on the REAL coffee model and stores a hash of EVERYTHING the
 * engine produced: every week's state, metrics, causal trace, applied decisions and new events.
 * If this test fails after an engine change, coffee output changed. Either the change was a
 * mistake, or it was deliberate: then bump ENGINE_VERSION (old runs can no longer replay),
 * say so in ENGINE_SPEC.md, and re-record with `vitest -u`.
 *
 * If it fails after a change to the coffee MODEL (its parameters or events) and the engine did
 * not change, the change is deliberate and old runs are safe as long as the rules they were
 * played under are kept: run `pnpm models:release` (it keeps the model in use, and the earlier
 * releases stay), then re-record with `vitest -u` and say what changed in ENGINE_SPEC.md.
 */

/** Picks a different option each week, so every option's effects and the trace are exercised. */
const rotatingPolicy =
  (shift: number): Policy =>
  (state) =>
    state.activeEvents.map((event) => {
      const def = coffeeShopModel.events.find((e) => e.id === event.definitionId);
      if (!def) throw new Error(`Unknown event ${event.definitionId}`);
      const option = def.options[(state.periodIndex + shift) % def.options.length];
      if (!option) throw new Error(`Event ${def.id} has no options`);
      return { eventInstanceId: event.instanceId, optionId: option.id };
    });

/** Defers everything until it expires into its default option. */
const deferPolicy: Policy = () => [];

/**
 * Whole numbers (cents, counts) are compared exactly. Fractions are rounded to 9 significant
 * digits first. The causal trace uses Math.log, and Node returns a slightly different last digit
 * for it on macOS than on Linux (about 1e-16 apart). That never changes a whole number the engine
 * produces (cash, customers, revenue and profit are what the server's replay check compares), but
 * without this a snapshot recorded on a Mac fails in CI on Linux. 9 digits is far finer than any
 * real change to a rule or a parameter.
 */
const settle = (_key: string, value: unknown): unknown =>
  typeof value === "number" && !Number.isInteger(value) ? Number(value.toPrecision(9)) : value;

const hashOf = (game: GameOutput): string =>
  createHash("sha256")
    .update(
      JSON.stringify(
        {
          record: game.record,
          initialState: game.initialState,
          results: game.results,
          finalState: game.finalState,
        },
        settle,
      ),
    )
    .digest("hex")
    .slice(0, 16);

const policies: Record<string, Policy> = {
  defer: deferPolicy,
  rotate0: rotatingPolicy(0),
  rotate1: rotatingPolicy(1),
  rotate2: rotatingPolicy(2),
};
const seeds = ["regress-1", "regress-2", "regress-3"];
const places: { locationId: string; startingCash: number }[] = [
  { locationId: "downtown", startingCash: 2_500_000 },
  { locationId: "residential", startingCash: 5_000_000 },
  { locationId: "university", startingCash: 10_000_000 },
];

/** Plays every place, seed and play style on a model and hashes each whole run. */
const hashesFor = (model: ModelDefinition): Record<string, string> => {
  const hashes: Record<string, string> = {};
  for (const place of places) {
    for (const seed of seeds) {
      for (const [name, policy] of Object.entries(policies)) {
        const game = runGame({
          initial: headlessInitial(place.locationId, place.startingCash),
          seed,
          model,
          policy,
        });
        hashes[`${place.locationId}/${seed}/${name}`] = hashOf(game);
      }
    }
  }
  return hashes;
};

/**
 * The first release of the coffee rules (before card fees and the faster serving rate), kept in
 * the archive so a run played under them still replays. Its hashes below are the ones the model
 * had when it was in use: if this test fails, an engine change has broken those old runs.
 */
const FIRST_RELEASE = "m-04919e6893218a";

describe("coffee shop output is frozen", () => {
  it("replays to the same hashes for every place, seed and play style", () => {
    const hashes = hashesFor(coffeeShopModel);
    expect(Object.keys(hashes)).toHaveLength(36);
    expect(hashes).toMatchSnapshot();
  });

  it("the first release of the rules still replays to the hashes it always had", () => {
    const kept = archivedModels().find((m) => m.hash === FIRST_RELEASE);
    if (!kept) throw new Error(`the kept release ${FIRST_RELEASE} is missing from the archive`);
    const hashes = hashesFor(kept.model);
    expect(Object.keys(hashes)).toHaveLength(36);
    expect(hashes).toMatchSnapshot();
  });
});
