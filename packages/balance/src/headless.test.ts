import { describe, expect, it } from "vitest";
import { coffeeShopModel } from "@groundup/content";
import { HIDDEN_KEYS, deferAllPolicy, replayRun } from "@groundup/engine";
import { formatTable, headlessInitial, playHeadless } from "./headless";

const LOCATIONS = ["downtown", "residential", "university"] as const;
const BUDGETS = [2_500_000, 5_000_000, 10_000_000] as const;

describe("headless full game with real content", () => {
  it("plays 12 weeks for every location and budget without breaking invariants", () => {
    for (const locationId of LOCATIONS) {
      for (const startingCash of BUDGETS) {
        for (const seed of ["a", "b"]) {
          const game = playHeadless({ locationId, startingCash, seed });
          expect(["complete", "bankrupt"]).toContain(game.finalState.status);
          expect(game.results.length).toBeGreaterThan(0);

          for (const result of game.results) {
            for (const key of HIDDEN_KEYS) {
              expect(result.state.stats[key]).toBeGreaterThanOrEqual(0);
              expect(result.state.stats[key]).toBeLessThanOrEqual(100);
            }
            // Every change in a visible metric has a trace whose drivers sum to the delta.
            for (const effect of result.trace.effects) {
              const sum = effect.drivers.reduce((acc, d) => acc + d.contribution, 0);
              expect(Math.abs(sum - effect.delta)).toBeLessThan(1e-6);
            }
          }
        }
      }
    }
  });

  it("completes a normal game at the default $50k budget in the best location", () => {
    const game = playHeadless({
      locationId: "downtown",
      startingCash: 5_000_000,
      seed: "headless-1",
    });
    expect(game.finalState.status).toBe("complete");
    expect(game.results).toHaveLength(coffeeShopModel.params.runLengthWeeks);
  });

  it("replays identically from its stored inputs, including after a JSON round trip", () => {
    const game = playHeadless({
      locationId: "university",
      startingCash: 5_000_000,
      seed: "replay-1",
    });
    const stored = JSON.parse(JSON.stringify(game.record)) as typeof game.record;
    const replayed = replayRun(stored, coffeeShopModel);
    expect(JSON.stringify(replayed.results)).toBe(JSON.stringify(game.results));
  });

  it("raises the guaranteed supplier event and shows its effect on cost", () => {
    const game = playHeadless({
      locationId: "downtown",
      startingCash: 5_000_000,
      seed: "headless-1",
      policy: deferAllPolicy,
    });
    const raised = game.results.some((r) =>
      r.newEvents.some((e) => e.definitionId === "supplier_price_increase"),
    );
    expect(raised).toBe(true);
    const first = game.results[0]?.snapshot.metrics.unitCost ?? 0;
    const last = game.results[game.results.length - 1]?.snapshot.metrics.unitCost ?? 0;
    expect(last).toBeGreaterThan(first);
  });

  it("prints a readable weekly table", () => {
    const game = playHeadless({ locationId: "downtown", startingCash: 5_000_000, seed: "table" });
    const table = formatTable(game);
    expect(table).toContain("W01");
    expect(table).toContain("status:");
    expect(headlessInitial("downtown", 1).startDate).toBe("2026-01-05");
  });
});
