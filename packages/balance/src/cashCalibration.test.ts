import { describe, expect, it } from "vitest";
import { collectRuns, score, warningsByWeek } from "./cashCalibration";
import type { CashRun, Warning } from "./cashCalibration";
import { coffeeTarget, onlineStoreTarget } from "./target";

const n = null;
const run = (over: Partial<CashRun>): CashRun => ({
  business: "b",
  strategy: "s",
  location: "l",
  budget: "normal",
  seedIndex: 0,
  weeks: 6,
  bankrupt: false,
  warnings: [n, n, n, n, n, n],
  cash: [100, 100, 100, 100, 100, 100],
  ...over,
});
const w = (...xs: ("m" | "h" | null)[]): Warning[] =>
  xs.map((x) => (x === "m" ? "medium" : x === "h" ? "high" : null));
const broke = [100, 50, 0, -50, -100, -300];

describe("warnings are what the finding showed at the time", () => {
  it("shows each week only the weeks played so far, never the ones to come", () => {
    const seen: number[] = [];
    const snaps = Array.from({ length: 4 }, () => ({}) as never);
    const out = warningsByWeek(snaps, (weeks) => {
      seen.push(weeks.length);
      return weeks.length === 3 ? "high" : null;
    });
    expect(seen).toEqual([1, 2, 3, 4]);
    expect(out).toEqual([null, null, "high", null]);
  });
});

describe("scoring a warning against what happened", () => {
  // A: warned early and went bankrupt. B: warned only in the last two weeks, bankrupt. C: bankrupt,
  // never warned. D: solvent, a medium warning. E: solvent, a high warning. F: solvent, no warning.
  // G: no warning and never bankrupt, but cash dipped below zero. H: no warning, cash touched zero.
  const runs = [
    run({ bankrupt: true, warnings: w(n, n, "m", "h", "h", "h"), cash: broke }),
    run({ bankrupt: true, warnings: w(n, n, n, n, "h", "h"), cash: broke }),
    run({ bankrupt: true, warnings: w(n, n, n, n, n, n), cash: broke }),
    run({ warnings: w(n, "m", "m", n, n, n) }),
    run({ warnings: w(n, n, n, "h", "h", n) }),
    run({}),
    run({ cash: [100, 50, -10, 50, 100, 100] }),
    run({ cash: [100, 50, 0, 50, 100, 100] }), // H: down to exactly nothing is not below zero
  ];
  const c = score(runs);

  it("counts bankruptcies, and the ones warned at least two weeks ahead", () => {
    expect(c.runs).toBe(8);
    expect(c.bankruptRuns).toBe(3);
    expect(c.warnedBeforeBankruptcy).toBe(1); // A: first warning in week 3 of 6. B's came 1 week ahead.
    expect(c.medianLeadWeeks).toBe(2); // leads of 3 (A) and 1 (B)
  });

  it("changes what counts as early when asked", () => {
    expect(score(runs, { minLead: 1 }).warnedBeforeBankruptcy).toBe(2);
    expect(score(runs, { minLead: 4 }).warnedBeforeBankruptcy).toBe(0);
  });

  it("counts how many runs that stayed solvent were warned anyway, and how many of them high", () => {
    expect(c.fineRuns).toBe(5);
    expect(c.fineRunsWarned).toBe(2); // D and E
    expect(c.fineRunsWarnedHigh).toBe(1); // E
  });

  it("counts runs whose cash never went below zero separately from runs that were not bankrupt", () => {
    // D, E, F and H never went below zero (G did, and the bankrupt runs did).
    expect(c.neverShortRuns).toBe(4);
    expect(c.neverShortWarned).toBe(2);
  });

  it("gives the median week of the first warning over every run that was warned", () => {
    expect(c.medianFirstWarningWeek).toBe(3.5); // weeks 3, 5, 2 and 4
  });

  it("says how often a bankruptcy followed within four weeks, by what was showing", () => {
    // The final week of a run is not counted: nothing is left to predict.
    expect(c.followedByBankruptcy.high).toEqual({ weeks: 5, rate: 3 / 5 });
    expect(c.followedByBankruptcy.medium).toEqual({ weeks: 3, rate: 1 / 3 });
    expect(c.followedByBankruptcy.none).toEqual({ weeks: 32, rate: 8 / 32 });
    expect(score(runs, { horizon: 1 }).followedByBankruptcy.high).toEqual({
      weeks: 5,
      rate: 2 / 5, // only the weeks right before the end
    });
  });

  it("has no rate where nothing was showing at that level", () => {
    const quiet = score([run({})]);
    expect(quiet.followedByBankruptcy.high).toEqual({ weeks: 0, rate: null });
    expect(quiet.medianLeadWeeks).toBeNull();
    expect(quiet.medianFirstWarningWeek).toBeNull();
  });
});

/**
 * What the real finding does across simulated runs, with the same seeds every time. These are the
 * findings of `pnpm balance:cash`, held as bands so that a change to the rule that makes it warn
 * every player, or miss bankruptcies, fails here.
 */
describe.each([
  ["the coffee shop", coffeeTarget],
  ["the online store", onlineStoreTarget],
] as const)("the cash finding across simulated runs of %s", (_name, target) => {
  const runs = collectRuns({ target, seeds: 6 });
  const all = score(runs);
  const normal = score(runs.filter((r) => r.budget === "normal"));

  it("plays enough runs to mean something, and some go bankrupt", () => {
    expect(runs.length).toBeGreaterThanOrEqual(200);
    expect(all.bankruptRuns).toBeGreaterThan(10);
  });

  it("warns at least two weeks ahead in nearly every bankruptcy", () => {
    expect(all.warnedBeforeBankruptcy / all.bankruptRuns).toBeGreaterThanOrEqual(0.95);
    expect(all.medianLeadWeeks).toBeGreaterThanOrEqual(4);
  });

  it("does not warn every player of an ordinary start: most Normal-budget runs see no high warning", () => {
    // The first version showed in every Normal-budget run, and a high one in 26% (coffee) and
    // 90% (store) of them.
    expect(normal.fineRunsWarnedHigh / normal.fineRuns).toBeLessThanOrEqual(0.35);
    expect(normal.fineRunsWarned / normal.fineRuns).toBeLessThanOrEqual(0.8);
  });

  it("says nothing to the player who starts with plenty of cash", () => {
    const easy = score(runs.filter((r) => r.budget === "easy"));
    expect(easy.fineRunsWarned / easy.fineRuns).toBeLessThanOrEqual(0.05);
  });

  it("means something when it is high: a bankruptcy follows within four weeks far more often than when it is not showing", () => {
    const { high, none } = all.followedByBankruptcy;
    expect(high.rate).toBeGreaterThanOrEqual(0.2);
    expect(none.rate).toBeLessThanOrEqual(0.02);
  });
});
