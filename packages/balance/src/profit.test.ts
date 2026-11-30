import { describe, expect, it } from "vitest";
import { GOAL_COST_COVERAGE, coffeeShopModel } from "@groundup/content";
import { defaultOptionPolicy, runGame } from "@groundup/engine";
import { headlessInitial } from "./headless";
import {
  oracleGame,
  pathRows,
  profitPath,
  coverageObjective,
  runRateObjective,
  scoreObjective,
} from "./profit";

const initial = headlessInitial("university", 5_000_000);
const plain = (seed: string) =>
  runGame({
    initial,
    seed,
    model: coffeeShopModel,
    policy: defaultOptionPolicy(coffeeShopModel),
  });

describe("profit paths", () => {
  it("reads weekly profit, the first profitable week and the end run-rate from a game", () => {
    const game = plain("p-1");
    const path = profitPath(game);
    expect(path.weekly).toHaveLength(game.results.length);
    const first = path.weekly.findIndex((p) => p > 0);
    expect(path.firstProfitWeek).toBe(first >= 0 ? first + 1 : null);
    const last4 = path.weekly.slice(-4);
    expect(path.runRate).toBeCloseTo(last4.reduce((a, b) => a + b, 0) / last4.length, 6);
    expect(path.finalCash).toBe(game.finalState.cash);
  });

  it("measures how close sales are to break-even sales at the end of the run", () => {
    const game = plain("p-2");
    const path = profitPath(game);
    expect(path.coverage).not.toBeNull();
    expect(path.coverage as number).toBeGreaterThan(0);
    // A business that loses money cannot have covered its costs.
    if (path.runRate < 0) expect(path.coverage as number).toBeLessThan(1);
    expect(coverageObjective(game)).toBe(path.coverage);
  });

  it("the goal is a share of break-even sales, between 0 and 1", () => {
    expect(GOAL_COST_COVERAGE).toBeGreaterThan(0);
    expect(GOAL_COST_COVERAGE).toBeLessThanOrEqual(1);
  });
});

describe("the best-play search", () => {
  it("never does worse than doing nothing, on what it aims at", () => {
    for (const seed of ["o-1", "o-2", "o-3"]) {
      const base = plain(seed);
      for (const objective of [scoreObjective, runRateObjective, coverageObjective]) {
        const best = oracleGame({ initial, seed, objective });
        expect(objective(best)).toBeGreaterThanOrEqual(objective(base));
      }
    }
  });

  it("plays the same game for the same seed", () => {
    const a = oracleGame({ initial, seed: "o-4" });
    const b = oracleGame({ initial, seed: "o-4" });
    expect(a.record.decisions).toEqual(b.record.decisions);
  });

  it("can be replayed from its record like any run", () => {
    const best = oracleGame({ initial, seed: "o-5" });
    expect(best.record.decisions.length).toBe(best.results.length);
  });
});

describe("pathRows", () => {
  it("summarises each player, location and budget, with a goal that can be changed", () => {
    const rows = pathRows({ seeds: 2, budgetIds: ["normal"], oracle: false });
    expect(rows.length).toBe(5 * 3);
    expect(rows.every((r) => r.games === 2)).toBe(true);
    const easy = pathRows({ seeds: 2, budgetIds: ["normal"], oracle: false, goalCoverage: -1 });
    expect(easy.every((r) => r.reachedGoal === 1)).toBe(true);
    const impossible = pathRows({
      seeds: 2,
      budgetIds: ["normal"],
      oracle: false,
      goalCoverage: 99,
    });
    expect(impossible.every((r) => r.reachedGoal === 0)).toBe(true);
    expect(rows.every((r) => r.coverages.length === 2)).toBe(true);
  });
});
