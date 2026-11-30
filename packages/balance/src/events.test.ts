import { describe, expect, it } from "vitest";
import { coffeeShopEvents, coffeeShopModel } from "@groundup/content";
import { HIDDEN_KEYS, runGame } from "@groundup/engine";
import type { Policy } from "@groundup/engine";
import { measureCoverage, modelWithOnly } from "./coverage";
import { headlessInitial } from "./headless";

describe("every option of every event runs through a full game", () => {
  for (const event of coffeeShopEvents) {
    for (const option of event.options) {
      it(`${event.id} → ${option.id}`, () => {
        const model = modelWithOnly(coffeeShopModel, event);
        const policy: Policy = (state) =>
          state.activeEvents.map((e) => ({ eventInstanceId: e.instanceId, optionId: option.id }));

        const game = runGame({
          initial: headlessInitial("downtown", 5_000_000),
          seed: `smoke-${event.id}-${option.id}`,
          model,
          policy,
        });

        // The event was raised and the chosen option was the one applied (not a default).
        const applied = game.results
          .flatMap((r) => r.applied)
          .find((d) => d.definitionId === event.id);
        expect(applied?.optionId).toBe(option.id);
        expect(applied?.automatic).toBe(false);

        for (const result of game.results) {
          for (const key of HIDDEN_KEYS) {
            expect(result.state.stats[key]).toBeGreaterThanOrEqual(0);
            expect(result.state.stats[key]).toBeLessThanOrEqual(100);
          }
          expect(result.state.stats.employees).toBeGreaterThanOrEqual(0);
          expect(Number.isInteger(result.snapshot.metrics.cash)).toBe(true);
          for (const effect of result.trace.effects) {
            const sum = effect.drivers.reduce((acc, d) => acc + d.contribution, 0);
            expect(Math.abs(sum - effect.delta)).toBeLessThan(1e-6);
          }
        }
      });
    }
  }
});

describe("event pacing across many seeded games", () => {
  const coverage = measureCoverage({ seedsPerCombo: 15 });

  it("raises every guaranteed event in every run that lasts long enough", () => {
    for (const event of coffeeShopEvents) {
      if (event.guaranteedAt === undefined) continue;
      // Games that end in bankruptcy early never reach the later guaranteed events, and
      // some can also be raised earlier by chance, so only eligible games are checked.
      expect(coverage.eligibleRuns[event.id]).toBeGreaterThan(0);
      expect(coverage.missedGuaranteed[event.id] ?? 0).toBe(0);
    }
  });

  it("lets every chance event occur, but not in every game", () => {
    for (const event of coffeeShopEvents) {
      if (event.guaranteedAt !== undefined) continue;
      const share = (coverage.runsWithEvent[event.id] ?? 0) / coverage.runs;
      expect(share).toBeGreaterThan(0.1);
      expect(share).toBeLessThan(0.95);
    }
  });

  it("keeps the number of events per game near the planned ~8", () => {
    expect(coverage.averageEventsPerRun).toBeGreaterThan(6);
    expect(coverage.averageEventsPerRun).toBeLessThan(11);
  });
});
