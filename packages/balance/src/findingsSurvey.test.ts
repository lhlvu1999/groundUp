import { METRIC_UNITS } from "@groundup/engine";
import type { Completeness, MetricKey, MetricSnapshot } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import { describeSurvey, sightings, survey } from "./findingsSurvey";
import { playRuns } from "./playRuns";
import type { PlayedRun } from "./playRuns";
import { coffeeTarget, onlineStoreTarget } from "./target";

const KEYS = Object.keys(METRIC_UNITS) as MetricKey[];

/** A week with every figure at nothing unless given. */
function snap(over: Partial<Record<MetricKey, number>>, i: number): MetricSnapshot {
  return {
    businessId: "t",
    periodId: `W${i + 1}`,
    source: "simulation",
    sourceVersion: "test",
    currency: "USD",
    metrics: { ...Object.fromEntries(KEYS.map((k) => [k, 0])), ...over },
    completeness: Object.fromEntries(KEYS.map((k) => [k, "provided" as Completeness])) as Record<
      MetricKey,
      Completeness
    >,
  };
}
const weeks = (count: number, over: Partial<Record<MetricKey, number>>): MetricSnapshot[] =>
  Array.from({ length: count }, (_, i) => snap(over, i));
const played = (snapshots: MetricSnapshot[]): PlayedRun => ({
  business: "b",
  strategy: "s",
  location: "l",
  budget: "normal",
  seedIndex: 0,
  bankrupt: false,
  snapshots,
});

describe("what each rule showed, week by week", () => {
  it("shows a rule from the week it has the weeks it needs, and only while its condition holds", () => {
    // Losing 100,000 a week with 300,000 in cash: three weeks of runway, high priority from week 3.
    const seen = sightings(weeks(5, { cash: 300_000, profit: -100_000 }));
    expect(seen.cash_runway).toEqual([null, null, "high", "high", "high"]);
    for (const id of [
      "unprofitable_growth",
      "labor_efficiency",
      "working_capital",
      "lost_sales",
    ] as const) {
      expect(seen[id], id).toEqual([null, null, null, null, null]);
    }
  });

  it("gives one entry per week for every rule", () => {
    const seen = sightings(weeks(4, {}));
    for (const entries of Object.values(seen)) expect(entries).toHaveLength(4);
  });

  it("shows each week only what the weeks so far say: a later change does not reach back", () => {
    const run = [
      ...weeks(3, { cash: 6_000_000, profit: 100_000 }),
      ...weeks(2, { cash: 100_000, profit: -100_000 }),
    ];
    expect(sightings(run).cash_runway.slice(0, 3)).toEqual([null, null, null]);
  });
});

describe("counting how often a rule shows across runs", () => {
  // R1: losing, cash for 3 weeks. R2: healthy. R3: two weeks only. R4: losing, 7 weeks of cash.
  // R5: turns away customers.
  const runs = [
    played(weeks(5, { cash: 300_000, profit: -100_000 })),
    played(weeks(5, { cash: 6_000_000, profit: 100_000 })),
    played(weeks(2, { cash: 300_000, profit: -100_000 })),
    played(weeks(4, { cash: 700_000, profit: -100_000 })),
    played(weeks(4, { cash: 6_000_000, profit: 100_000, customers: 500, lostCustomers: 100 })),
  ];
  const rows = survey(runs);
  const row = (id: string) => rows.find((r) => r.id === id)!;

  it("counts the runs that were long enough for the rule to run at all", () => {
    expect(row("cash_runway").runs).toBe(5);
    expect(row("cash_runway").eligibleRuns).toBe(4); // not the two-week run
    expect(row("unprofitable_growth").eligibleRuns).toBe(4); // needs four weeks: not the two-week run
  });

  it("counts runs where it showed, at its top level, and the weeks it showed", () => {
    const c = row("cash_runway");
    expect(c.shownRuns).toBe(2); // R1 and R4
    expect(c.highRuns).toBe(1); // R1: under four weeks of runway. R4 has seven: medium.
    expect(c.weeksShown).toBe(5); // R1 in weeks 3, 4, 5; R4 in weeks 3, 4
    expect(c.weeksEligible).toBe(3 + 3 + 2 + 2); // weeks 3 onward of R1, R2, R4, R5
  });

  it("gives when it first showed and for how long, over the runs it showed in", () => {
    const c = row("cash_runway");
    expect(c.medianFirstWeek).toBe(3);
    expect(c.medianWeeksShown).toBe(2.5); // 3 weeks and 2 weeks
  });

  it("treats medium as the top level for an opportunity, which has no high", () => {
    const l = row("lost_sales");
    expect(l.shownRuns).toBe(1);
    expect(l.highRuns).toBe(1);
  });

  it("has nothing to report for a rule that never showed", () => {
    const w = row("working_capital");
    expect(w.shownRuns).toBe(0);
    expect(w.medianFirstWeek).toBeNull();
    expect(w.medianWeeksShown).toBeNull();
  });

  it("prints a line per rule", () => {
    const text = describeSurvey("Test", rows);
    for (const id of [
      "unprofitable_growth",
      "labor_efficiency",
      "cash_runway",
      "working_capital",
      "lost_sales",
    ]) {
      expect(text).toContain(id);
    }
    expect(text).toContain("Test (5 runs)");
  });
});

/**
 * What the real findings do across simulated runs, on the same seeds every time. These hold the
 * result of `pnpm balance:findings` as bands: a rule that comes to show in nearly every run, or a
 * rule that was tightened and drifts back, fails here.
 */
describe.each([
  ["the coffee shop", coffeeTarget],
  ["the online store", onlineStoreTarget],
] as const)("the findings across simulated runs of %s", (_name, target) => {
  const rows = survey(playRuns({ target, seeds: 6 }));
  const row = (id: string) => rows.find((r) => r.id === id)!;

  it("runs every rule on nearly every run", () => {
    for (const r of rows) expect(r.eligibleRuns / r.runs, r.id).toBeGreaterThan(0.9);
  });

  it("shows no rule in nearly every run: a finding that is always there tells nobody anything", () => {
    for (const r of rows) expect(r.shownRuns / r.eligibleRuns, r.id).toBeLessThan(0.85);
  });

  it("shows growth against profit in few runs: one-off costs are not growth costing more", () => {
    // The first version, which took profit with one-off costs in it, showed in 12% of coffee runs
    // and 37% of store runs.
    expect(
      row("unprofitable_growth").shownRuns / row("unprofitable_growth").eligibleRuns,
    ).toBeLessThan(0.1);
  });

  it("keeps the other rules in the range they were measured in", () => {
    expect(row("labor_efficiency").shownRuns / row("labor_efficiency").eligibleRuns).toBeLessThan(
      0.3,
    );
    expect(row("working_capital").shownRuns / row("working_capital").eligibleRuns).toBeLessThan(
      0.15,
    );
  });
});
