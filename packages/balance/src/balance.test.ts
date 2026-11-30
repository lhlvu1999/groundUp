import { describe, expect, it } from "vitest";
import { budgets, coffeeShopModel } from "@groundup/content";
import { createInitialState } from "@groundup/engine";
import type { EventDefinition, ModelDefinition, SimState } from "@groundup/engine";
import { BANDS, checkBands } from "./bands";
import { headlessInitial } from "./headless";
import { analyzeEvents, buildReport, formatReport } from "./report";
import type { BalanceReport, EventAnalysis } from "./report";
import { runMonteCarlo, scenarioKey } from "./simulate";
import type { RunSummary } from "./simulate";
import { comparePaired, mean, median, quantile, share } from "./stats";
import { strategies, strategyById } from "./strategies";

// ─── Statistics ────────────────────────────────────────────────────────────

describe("stats", () => {
  it("computes mean, median and quantiles", () => {
    expect(mean([1, 2, 3, 4])).toBe(2.5);
    expect(mean([])).toBe(0);
    expect(median([5, 1, 3])).toBe(3);
    expect(quantile([0, 10], 0.25)).toBe(2.5);
    expect(quantile([7], 0.9)).toBe(7);
    expect(share(1, 4)).toBe(0.25);
    expect(share(1, 0)).toBe(0);
  });

  it("compares paired scores over shared keys only", () => {
    const a = new Map([
      ["x", 10],
      ["y", 5],
      ["only-a", 99],
    ]);
    const b = new Map([
      ["x", 4],
      ["y", 5],
      ["only-b", 99],
    ]);
    const result = comparePaired(a, b);
    expect(result.pairs).toBe(2);
    expect(result.aWinShare).toBe(0.5);
    expect(result.bWinShare).toBe(0);
    expect(result.meanDiff).toBe(3);
  });
});

// ─── Strategies ────────────────────────────────────────────────────────────

/** An event with one option per attitude: free cash, a growth investment, a pure cost, nothing. */
const probeEvent: EventDefinition = {
  id: "probe",
  version: 1,
  category: "opportunity",
  severity: "info",
  titleKey: "t",
  summaryKey: "s",
  preconditions: [],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 0,
  expiresAfter: 2,
  defaultOptionId: "nothing",
  options: [
    { id: "nothing", labelKey: "x", tradeoffs: [], effects: [] },
    {
      id: "grow",
      labelKey: "x",
      tradeoffs: ["capacity_up"],
      effects: [
        { kind: "expense", amount: 100_000, note: "n" },
        { kind: "stat", target: "reputation", mode: "add", value: 6, note: "n" },
        { kind: "stat", target: "loyalty", mode: "add", value: 6, note: "n" },
      ],
    },
    {
      id: "pocket",
      labelKey: "x",
      tradeoffs: ["cash_now"],
      effects: [{ kind: "cash", amount: 60_000, note: "n" }],
    },
    {
      id: "waste",
      labelKey: "x",
      tradeoffs: ["cost_now"],
      effects: [{ kind: "expense", amount: 200_000, note: "n" }],
    },
  ],
};

const probeModel: ModelDefinition = { ...coffeeShopModel, events: [probeEvent] };

function probeState(cash: number, seed = "s"): SimState {
  const state = createInitialState(headlessInitial("downtown", cash), seed, probeModel);
  expect(state.activeEvents).toHaveLength(1);
  return state;
}

const pick = (id: Parameters<typeof strategyById>[0], state: SimState, seed = "s") =>
  strategyById(id).choose(state, { model: probeModel, seed })[0]?.optionId;

describe("strategies", () => {
  it("do_nothing takes the default option", () => {
    expect(pick("do_nothing", probeState(5_000_000))).toBe("nothing");
  });

  it("cheap protects cash: it takes the option that brings money in", () => {
    expect(pick("cheap", probeState(5_000_000))).toBe("pocket");
  });

  it("growth invests when it can afford to, and turns frugal when it cannot", () => {
    expect(pick("growth", probeState(5_000_000))).toBe("grow");
    // The investment costs $1,000; with only $2,000 on hand that is over 15% of cash, so it
    // cannot be afforded. The bot then picks among what it can afford, never the investment.
    const poor = pick("growth", probeState(200_000));
    expect(poor).not.toBe("grow");
    expect(poor).not.toBe("waste");
  });

  it("balanced weighs everything and avoids the pure cost", () => {
    const choice = pick("balanced", probeState(5_000_000));
    expect(choice).not.toBe("waste");
  });

  it("random is reproducible per seed, varies across seeds, and reaches every option", () => {
    const first = pick("random", probeState(5_000_000, "a"), "a");
    expect(pick("random", probeState(5_000_000, "a"), "a")).toBe(first);
    const seen = new Set(
      Array.from({ length: 60 }, (_, i) => pick("random", probeState(5_000_000, `r${i}`), `r${i}`)),
    );
    expect(seen.size).toBe(probeEvent.options.length);
  });

  it("exposes the five documented strategies", () => {
    expect(strategies.map((s) => s.id).sort()).toEqual(
      ["balanced", "cheap", "do_nothing", "growth", "random"].sort(),
    );
    expect(() => strategyById("nope" as never)).toThrow(/Unknown strategy/);
  });
});

// ─── Monte Carlo ───────────────────────────────────────────────────────────

describe("runMonteCarlo", () => {
  const plan = { seedsPerCombo: 2, seedPrefix: "test" };
  const runs = runMonteCarlo(plan);

  it("plays strategies x locations x budgets x seeds games", () => {
    expect(runs).toHaveLength(5 * 3 * 3 * 2);
  });

  it("is deterministic", () => {
    expect(JSON.stringify(runMonteCarlo(plan))).toBe(JSON.stringify(runs));
  });

  it("gives every strategy the same luck in the same scenario", () => {
    const byScenario = new Map<string, RunSummary[]>();
    for (const r of runs)
      byScenario.set(scenarioKey(r), [...(byScenario.get(scenarioKey(r)) ?? []), r]);
    for (const group of byScenario.values()) {
      expect(group).toHaveLength(5);
      // All strategies start with identical cash and the same location.
      expect(new Set(group.map((g) => g.startingCash)).size).toBe(1);
    }
  });

  it("records a finite score and sane fields for every run", () => {
    for (const r of runs) {
      expect(Number.isFinite(r.score)).toBe(true);
      expect(r.weeks).toBeGreaterThan(0);
      expect(r.minCash).toBeLessThanOrEqual(r.startingCash);
    }
  });
});

// ─── Report and bands ──────────────────────────────────────────────────────

function run(
  strategy: string,
  seedIndex: number,
  score: number,
  over: Partial<RunSummary> = {},
): RunSummary {
  return {
    strategy,
    location: "downtown",
    budget: "normal",
    seedIndex,
    status: "complete",
    weeks: 12,
    startingCash: 5_000_000,
    finalCash: score,
    minCash: 4_000_000,
    runRate: 0,
    score,
    avgWait: 3,
    maxCustomers: 1000,
    choices: [],
    eventsRaised: 8,
    ...over,
  };
}

/** `n` paired games where each strategy scores the listed amount every time. */
function paired(
  scores: Record<string, number>,
  n = 20,
  over: Partial<RunSummary> = {},
): RunSummary[] {
  return Array.from({ length: n }, (_, i) =>
    Object.entries(scores).map(([strategy, score]) => run(strategy, i, score, over)),
  ).flat();
}

const emptyEvents: EventAnalysis[] = [];
const full = (runs: RunSummary[]): BalanceReport => ({
  ...buildReport(runs, 20),
  events: emptyEvents,
});

describe("buildReport", () => {
  it("ranks strategies, finds best/worst, and measures decision impact against the median", () => {
    const report = full(paired({ cheap: 120, do_nothing: 100, growth: 80 }));
    expect(report.bestStrategy).toBe("cheap");
    expect(report.worstStrategy).toBe("growth");
    expect(report.decisionImpact).toBeCloseTo((120 - 80) / 100, 6);
  });

  it("computes bankruptcy per budget, pooled and per strategy", () => {
    const runs = [
      ...paired({ a: 10, b: 20 }, 10, { budget: "hard", status: "bankrupt" }),
      ...paired({ a: 10, b: 20 }, 10, { budget: "normal" }),
    ];
    const report = full(runs);
    expect(report.budgets.find((b) => b.budget === "hard")?.bankruptcyRate).toBe(1);
    expect(report.budgets.find((b) => b.budget === "normal")?.bankruptcyRate).toBe(0);
  });

  it("computes the share of scenarios each strategy wins (ties go to nobody)", () => {
    const runs = [
      ...paired({ a: 10, b: 5 }, 6),
      ...Array.from({ length: 4 }, (_, i) => [run("a", 100 + i, 7), run("b", 100 + i, 7)]).flat(),
    ];
    const report = full(runs);
    expect(report.strategies.find((s) => s.strategy === "a")?.bestShare).toBeCloseTo(0.6, 6);
    expect(report.strategies.find((s) => s.strategy === "b")?.bestShare).toBe(0);
  });

  it("detects a dominant strategy only when it wins nearly every paired game by a clear margin", () => {
    expect(full(paired({ a: 1_000_000, b: 700_000, c: 600_000 })).dominantStrategy).toBe("a");
    expect(full(paired({ a: 1_000_050, b: 1_000_000 })).dominantStrategy).toBeNull();
  });

  it("flags runaway outcomes", () => {
    const report = full([
      run("a", 0, 1),
      run("a", 1, 1, { finalCash: 999_000_000 }),
      run("a", 2, 1, { maxCustomers: 99_999 }),
      run("a", 3, Number.NaN, { finalCash: Number.NaN }),
    ]);
    expect(report.runaway).toHaveLength(3);
  });

  it("formats a readable report", () => {
    const text = formatReport(full(paired({ cheap: 120, growth: 80 })));
    expect(text).toContain("cheap");
    expect(text).toContain("Bankruptcy by budget");
    expect(text).toContain("Decision impact");
  });
});

describe("checkBands", () => {
  const healthy = (): BalanceReport => {
    // Strategies that trade wins, so no one dominates, with a wide enough spread.
    const runs: RunSummary[] = [];
    const budgetsToCover = [
      { id: "hard", bankrupt: 0.4 },
      { id: "normal", bankrupt: 0 },
      { id: "easy", bankrupt: 0 },
    ] as const;
    for (const b of budgetsToCover) {
      for (let i = 0; i < 20; i++) {
        const status = i < b.bankrupt * 20 ? ("bankrupt" as const) : ("complete" as const);
        const wave = i % 3;
        runs.push(
          run("do_nothing", i, 100, { budget: b.id, status }),
          run("cheap", i, wave === 0 ? 150 : 125, { budget: b.id, status }),
          run("growth", i, wave === 1 ? 160 : 110, { budget: b.id, status }),
          run("balanced", i, wave === 2 ? 140 : 105, { budget: b.id, status }),
          run("random", i, 115, { budget: b.id, status }),
        );
      }
    }
    return { ...buildReport(runs, 20), events: emptyEvents };
  };

  it("passes a healthy report", () => {
    expect(checkBands(healthy())).toEqual([]);
  });

  const rules = (report: BalanceReport) => checkBands(report).map((v) => v.rule);

  it("fails when a bankruptcy band is missed", () => {
    const report = healthy();
    const hard = report.budgets.find((b) => b.budget === "hard");
    if (!hard) throw new Error("no hard budget");
    hard.bankruptcyRate = 0.05;
    expect(rules(report)).toContain("bankruptcy-band");
    hard.bankruptcyRate = 0.4;
    const easy = report.budgets.find((b) => b.budget === "easy");
    if (!easy) throw new Error("no easy budget");
    easy.bankruptcyRate = 0.5;
    expect(rules(report)).toContain("bankruptcy-band");
  });

  it("fails when decisions do not matter", () => {
    const report = healthy();
    report.decisionImpact = 0.05;
    expect(rules(report)).toContain("decisions-matter");
  });

  it("fails when doing nothing is the best strategy", () => {
    const report = healthy();
    report.bestStrategy = "do_nothing";
    expect(rules(report)).toContain("do-nothing-best");
  });

  it("fails on a dominant strategy and on a strategy that is best too often", () => {
    const report = healthy();
    report.dominantStrategy = "cheap";
    expect(rules(report)).toContain("dominant-strategy");
    const cheap = report.strategies.find((s) => s.strategy === "cheap");
    if (!cheap) throw new Error("no cheap");
    cheap.bestShare = 0.9;
    expect(rules(report)).toContain("strategy-too-good");
  });

  it("fails when acting is usually worse than doing nothing", () => {
    const runs = paired({ do_nothing: 100, cheap: 90, growth: 120, balanced: 120, random: 110 });
    const report = { ...buildReport(runs, 20), events: emptyEvents };
    expect(checkBands(report).map((v) => v.rule)).toContain("acting-punished");
  });

  it("fails on runaway values", () => {
    const report = healthy();
    report.runaway = ["x"];
    expect(rules(report)).toContain("runaway-values");
  });

  it("fails an event only when the same option clearly wins in every location and budget", () => {
    const cell = (best: string, loc: string, budget: string, share = 0.95, adv = 100_000) => ({
      location: loc,
      budget,
      bestOption: best,
      bestShare: share,
      advantage: adv,
      meanScoreByOption: {},
    });
    const all = (best: (i: number) => string, share = 0.95, adv = 100_000) =>
      ["downtown", "residential", "university"].flatMap((l, li) =>
        ["hard", "normal", "easy"].map((b, bi) => cell(best(li * 3 + bi), l, b, share, adv)),
      );

    const solved: EventAnalysis = { event: "x", cells: all(() => "a"), distinctBest: 1 };
    const contextual: EventAnalysis = {
      event: "y",
      cells: all((i) => (i % 2 === 0 ? "a" : "b")),
      distinctBest: 2,
    };
    const unclear: EventAnalysis = { event: "z", cells: all(() => "a", 0.5), distinctBest: 1 };
    const tiny: EventAnalysis = { event: "w", cells: all(() => "a", 0.95, 100), distinctBest: 1 };

    const report = healthy();
    report.events = [solved, contextual, unclear, tiny];
    const messages = checkBands(report)
      .filter((v) => v.rule === "solved-event")
      .map((v) => v.message);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain("x:");
  });

  it("keeps the bankruptcy bands for all three budgets defined", () => {
    expect(Object.keys(BANDS.bankruptcy).sort()).toEqual(["easy", "hard", "normal"]);
    expect(budgets.map((b) => b.id).sort()).toEqual(["easy", "hard", "normal"]);
  });
});

// ─── Event analysis ────────────────────────────────────────────────────────

describe("analyzeEvents", () => {
  const analysis = analyzeEvents({ seeds: 3, locations: ["downtown"] });

  it("covers every event in every budget for the requested locations", () => {
    expect(analysis).toHaveLength(coffeeShopModel.events.length);
    for (const event of analysis) {
      expect(event.cells).toHaveLength(budgets.length);
      expect(event.distinctBest).toBeGreaterThanOrEqual(1);
      for (const cell of event.cells) {
        expect(cell.bestShare).toBeGreaterThanOrEqual(0);
        expect(cell.bestShare).toBeLessThanOrEqual(1);
        expect(Object.keys(cell.meanScoreByOption).length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("is deterministic", () => {
    expect(JSON.stringify(analyzeEvents({ seeds: 3, locations: ["downtown"] }))).toBe(
      JSON.stringify(analysis),
    );
  });
});
