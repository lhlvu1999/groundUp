import { METRIC_UNITS } from "@groundup/engine";
import type { Completeness, MetricKey, MetricSnapshot } from "@groundup/engine";
import {
  CONFIDENCE_REASON_KEYS,
  FINDING_KEYS,
  HEURISTIC_IDS,
  runHeuristics,
} from "@groundup/metrics";
import { describe, expect, it } from "vitest";
import { coffeeProfile, onlineStoreProfile } from "./business";
import {
  MAX_SHOWN_RATIO,
  changeText,
  findingView,
  formatFindingValue,
  formatTrendValue,
  insightsFor,
  insightsViewedData,
  skippedText,
  topChanges,
  trendSummary,
  trends,
} from "./insights";
import { createRun, deriveView, finishWeek } from "./game";
import { foreignWord } from "../testers/words";

const KEYS = Object.keys(METRIC_UNITS) as MetricKey[];
type Over = Partial<Record<MetricKey, number>>;

function snap(over: Over = {}, i = 0): MetricSnapshot {
  return {
    businessId: "t",
    periodId: `W${i + 1}`,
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
    completeness: Object.fromEntries(KEYS.map((k) => [k, "provided" as Completeness])) as Record<
      MetricKey,
      Completeness
    >,
  };
}
const weeks = (n: number, over: (i: number) => Over = () => ({})) =>
  Array.from({ length: n }, (_, i) => snap(over(i), i));

describe("the six trends", () => {
  it("give one point per week played, with the week numbers from 1", () => {
    const list = trends(
      weeks(6, (i) => ({ revenue: 100_000 * (i + 1) })),
      coffeeProfile,
    );
    expect(list.map((t) => t.id)).toEqual([
      "revenue",
      "profit",
      "cash",
      "customers",
      "labor",
      "margin",
    ]);
    const revenue = list.find((t) => t.id === "revenue")!;
    expect(revenue.points).toEqual(
      [1, 2, 3, 4, 5, 6].map((w) => ({ week: w, value: 100_000 * w })),
    );
    for (const t of list.filter((t) => t.id !== "margin")) expect(t.points, t.id).toHaveLength(6);
  });

  it("name the figure in each business's own word", () => {
    const title = (p: typeof coffeeProfile) =>
      trends(weeks(2), p).find((t) => t.id === "customers")!.title;
    expect(title(coffeeProfile)).toBe("Customers");
    expect(title(onlineStoreProfile)).toBe("Orders");
  });

  it("start the margin at week 4, over four whole weeks, so a launch week does not dwarf it", () => {
    const list = trends(
      weeks(6, (i) => ({ revenue: 1_000_000, profit: i < 3 ? -900_000 : 100_000 })),
      coffeeProfile,
    );
    const margin = list.find((t) => t.id === "margin")!;
    expect(margin.points.map((p) => p.week)).toEqual([4, 5, 6]);
    // Week 4 covers weeks 1 to 4: three bad weeks and a good one.
    expect(margin.points[0]!.value).toBeCloseTo((-2_700_000 + 100_000) / 4_000_000, 10);
    expect(margin.points[2]!.value).toBeCloseTo((-900_000 * 1 + 300_000) / 4_000_000, 10);
    expect(margin.waiting).toBeTruthy();
    expect(trends(weeks(3), coffeeProfile).find((t) => t.id === "margin")!.points).toEqual([]);
  });

  it("leave a business with no weeks with nothing to draw", () => {
    for (const t of trends([], coffeeProfile)) expect(t.points).toEqual([]);
  });
});

describe("what a chart says in words", () => {
  const trend = (values: number[], unit: "money" | "count" | "percent" = "money") => ({
    id: "revenue" as const,
    title: "Revenue",
    unit,
    per: "per week",
    points: values.map((value, i) => ({ week: i + 1, value })),
  });

  it("says where it started and ended, and its highest and lowest", () => {
    expect(trendSummary(trend([100_000, 300_000, 200_000, 250_000]))).toBe(
      "Revenue rose from $1,000 to $2,500 between week 1 and week 4. Highest: $3,000 in week 2. Lowest: $1,000 in week 1.",
    );
    expect(trendSummary(trend([300_000, 100_000]))).toContain("fell from $3,000 to $1,000");
  });

  it("says when it stayed the same, for one week, and for none", () => {
    expect(trendSummary(trend([5_000, 5_000, 5_000]))).toBe(
      "Revenue stayed at $50 between week 1 and week 3.",
    );
    expect(trendSummary(trend([5_000]))).toBe("Revenue in week 1: $50.");
    expect(trendSummary(trend([]))).toBe("Revenue: no figures yet.");
  });

  it("keeps a minus sign with its number when a sentence wraps", () => {
    const text = trendSummary(trend([-300_000, -100_000]));
    expect(text).toContain("−⁠$3,000");
    expect(text.replace(/⁠/g, "")).toContain("rose from −$3,000 to −$1,000");
  });

  it("formats money, counts and shares the way the rest of the app does", () => {
    expect(formatTrendValue("money", 123_456)).toBe("$1,235");
    expect(formatTrendValue("money", 2_500_000, true)).toBe("$25k");
    expect(formatTrendValue("count", 1234.4)).toBe("1,234");
    expect(formatTrendValue("percent", -0.104)).toBe("−10%");
  });
});

describe("what changed last week", () => {
  const two = (a: Over, b: Over) => [snap(a, 0), snap(b, 1)];

  it("needs two weeks", () => {
    expect(topChanges([])).toEqual([]);
    expect(topChanges([snap()])).toEqual([]);
  });

  it("lists the biggest moves first, relative to where they started, at most three", () => {
    const changes = topChanges(
      two(
        { revenue: 1_000_000, profit: 100_000, cash: 5_000_000, customers: 1000 },
        { revenue: 1_500_000, profit: 400_000, cash: 5_200_000, customers: 1100 },
      ),
    );
    expect(changes.map((c) => c.id)).toEqual(["profit", "revenue", "customers"]);
    expect(changes[0]).toMatchObject({ id: "profit", direction: "up", unit: "money" });
    expect(changes[0]!.ratio).toBeCloseTo(3, 10);
    expect(
      topChanges(
        two({ revenue: 1_000_000, profit: 100_000 }, { revenue: 1_500_000, profit: 400_000 }),
        1,
      ),
    ).toHaveLength(1);
  });

  it("leaves out what barely moved, in relative and in absolute terms", () => {
    const quiet = two(
      { revenue: 1_000_000, cash: 5_000_000, customers: 1000 },
      { revenue: 1_030_000, cash: 5_100_000, customers: 1004 },
    );
    expect(topChanges(quiet)).toEqual([]);
    // A big relative move of almost nothing is not worth a line either: $20, then $40.
    expect(topChanges(two({ profit: 2_000 }, { profit: 4_000 }))).toEqual([]);
    expect(topChanges(two({ customers: 20 }, { customers: 26 }))).toEqual([]);
  });

  it("says a swing across zero as a swing, with no percentage", () => {
    const [change] = topChanges(two({ profit: 1_500 + 4_000 }, { profit: -30_100 }));
    expect(change).toMatchObject({ id: "profit", direction: "down", ratio: null });
    expect(changeText(change!, coffeeProfile)).toBe("Profit: $55, then −⁠$301");
  });

  it("leaves the percentage out when a figure crosses zero, however small the swing", () => {
    const [change] = topChanges(two({ profit: 20_000 }, { profit: -10_000 }));
    expect(change).toMatchObject({ id: "profit", direction: "down", ratio: null });
    expect(changeText(change!, coffeeProfile)).toBe("Profit: $200, then −\u2060$100");
  });

  it("leaves the percentage out past a swing of 500%, and keeps it at exactly 500%", () => {
    expect(MAX_SHOWN_RATIO).toBe(5);
    expect(topChanges(two({ revenue: 100_000 }, { revenue: 700_000 }))[0]!.ratio).toBeNull();
    expect(topChanges(two({ revenue: 100_000 }, { revenue: 600_000 }))[0]!.ratio).toBeCloseTo(
      5,
      10,
    );
  });

  it("writes a line with the words of the business and a signed size", () => {
    const [c] = topChanges(two({ customers: 1000 }, { customers: 800 }));
    expect(changeText(c!, coffeeProfile)).toBe("Customers: 1,000, then 800 (down 20%)");
    expect(changeText(c!, onlineStoreProfile)).toBe("Orders: 1,000, then 800 (down 20%)");
  });
});

describe("numbers in finding wording", () => {
  it("are money, whole percents, weeks to one decimal when small, or whole numbers, by their name", () => {
    expect(formatFindingValue("profitDropCents", 120_000)).toBe("$1,200");
    expect(formatFindingValue("profitNowCents", -30_000)).toBe("−$300");
    expect(formatFindingValue("revenueGrowthPct", 25.4)).toBe("25");
    expect(formatFindingValue("cashFallPct", 33.5)).toBe("34");
    expect(formatFindingValue("coverWeeks", 1.84)).toBe("1.8");
    expect(formatFindingValue("runwayWeeks", 12.6)).toBe("13");
    expect(formatFindingValue("lost", 299.6)).toBe("300");
    expect(formatFindingValue("coverLimit", 8)).toBe("8");
  });
});

/** Situations that make every rule say everything it can, as in the findings' own tests. */
const situations: MetricSnapshot[][] = [
  [
    ...weeks(3, () => ({
      revenue: 800_000,
      profit: 100_000,
      cogs: 250_000,
      labor: 200_000,
      marketing: 15_000,
    })),
    ...weeks(3, () => ({
      revenue: 1_000_000,
      profit: -60_000,
      cogs: 450_000,
      labor: 260_000,
      marketing: 40_000,
      oneOffExpense: 90_000,
    })),
  ],
  [
    ...weeks(3, () => ({ revenue: 800_000, labor: 200_000 })),
    ...weeks(3, () => ({ revenue: 600_000, labor: 200_000 })),
  ],
  [
    ...weeks(3, () => ({ revenue: 800_000, labor: 200_000 })),
    ...weeks(3, () => ({ revenue: 800_000, labor: 300_000 })),
  ],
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
const findings = situations.flatMap((s) => runHeuristics(s).findings);

describe.each([
  ["the coffee shop", coffeeProfile, "coffee_shop"],
  ["the online store", onlineStoreProfile, "online_store"],
] as const)("findings in the words of %s", (_name, profile, business) => {
  const views = findings.map((f) => findingView(f, profile));
  const text = (v: (typeof views)[number]) =>
    [
      v.title,
      v.explanation,
      ...v.evidence,
      ...v.causes,
      ...v.actions,
      v.impact ?? "",
      v.confidence.label,
      ...v.confidence.reasons,
    ].join("\n");

  it("has wording for every key every rule can emit, and every check name", () => {
    for (const id of HEURISTIC_IDS) {
      const f = FINDING_KEYS[id];
      const keys = [
        `finding.${id}.title`,
        `finding.${id}.explanation`,
        `finding.${id}.check`,
        ...f.evidence.map((k) => `finding.${id}.evidence.${k}`),
        ...f.causes.map((k) => `finding.${id}.cause.${k}`),
        ...f.actions.map((k) => `finding.${id}.action.${k}`),
      ];
      for (const key of keys) expect(profile.t(key), key).not.toBe(key);
    }
    for (const k of CONFIDENCE_REASON_KEYS)
      expect(profile.t(`finding.confidence.${k}`), k).not.toBe(`finding.confidence.${k}`);
    for (const level of ["low", "medium", "high"])
      expect(profile.t(`finding.confidence.level.${level}`)).not.toContain("finding.");
  });

  it("fills every placeholder: no braces and no raw key reach the screen", () => {
    expect(views.length).toBeGreaterThan(6);
    for (const v of views) expect(text(v), v.id).not.toMatch(/\{\w+\}|finding\./);
  });

  it("never uses a word from the other business", () => {
    for (const v of views) expect(foreignWord(business, text(v)), v.id).toBeNull();
    expect(
      foreignWord(
        business,
        profile.t("finding.skipped", { name: "x", needWeeks: "4", haveWeeks: "2" }),
      ),
    ).toBeNull();
    for (const id of HEURISTIC_IDS)
      expect(foreignWord(business, profile.t(`finding.${id}.check`)), id).toBeNull();
  });

  it("gives an estimate only with its basis in weeks, and says so when no cause stands out", () => {
    for (const v of views) {
      if (v.impact) expect(v.impact).toMatch(/\d+ weeks?/);
      expect(v.causes.length).toBeGreaterThan(0);
    }
    const runway = views.find((v) => v.id === "cash_runway")!;
    expect(runway.impact).toBeNull();
    expect(runway.causes).toEqual([profile.t("finding.no_causes")]);
  });
});

describe("the words of a finding differ by business where the business differs", () => {
  const lost = findings.find((f) => f.id === "lost_sales")!;
  const spent = findings.find(
    (f) => f.id === "working_capital" && f.causes.includes("spent_ahead"),
  )!;

  it("says customers in a shop and orders in a store", () => {
    expect(findingView(lost, coffeeProfile).title).toBe(
      "Customers are leaving without being served",
    );
    expect(findingView(lost, onlineStoreProfile).title).toBe("Orders are being lost");
  });

  it("says the money that left was stock in a store", () => {
    expect(findingView(spent, onlineStoreProfile).causes.join(" ")).toMatch(/stock/);
    expect(findingView(spent, coffeeProfile).causes.join(" ")).not.toMatch(/stock/);
  });

  it("puts the estimate and the numbers it rests on into the sentence", () => {
    const view = findingView(lost, coffeeProfile);
    expect(view.impact).toBe(
      "At the average sale of $5, that is about $1,600 of sales in 3 weeks.",
    );
    expect(view.explanation).toContain("about 300 customers, 6% of everyone who came");
  });
});

describe("the whole screen for a real run", () => {
  const start = (businessType: "coffee_shop" | "online_store") => {
    const run = createRun({
      initial: {
        businessName: "T",
        businessType,
        startDate: "2026-01-05",
        locationId: businessType === "coffee_shop" ? "downtown" : "website",
        startingCash: businessType === "coffee_shop" ? 2_500_000 : 650_000,
      },
      seed: "ins-a",
    });
    return run;
  };
  const play = (n: number, business: "coffee_shop" | "online_store") => {
    let run = start(business);
    for (let i = 0; i < n; i++) run = finishWeek(run);
    return deriveView(run);
  };

  it("has nothing but empty trends before the first week", () => {
    const insights = insightsFor(deriveView(start("coffee_shop")));
    expect(insights).toMatchObject({ weeks: 0, changes: [], risks: [], opportunities: [] });
    expect(insights.clear).toEqual([]);
    expect(insights.waiting).toHaveLength(HEURISTIC_IDS.length);
  });

  it("says what is waiting for more weeks in plain words, and what ran and found nothing", () => {
    const insights = insightsFor(play(3, "coffee_shop"));
    expect(insights.waiting).toEqual([
      "Sales growth against profit needs 4 weeks of figures. There are 3 so far.",
      "Team cost against sales needs 6 weeks of figures. There are 3 so far.",
    ]);
    // Three rules could run: each either found something or is listed as having found nothing.
    expect(insights.clear.length + insights.risks.length + insights.opportunities.length).toBe(3);
  });

  it("splits what was found into risks and opportunities, each seen once", () => {
    const insights = insightsFor(play(9, "coffee_shop"));
    expect(insights.risks.every((f) => f.kind === "risk")).toBe(true);
    expect(insights.opportunities.every((f) => f.kind === "opportunity")).toBe(true);
    const ids = [...insights.risks, ...insights.opportunities].map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(insights.trends[0]!.points).toHaveLength(9);
  });

  it("does not change the run", () => {
    const run = start("online_store");
    const before = JSON.stringify(run);
    insightsFor(deriveView(run));
    expect(JSON.stringify(run)).toBe(before);
  });

  it("skippedText names the check by the business's word for it", () => {
    const text = skippedText({ id: "lost_sales", needWeeks: 3, haveWeeks: 1 }, onlineStoreProfile);
    expect(text).toBe("Orders lost needs 3 weeks of figures. There are 1 so far.");
  });
});

describe("the growth finding is among the findings the wording is tested against", () => {
  it("is emitted by the situations above, with the cause words a business can use", () => {
    const growth = findings.find((f) => f.id === "unprofitable_growth");
    expect(growth).toBeDefined();
    expect(growth!.causes).toEqual(["materials_faster", "team_cost_up", "marketing_up"]);
  });
});

describe("what is logged when Insights is opened", () => {
  const run = (cash: number, weeks: number, seed = "ins-a") => {
    let r = createRun({
      initial: {
        businessName: "T",
        businessType: "coffee_shop",
        locationId: "downtown",
        startingCash: cash,
        startDate: "2026-01-05",
      },
      seed,
    });
    for (let i = 0; i < weeks; i++) r = finishWeek(r);
    return deriveView(r);
  };

  it("is the week count and the ids and priorities of the findings on the page, nothing else", () => {
    const view = run(2_500_000, 5);
    const data = insightsViewedData(insightsFor(view));
    expect(data.weeks).toBe(5);
    expect(data.findings).toContainEqual({ id: "cash_runway", severity: "high" });
    for (const f of data.findings) expect(Object.keys(f).sort()).toEqual(["id", "severity"]);
    // No wording: a person's words never reach the log, and the log stays small.
    expect(JSON.stringify(data)).not.toMatch(/could run short|Priority|\$/);
  });

  it("includes an opportunity, after the risks, with its priority", () => {
    const view = run(5_000_000, 12, "a"); // plenty of cash, and customers being turned away
    const insights = insightsFor(view);
    expect(insights.opportunities.length).toBeGreaterThan(0);
    const data = insightsViewedData(insights);
    expect(data.findings.map((f) => f.id)).toContain("lost_sales");
    const lost = data.findings.find((f) => f.id === "lost_sales");
    expect(lost?.severity).toBe(insights.opportunities[0]?.severity);
    expect(data.findings.at(-1)?.id).toBe("lost_sales");
  });

  it("puts the risks first and the opportunities after, as the page does", () => {
    let r = createRun({
      initial: {
        businessName: "T",
        businessType: "online_store",
        locationId: "website",
        startingCash: 1_000_000,
        startDate: "2026-01-05",
      },
      seed: "a",
    });
    for (let i = 0; i < 12; i++) r = finishWeek(r);
    const ids = insightsViewedData(insightsFor(deriveView(r))).findings.map((f) => f.id);
    expect(ids).toContain("cash_runway");
    expect(ids).toContain("lost_sales");
    expect(ids.indexOf("cash_runway")).toBeLessThan(ids.indexOf("lost_sales"));
  });

  it("lists risks before opportunities, as the page does, and is empty when nothing is shown", () => {
    expect(insightsViewedData(insightsFor(run(5_000_000, 3))).findings).toEqual([]);
    expect(insightsViewedData(insightsFor(run(5_000_000, 0)))).toEqual({ weeks: 0, findings: [] });
  });

  it("stays under the 500 characters the server accepts, even with every finding showing", () => {
    const widest = {
      weeks: 12,
      findings: HEURISTIC_IDS.map((id) => ({ id, severity: "medium" })),
    };
    expect(JSON.stringify(widest).length).toBeLessThan(500);
    expect(JSON.stringify(widest).length).toBeLessThan(350); // room to grow by a rule or two
  });
});
