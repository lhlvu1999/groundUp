import { METRIC_UNITS } from "@groundup/engine";
import type { Completeness, MetricKey, MetricSnapshot } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import {
  CONFIDENCE_REASON_KEYS,
  FINDING_KEYS,
  HEURISTIC_IDS,
  MIN_WEEKS,
  confidenceFor,
  runHeuristics,
} from "./index";
import type { HeuristicId } from "./index";

const ALL_KEYS = Object.keys(METRIC_UNITS) as MetricKey[];
type Over = Partial<Record<MetricKey, number>>;

/** A steady, healthy week unless overridden. Money is in cents. */
function snap(over: Over = {}, i = 0): MetricSnapshot {
  return {
    businessId: "t",
    periodId: `W${String(i + 1).padStart(2, "0")}`,
    source: "simulation",
    sourceVersion: "test",
    currency: "USD",
    metrics: {
      cash: 6_000_000,
      revenue: 800_000,
      cogs: 250_000,
      labor: 200_000,
      rent: 120_000,
      otherFixed: 50_000,
      marketing: 15_000,
      oneOffExpense: 0,
      grossProfit: 550_000,
      profit: 100_000,
      customers: 1500,
      price: 500,
      unitCost: 162,
      employees: 3,
      receivables: 0,
      payables: 0,
      utilization: 0.7,
      waitMinutes: 2.5,
      lostCustomers: 0,
      complaints: 0,
      ...over,
    },
    completeness: Object.fromEntries(
      ALL_KEYS.map((k) => [k, "provided" as Completeness]),
    ) as Record<MetricKey, Completeness>,
  };
}

/** `count` weeks, each built from the week's number. */
const weeks = (count: number, over: (i: number) => Over = () => ({})): MetricSnapshot[] =>
  Array.from({ length: count }, (_, i) => snap(over(i), i));

/** Some weeks of one kind, then some of another. */
const then = (a: [number, Over], b: [number, Over]): MetricSnapshot[] => [
  ...weeks(a[0], () => a[1]),
  ...weeks(b[0], () => b[1]).map((_, i) => snap(b[1], a[0] + i)),
];

const find = (snaps: readonly MetricSnapshot[], id: HeuristicId) =>
  runHeuristics(snaps).findings.find((f) => f.id === id);
const skipped = (snaps: readonly MetricSnapshot[], id: HeuristicId) =>
  runHeuristics(snaps).skipped.find((s) => s.id === id);

describe("a steady, healthy business", () => {
  it("has nothing to report after twelve weeks, and every rule ran", () => {
    const report = runHeuristics(weeks(12));
    expect(report.findings).toEqual([]);
    expect(report.skipped).toEqual([]);
    expect(report.checked).toEqual([...HEURISTIC_IDS]);
  });
});

describe("unprofitable growth", () => {
  const up = (revenue: number, profit: number, extra: Over = {}): Over => ({
    revenue,
    profit,
    ...extra,
  });

  it("is found when sales grow and profit falls, with the numbers it rests on", () => {
    const f = find(
      then([3, up(800_000, 100_000)], [3, up(1_000_000, 40_000)]),
      "unprofitable_growth",
    )!;
    expect(f.kind).toBe("risk");
    expect(f.severity).toBe("medium");
    expect(f.values).toMatchObject({
      weeks: 3,
      profitPrevCents: 300_000,
      profitNowCents: 120_000,
      profitDropCents: 180_000,
    });
    expect(f.values.revenueGrowthPct).toBeCloseTo(25, 5);
    expect(f.impact).toEqual({ cents: 180_000, basisWeeks: 3 });
    expect(f.evidence).toEqual(["sales_up", "profit_down"]);
  });

  it("is high priority when profit falls by a tenth of sales or more, and not merely because the business loses money", () => {
    // A drop of 12% of the latest weeks' sales.
    expect(
      find(then([3, up(800_000, 100_000)], [3, up(1_000_000, -20_000)]), "unprofitable_growth")
        ?.severity,
    ).toBe("high");
    // Already losing money, and the loss grows by 6% of sales: serious enough to show, not high.
    expect(
      find(then([3, up(800_000, -100_000)], [3, up(1_000_000, -160_000)]), "unprofitable_growth")
        ?.severity,
    ).toBe("medium");
  });

  it("treats a drop of exactly a tenth of sales as high, and a little less as medium", () => {
    // Latest three weeks' sales are 3,000,000, so a tenth is 300,000.
    expect(
      find(then([3, up(800_000, 100_000)], [3, up(1_000_000, 0)]), "unprofitable_growth")?.severity,
    ).toBe("high");
    expect(
      find(then([3, up(800_000, 100_000)], [3, up(1_000_000, 1_000)]), "unprofitable_growth")
        ?.severity,
    ).toBe("medium");
  });

  it("is not raised when profit grows with sales, or sales do not grow enough", () => {
    expect(
      find(then([3, up(800_000, 100_000)], [3, up(1_000_000, 120_000)]), "unprofitable_growth"),
    ).toBeUndefined();
    expect(
      find(then([3, up(800_000, 100_000)], [3, up(840_000, 40_000)]), "unprofitable_growth"),
    ).toBeUndefined();
    expect(
      find(then([3, up(800_000, 100_000)], [3, up(700_000, 40_000)]), "unprofitable_growth"),
    ).toBeUndefined();
  });

  it("treats exactly 10% growth as not enough, and a little more as enough", () => {
    expect(
      find(then([3, up(1_000_000, 100_000)], [3, up(1_100_000, 30_000)]), "unprofitable_growth"),
    ).toBeUndefined();
    expect(
      find(then([3, up(1_000_000, 100_000)], [3, up(1_105_000, 30_000)]), "unprofitable_growth"),
    ).toBeDefined();
  });

  it("is not raised for a drop too small to matter next to sales, and is at exactly a twentieth", () => {
    // Latest three weeks' sales are 3,000,000, so a twentieth is 150,000 over the three weeks.
    expect(
      find(then([3, up(800_000, 100_000)], [3, up(1_000_000, 51_000)]), "unprofitable_growth"),
    ).toBeUndefined(); // down 147,000: under a twentieth
    expect(
      find(then([3, up(800_000, 100_000)], [3, up(1_000_000, 50_000)]), "unprofitable_growth"),
    ).toBeDefined(); // down exactly 150,000
  });

  it("is not raised when profit is exactly what it was", () => {
    expect(
      find(then([3, up(800_000, 100_000)], [3, up(1_000_000, 100_000)]), "unprofitable_growth"),
    ).toBeUndefined();
  });

  it("does not count a one-off cost as growth costing more", () => {
    // Profit as reported falls from 300,000 to -60,000 over the three weeks, but 450,000 of it is
    // one-off costs: before them, profit grew.
    const oneOff = then(
      [3, up(800_000, 100_000)],
      [3, up(1_000_000, -20_000, { oneOffExpense: 150_000 })],
    );
    expect(find(oneOff, "unprofitable_growth")).toBeUndefined();
  });

  it("sets aside one-off costs in the earlier weeks too, so a bad stretch before does not hide a real fall", () => {
    // Reported profit is 0 in both stretches, but the earlier one carried 300,000 of one-off costs.
    const f = find(
      then([3, up(800_000, 0, { oneOffExpense: 100_000 })], [3, up(1_000_000, 0)]),
      "unprofitable_growth",
    )!;
    expect(f.values.profitPrevCents).toBe(300_000);
    expect(f.values.profitNowCents).toBe(0);
  });

  it("looks at profit before one-off costs in what it says, so the numbers match the claim", () => {
    // Reported profit over the latest weeks is -150,000, but 90,000 of the costs were one-off: what
    // the business earns from running is -60,000, down 360,000 on the weeks before.
    const f = find(
      then([3, up(800_000, 100_000)], [3, up(1_000_000, -50_000, { oneOffExpense: 30_000 })]),
      "unprofitable_growth",
    )!;
    expect(f.values.profitPrevCents).toBe(300_000);
    expect(f.values.profitNowCents).toBe(-60_000); // (-50,000 + 30,000) a week for three weeks
    expect(f.values.profitDropCents).toBe(360_000);
  });

  it("says which costs grew, from the figures", () => {
    const base = then([3, up(800_000, 100_000)], [3, up(1_000_000, 40_000)]);
    expect(find(base, "unprofitable_growth")?.causes).toEqual([]);
    const withCosts = then(
      [3, up(800_000, 100_000, { cogs: 250_000, labor: 200_000, marketing: 15_000 })],
      [
        3,
        up(1_000_000, -60_000, {
          cogs: 450_000,
          labor: 260_000,
          marketing: 40_000,
          oneOffExpense: 90_000,
        }),
      ],
    );
    // One-off costs are not a cause: they are set aside before the comparison.
    expect(find(withCosts, "unprofitable_growth")?.causes).toEqual([
      "materials_faster",
      "team_cost_up",
      "marketing_up",
    ]);
  });

  it("waits for four weeks and says so, never guessing from fewer", () => {
    const three = then([1, up(800_000, 100_000)], [2, up(1_200_000, 10_000)]);
    expect(find(three, "unprofitable_growth")).toBeUndefined();
    expect(skipped(three, "unprofitable_growth")).toEqual({
      id: "unprofitable_growth",
      needWeeks: 4,
      haveWeeks: 3,
    });
  });

  it("cannot compare with a first stretch that had no sales", () => {
    expect(
      find(then([3, up(0, -50_000)], [3, up(1_000_000, -60_000)]), "unprofitable_growth"),
    ).toBeUndefined();
  });
});

describe("labor efficiency", () => {
  const share = (revenue: number, labor: number): Over => ({ revenue, labor });

  it("is found when the team costs more of each sale than in the business's own earlier weeks", () => {
    const f = find(
      then([3, share(800_000, 200_000)], [3, share(600_000, 200_000)]),
      "labor_efficiency",
    )!;
    expect(f.values.shareBeforePct).toBeCloseTo(25, 5);
    expect(f.values.shareNowPct).toBeCloseTo(33.33, 1);
    expect(f.values.weeks).toBe(3);
    expect(f.values.baselineWeeks).toBe(3);
    expect(f.causes).toEqual(["sales_fell"]);
    expect(f.impact?.basisWeeks).toBe(3);
    expect(f.impact!.cents).toBeCloseTo(((200_000 * 3) / 1_800_000 - 0.25) * 1_800_000, -2);
  });

  it("says when the team itself got dearer", () => {
    const f = find(
      then([3, share(800_000, 200_000)], [3, share(800_000, 300_000)]),
      "labor_efficiency",
    );
    expect(f?.causes).toEqual(["team_cost_rose"]);
  });

  it("is not raised when the share is where it was", () => {
    expect(find(weeks(8), "labor_efficiency")).toBeUndefined();
  });

  it("needs the share to be 15% above its own average and 3 points higher", () => {
    // 25% to 28.5% is 14% up: not enough. 25% to 29% is 16% up and 4 points: enough.
    expect(
      find(
        then([3, share(1_000_000, 250_000)], [3, share(1_000_000, 285_000)]),
        "labor_efficiency",
      ),
    ).toBeUndefined();
    expect(
      find(
        then([3, share(1_000_000, 250_000)], [3, share(1_000_000, 290_000)]),
        "labor_efficiency",
      ),
    ).toBeDefined();
    // A tiny share doubling is still only a point: not raised.
    expect(
      find(then([3, share(1_000_000, 50_000)], [3, share(1_000_000, 60_000)]), "labor_efficiency"),
    ).toBeUndefined();
  });

  it("is high severity when the team costs more than 60% of sales", () => {
    const f = find(
      then([3, share(800_000, 200_000)], [3, share(300_000, 200_000)]),
      "labor_efficiency",
    );
    expect(f?.severity).toBe("high");
  });

  it("needs three earlier weeks to compare with, and says so", () => {
    const five = weeks(5);
    expect(skipped(five, "labor_efficiency")).toEqual({
      id: "labor_efficiency",
      needWeeks: 6,
      haveWeeks: 5,
    });
    expect(
      find(
        weeks(6, (i) => (i >= 3 ? share(300_000, 200_000) : {})),
        "labor_efficiency",
      ),
    ).toBeDefined();
  });
});

describe("cash runway", () => {
  /** A steady loss of `loss` a week with `cash` left. */
  const losing = (count: number, loss: number, cash: number) =>
    weeks(count, () => ({ profit: -loss, cash }));

  it("is found when the loss would use up the cash in under eight weeks, with the working in the values", () => {
    const f = find(losing(3, 100_000, 500_000), "cash_runway")!;
    expect(f.kind).toBe("risk");
    expect(f.severity).toBe("medium");
    expect(f.evidence).toEqual(["runway"]);
    expect(f.impact).toBeNull();
    expect(f.values).toEqual({
      runwayWeeks: 5,
      lossPerWeekCents: 100_000,
      window: 3,
      cashCents: 500_000,
      runwayLimit: 8,
    });
  });

  it("treats just under and just over eight weeks as the line", () => {
    expect(find(losing(3, 100_000, 799_000), "cash_runway")).toBeDefined(); // 7.99 weeks
    expect(find(losing(3, 100_000, 801_000), "cash_runway")).toBeUndefined(); // 8.01 weeks
    expect(find(losing(3, 100_000, 800_000), "cash_runway")).toBeUndefined(); // exactly 8: not "under"
  });

  it("is urgent below four weeks, and only then", () => {
    expect(find(losing(3, 100_000, 399_000), "cash_runway")?.severity).toBe("high");
    expect(find(losing(3, 100_000, 401_000), "cash_runway")?.severity).toBe("medium");
    expect(find(losing(3, 100_000, 400_000), "cash_runway")?.severity).toBe("medium"); // exactly 4
  });

  it("averages the loss over the last three weeks, so one bad week does not decide it", () => {
    const profits = [100_000, 100_000, 100_000, 100_000, -200_000];
    expect(
      find(
        weeks(5, (i) => ({ profit: profits[i]!, cash: 100_000 })),
        "cash_runway",
      ),
    ).toBeUndefined(); // (100 + 100 - 200) / 3 = no loss
    const early = [-300_000, -300_000, -300_000, 100_000, 100_000, 100_000];
    expect(
      find(
        weeks(6, (i) => ({ profit: early[i]!, cash: 100_000 })),
        "cash_runway",
      ),
    ).toBeUndefined(); // the losses are older than the last three weeks
  });

  it("is not raised for a business that is making money, however little cash it holds", () => {
    expect(
      find(
        weeks(6, () => ({ cash: 100_000 })),
        "cash_runway",
      ),
    ).toBeUndefined();
  });

  it("is not raised when cash falls but the business is not losing money (that is a working capital question)", () => {
    expect(
      find(
        weeks(4, (i) => ({ cash: 2_000_000 - 500_000 * i })),
        "cash_runway",
      ),
    ).toBeUndefined();
  });

  it("is not raised when there is plenty of cash for the loss", () => {
    expect(find(losing(6, 100_000, 10_000_000), "cash_runway")).toBeUndefined();
  });

  it("is urgent when cash is below zero, whether or not the business is losing money", () => {
    const profitable = find(
      weeks(4, () => ({ cash: -50_000 })),
      "cash_runway",
    )!;
    expect(profitable.severity).toBe("high");
    expect(profitable.evidence).toEqual(["overdrawn"]);
    expect(profitable.values.runwayWeeks).toBe(0);
    expect(profitable.values.lossPerWeekCents).toBe(0); // a profit is not a negative loss
    const bleeding = find(losing(3, 100_000, -50_000), "cash_runway")!;
    expect(bleeding.evidence).toEqual(["overdrawn", "loss"]); // no "how long it lasts" below zero
    expect(bleeding.values.cashCents).toBe(-50_000);
  });

  it("treats exactly no cash as running short only if the business is losing money", () => {
    expect(
      find(
        weeks(4, () => ({ cash: 0 })),
        "cash_runway",
      ),
    ).toBeUndefined();
    const f = find(losing(3, 100_000, 0), "cash_runway")!;
    expect(f.severity).toBe("high");
    expect(f.evidence).toEqual(["runway"]); // not "below zero": it is not
  });

  it("waits for three weeks of figures rather than guess a loss from one or two", () => {
    expect(find(losing(2, 100_000, 100_000), "cash_runway")).toBeUndefined();
    expect(skipped(losing(2, 100_000, 100_000), "cash_runway")).toEqual({
      id: "cash_runway",
      needWeeks: 3,
      haveWeeks: 2,
    });
    expect(skipped(losing(3, 100_000, 100_000), "cash_runway")).toBeUndefined();
  });

  it("is not raised for a healthy business", () => {
    expect(find(weeks(6), "cash_runway")).toBeUndefined();
  });
});

describe("a possible working capital issue", () => {
  const cashes = (...values: number[]) => weeks(values.length, (i) => ({ cash: values[i]! }));

  it("is found when profit is positive and cash is still falling, with the gap in money", () => {
    const f = find(cashes(6_000_000, 6_000_000, 5_000_000, 4_000_000), "working_capital")!;
    expect(f.values).toMatchObject({
      profitCents: 200_000,
      cashFallCents: 2_000_000,
      gapCents: 2_200_000,
      weeks: 2,
    });
    expect(f.values.cashFallPct).toBeCloseTo(33.33, 1);
    expect(f.severity).toBe("high");
    expect(f.impact).toEqual({ cents: 2_200_000, basisWeeks: 2 });
    expect(f.causes).toEqual(["spent_ahead"]);
  });

  it("names what moved when customers pay later or suppliers are paid faster", () => {
    const snaps = weeks(4, (i) => ({
      cash: [6_000_000, 6_000_000, 5_000_000, 4_000_000][i]!,
      receivables: [0, 0, 100_000, 400_000][i]!,
      payables: [300_000, 300_000, 200_000, 100_000][i]!,
    }));
    expect(find(snaps, "working_capital")?.causes).toEqual([
      "customers_paying_later",
      "suppliers_paid_faster",
    ]);
  });

  it("is not raised when the business is losing money, when cash is rising, or the fall is small", () => {
    const losing = weeks(4, (i) => ({
      cash: [6_000_000, 6_000_000, 5_000_000, 4_000_000][i]!,
      profit: -50_000,
    }));
    expect(find(losing, "working_capital")).toBeUndefined();
    expect(
      find(cashes(4_000_000, 5_000_000, 5_500_000, 6_000_000), "working_capital"),
    ).toBeUndefined();
    expect(
      find(cashes(6_000_000, 6_000_000, 5_800_000, 5_500_000), "working_capital"),
    ).toBeUndefined(); // 8.3%
  });

  it("counts a fall of exactly 10% as material, and 25% as high severity", () => {
    const f = find(cashes(6_000_000, 6_000_000, 5_700_000, 5_400_000), "working_capital");
    expect(f?.severity).toBe("medium");
    expect(
      find(cashes(6_000_000, 6_000_000, 5_700_000, 4_500_000), "working_capital")?.severity,
    ).toBe("high");
  });

  it("needs three weeks, and says so", () => {
    expect(skipped(cashes(6_000_000, 3_000_000), "working_capital")).toEqual({
      id: "working_capital",
      needWeeks: 3,
      haveWeeks: 2,
    });
  });
});

describe("lost sales", () => {
  const lostPerWeek = (...lost: number[]) =>
    weeks(lost.length, (i) => ({ lostCustomers: lost[i]! }));

  it("is an opportunity, with an estimate and the weeks it rests on", () => {
    const f = find(lostPerWeek(100, 100, 100), "lost_sales")!;
    expect(f.kind).toBe("opportunity");
    expect(f.severity).toBe("low");
    expect(f.values.lost).toBe(300);
    expect(f.values.lostPct).toBeCloseTo((300 / 4800) * 100, 5);
    // 300 people at the average sale of $5.33.
    expect(f.impact).toEqual({ cents: 160_000, basisWeeks: 3 });
    expect(f.affects).toBe("lostCustomers");
  });

  it("is medium once the share is 8% or more", () => {
    expect(find(lostPerWeek(200, 200, 200), "lost_sales")?.severity).toBe("medium");
  });

  it("treats 3% of the people who came as the line", () => {
    expect(find(lostPerWeek(47, 47, 46), "lost_sales")).toBeDefined(); // 140 of 4640: 3.02%
    expect(find(lostPerWeek(47, 46, 46), "lost_sales")).toBeUndefined(); // 139: 2.99%
  });

  it("ignores a handful of people, and a small share", () => {
    expect(find(lostPerWeek(3, 3, 3), "lost_sales")).toBeUndefined();
    expect(find(lostPerWeek(30, 30, 30), "lost_sales")).toBeUndefined();
    // A big share of a tiny crowd is still a handful of people: 9 of 159 is 5.7%, but only 9.
    const tiny = (lost: number) =>
      weeks(3, () => ({ customers: 50, revenue: 20_000, lostCustomers: lost }));
    expect(find(tiny(3), "lost_sales")).toBeUndefined();
    expect(find(tiny(4), "lost_sales")).toBeDefined();
  });

  it("looks at only the last three weeks", () => {
    expect(find(lostPerWeek(500, 500, 500, 0, 0, 0), "lost_sales")).toBeUndefined();
  });

  it("names a likely cause when the team is at capacity or the waits are long", () => {
    const busy = weeks(3, () => ({ lostCustomers: 100, utilization: 1.1, waitMinutes: 7 }));
    expect(find(busy, "lost_sales")?.causes).toEqual(["at_capacity", "long_waits"]);
  });

  it("needs three weeks", () => {
    expect(skipped(lostPerWeek(100, 100), "lost_sales")).toEqual({
      id: "lost_sales",
      needWeeks: 3,
      haveWeeks: 2,
    });
  });
});

describe("confidence", () => {
  it("is low with few weeks, medium for a close call, and high only with a long history and a clear signal", () => {
    expect(confidenceFor(5, true).level).toBe("low");
    expect(confidenceFor(8, true).level).toBe("medium");
    expect(confidenceFor(12, false).level).toBe("medium");
    expect(confidenceFor(10, true).level).toBe("high");
  });

  it("gives its reasons in keys, always saying the baseline is the business's own history", () => {
    const keys = (w: number, s: boolean) => confidenceFor(w, s).reasons.map((r) => r.key);
    expect(keys(4, false)).toEqual(["few_weeks", "close_call", "own_history"]);
    expect(keys(12, true)).toEqual(["enough_weeks", "clear_signal", "own_history"]);
    expect(confidenceFor(4, false).reasons[0]?.values).toEqual({ weeks: 4 });
  });
});

describe("the report", () => {
  it("lists the most severe first, then the largest estimate", () => {
    const snaps = weeks(8, (i) => ({
      cash: 120_000,
      profit: -50_000,
      lostCustomers: i >= 5 ? 200 : 0,
    }));
    const ids = runHeuristics(snaps).findings.map((f) => f.id);
    expect(ids[0]).toBe("cash_runway"); // high
    expect(ids).toContain("lost_sales"); // medium, after it
    expect(ids.indexOf("cash_runway")).toBeLessThan(ids.indexOf("lost_sales"));
  });

  it("says which rules waited for more weeks, and which ran and found nothing", () => {
    const report = runHeuristics(weeks(3));
    expect(report.skipped.map((s) => s.id)).toEqual(["unprofitable_growth", "labor_efficiency"]);
    expect(report.checked).toEqual(["cash_runway", "working_capital", "lost_sales"]);
    for (const s of report.skipped) expect(s.needWeeks).toBe(MIN_WEEKS[s.id]);
  });

  it("with no weeks at all, runs only what needs none, and finds nothing", () => {
    const report = runHeuristics([]);
    expect(report.findings).toEqual([]);
    expect(report.skipped).toHaveLength(HEURISTIC_IDS.length);
  });

  it("every finding carries evidence, a basis for any estimate, and its confidence", () => {
    const snaps = then(
      [3, { revenue: 800_000, profit: 100_000 }],
      [4, { revenue: 1_100_000, profit: -20_000, cash: 90_000, lostCustomers: 150 }],
    );
    const { findings } = runHeuristics(snaps);
    expect(findings.length).toBeGreaterThanOrEqual(3);
    for (const f of findings) {
      expect(f.evidence.length, f.id).toBeGreaterThan(0);
      expect(f.actions.length, f.id).toBeGreaterThan(0);
      expect(f.related.length, f.id).toBeGreaterThan(0);
      expect(f.confidence.reasons.length, f.id).toBeGreaterThan(0);
      if (f.impact) expect(f.impact.basisWeeks, f.id).toBeGreaterThan(0);
    }
  });

  it("does not change what it is given", () => {
    const snaps = then(
      [3, { revenue: 800_000 }],
      [4, { revenue: 1_100_000, profit: -20_000, cash: 90_000 }],
    );
    const before = JSON.stringify(snaps);
    runHeuristics(snaps);
    expect(JSON.stringify(snaps)).toBe(before);
  });
});

describe("the keys the wording has to cover", () => {
  /** Situations that between them make every rule say everything it can say. */
  const situations: MetricSnapshot[][] = [
    then(
      [3, { revenue: 800_000, profit: 100_000, cogs: 250_000, labor: 200_000, marketing: 15_000 }],
      [
        3,
        {
          revenue: 1_000_000,
          profit: -60_000,
          cogs: 450_000,
          labor: 260_000,
          marketing: 40_000,
          oneOffExpense: 90_000,
        },
      ],
    ),
    then([3, { revenue: 800_000, labor: 200_000 }], [3, { revenue: 600_000, labor: 200_000 }]),
    then([3, { revenue: 800_000, labor: 200_000 }], [3, { revenue: 800_000, labor: 300_000 }]),
    weeks(3, (i) => ({ cash: 1_000_000 - 300_000 * i })),
    weeks(3, () => ({ profit: -100_000, cash: 500_000 })),
    weeks(3, () => ({ profit: -100_000, cash: -50_000 })),
    weeks(4, (i) => ({
      cash: [6_000_000, 6_000_000, 5_000_000, 4_000_000][i]!,
      receivables: [0, 0, 100_000, 400_000][i]!,
      payables: [300_000, 300_000, 200_000, 100_000][i]!,
    })),
    weeks(4, (i) => ({ cash: [6_000_000, 6_000_000, 5_000_000, 4_000_000][i]! })),
    weeks(3, () => ({ lostCustomers: 100, utilization: 1.1, waitMinutes: 7 })),
    weeks(2, () => ({ lostCustomers: 100 })),
  ];
  const emitted = situations.flatMap((s) => runHeuristics(s).findings);

  it("lists exactly what the rules emit: nothing they say is missing, nothing listed is never said", () => {
    for (const id of HEURISTIC_IDS) {
      const mine = emitted.filter((f) => f.id === id);
      const said = (pick: (f: (typeof mine)[number]) => string[]) => [
        ...new Set(mine.flatMap(pick)),
      ];
      const listed = FINDING_KEYS[id];
      expect(said((f) => f.evidence).sort(), `${id} evidence`).toEqual([...listed.evidence].sort());
      expect(said((f) => f.causes).sort(), `${id} causes`).toEqual([...listed.causes].sort());
      expect(said((f) => f.actions).sort(), `${id} actions`).toEqual([...listed.actions].sort());
    }
  });

  it("lists every reason confidence can give", () => {
    const said = new Set(emitted.flatMap((f) => f.confidence.reasons.map((r) => r.key)));
    expect([...said].sort()).toEqual([...CONFIDENCE_REASON_KEYS].sort());
  });
});
