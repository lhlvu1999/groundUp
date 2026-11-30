import { METRIC_UNITS } from "@groundup/engine";
import type { Completeness, MetricKey, MetricSnapshot } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import {
  CASH_CAP,
  DIMENSION_CAP,
  HEALTH_DIMENSIONS,
  HEALTH_REASON_KEYS,
  HEALTH_WEIGHTS,
  METRICS_VERSION,
  breakEvenCoverage,
  cashCoverWeeks,
  computeHealth,
  grossMargin,
  interpolate,
  laborShare,
  netMargin,
  statusForScore,
  weeklyFixedCost,
} from "./index";

const ALL_KEYS = Object.keys(METRIC_UNITS) as MetricKey[];

/** A healthy-looking week unless overridden. Money is in cents. */
function snap(over: Partial<Record<MetricKey, number>> = {}, periodId = "W01"): MetricSnapshot {
  const metrics: Partial<Record<MetricKey, number>> = {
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
  };
  return {
    businessId: "t",
    periodId,
    source: "simulation",
    sourceVersion: "test",
    currency: "USD",
    metrics,
    completeness: Object.fromEntries(
      ALL_KEYS.map((k) => [k, "provided" as Completeness]),
    ) as Record<MetricKey, Completeness>,
  };
}

const series = (n: number, over: Partial<Record<MetricKey, number>> = {}): MetricSnapshot[] =>
  Array.from({ length: n }, (_, i) => snap(over, `W${i + 1}`));

describe("metrics package", () => {
  it("exposes a semver version", () => {
    expect(METRICS_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe("derived metrics", () => {
  it("computes margins and labor share, or null with no revenue", () => {
    const s = [snap()];
    expect(grossMargin(s)).toBeCloseTo(550 / 800, 6);
    expect(netMargin(s)).toBeCloseTo(100 / 800, 6);
    expect(laborShare(s)).toBeCloseTo(200 / 800, 6);
    const none = [snap({ revenue: 0, grossProfit: 0, profit: 0 })];
    expect(grossMargin(none)).toBeNull();
    expect(netMargin(none)).toBeNull();
    expect(laborShare(none)).toBeNull();
  });

  it("measures how close sales are to break-even sales", () => {
    // Fixed: 200 + 120 + 50 + 15 = 385 a week. Gross profit 550. So coverage is 550 / 385.
    expect(breakEvenCoverage([snap()])).toBeCloseTo(550 / 385, 6);
    // Half the gross profit covers half the fixed costs.
    const half = snap({ revenue: 400_000, grossProfit: 192_500 });
    expect(breakEvenCoverage([half])).toBeCloseTo(0.5, 6);
    // Same thing as sales over break-even sales.
    const margin = 192_500 / 400_000;
    expect(breakEvenCoverage([half])).toBeCloseTo(400_000 / (385_000 / margin), 6);
  });

  it("looks at the last four weeks only, and says nothing without sales or costs", () => {
    const poor = snap({ revenue: 100_000, grossProfit: 50_000 });
    const good = snap({ revenue: 800_000, grossProfit: 550_000 });
    expect(breakEvenCoverage([poor, poor, poor, poor, good, good, good, good])).toBeCloseTo(
      550 / 385,
      6,
    );
    expect(breakEvenCoverage([])).toBeNull();
    expect(breakEvenCoverage([snap({ revenue: 0, grossProfit: 0 })])).toBeNull();
    expect(
      breakEvenCoverage([snap({ labor: 0, rent: 0, otherFixed: 0, marketing: 0 })]),
    ).toBeNull();
    // A loss on every sale cannot be below zero.
    expect(breakEvenCoverage([snap({ grossProfit: -5_000 })])).toBe(0);
  });

  it("measures cash cover in weeks of fixed costs", () => {
    const s = [snap({ cash: 3_850_000 })];
    expect(weeklyFixedCost(s)).toBe(385_000);
    expect(cashCoverWeeks(s)).toBeCloseTo(10, 6);
    expect(cashCoverWeeks([snap({ cash: -5000 })])).toBe(0);
    expect(cashCoverWeeks([])).toBe(0);
  });
});

describe("interpolate", () => {
  const pts = [
    [0, 0],
    [10, 100],
    [20, 100],
  ] as const;
  it("interpolates between points and clamps outside them", () => {
    expect(interpolate(5, pts)).toBe(50);
    expect(interpolate(15, pts)).toBe(100);
    expect(interpolate(-3, pts)).toBe(0);
    expect(interpolate(99, pts)).toBe(100);
  });
});

describe("statusForScore", () => {
  it("uses the bands from the product spec", () => {
    expect(statusForScore(100)).toBe("strong");
    expect(statusForScore(80)).toBe("strong");
    expect(statusForScore(79)).toBe("good");
    expect(statusForScore(60)).toBe("good");
    expect(statusForScore(59)).toBe("attention");
    expect(statusForScore(40)).toBe("attention");
    expect(statusForScore(39)).toBe("risk");
    expect(statusForScore(0)).toBe("risk");
  });
});

describe("computeHealth: data sufficiency", () => {
  it("reports nothing, not zeros, when there is no data", () => {
    const h = computeHealth([]);
    expect(h.overall.score).toBeNull();
    expect(h.overall.status).toBeNull();
    expect(h.overall.coverage).toEqual({ used: 0, total: 5 });
    for (const id of HEALTH_DIMENSIONS) {
      expect(h.dimensions[id].score).toBeNull();
      expect(h.dimensions[id].reason).toBeNull();
    }
  });

  it("scores what it can after one week, and leaves out sales and people", () => {
    const h = computeHealth(series(1));
    expect(h.dimensions.sales.score).toBeNull();
    expect(h.dimensions.people.score).toBeNull();
    expect(h.dimensions.cash.score).not.toBeNull();
    expect(h.dimensions.profitability.score).not.toBeNull();
    expect(h.dimensions.operations.score).not.toBeNull();
    expect(h.overall.coverage).toEqual({ used: 3, total: 5 });
    expect(h.provisional).toBe(true);
  });

  it("scores all five dimensions once there is enough history, and stops being provisional", () => {
    const h = computeHealth(series(4));
    expect(h.overall.coverage.used).toBe(5);
    expect(h.provisional).toBe(false);
  });

  it("does not modify its input", () => {
    const input = series(5);
    const before = JSON.stringify(input);
    computeHealth(input);
    expect(JSON.stringify(input)).toBe(before);
  });
});

describe("computeHealth: dimensions", () => {
  it("rates a steady, profitable, well-funded shop as healthy overall", () => {
    const h = computeHealth(series(6));
    expect(h.overall.score).toBeGreaterThanOrEqual(80);
    expect(h.overall.status).toBe("strong");
    expect(h.dimensions.sales.reason?.key).toBe("sales.steady");
    expect(h.dimensions.profitability.reason?.key).toBe("profitability.profitable");
    expect(h.dimensions.cash.reason?.key).toBe("cash.comfortable");
  });

  it("scores sales on growth: rising beats flat beats falling", () => {
    const grow = (rate: number) =>
      Array.from({ length: 6 }, (_, i) =>
        snap(
          { revenue: 800_000 * Math.pow(rate, i), customers: 1500 * Math.pow(rate, i) },
          `W${i + 1}`,
        ),
      );
    const up = computeHealth(grow(1.1)).dimensions.sales;
    const flat = computeHealth(grow(1)).dimensions.sales;
    const down = computeHealth(grow(0.9)).dimensions.sales;
    expect(up.score as number).toBeGreaterThan(flat.score as number);
    expect(flat.score as number).toBeGreaterThan(down.score as number);
    expect(up.reason?.key).toBe("sales.growing");
    expect(down.reason?.key).toBe("sales.slipping");
  });

  it("scores profitability on net margin and calls a loss a loss", () => {
    const profit = (p: number) => computeHealth(series(4, { profit: p })).dimensions.profitability;
    expect(profit(200_000).score as number).toBeGreaterThan(profit(50_000).score as number);
    expect(profit(50_000).score as number).toBeGreaterThan(profit(-100_000).score as number);
    expect(profit(-100_000).reason?.key).toBe("profitability.losing");
    expect(profit(50_000).reason?.key).toBe("profitability.thin");
  });

  it("treats having no revenue as the worst margin, not as missing data", () => {
    const h = computeHealth(
      series(2, { revenue: 0, grossProfit: 0, profit: -300_000, customers: 0 }),
    );
    expect(h.dimensions.profitability.score).not.toBeNull();
    expect(h.dimensions.profitability.status).toBe("risk");
  });

  it("scores cash on weeks of fixed costs covered", () => {
    const cash = (c: number) => computeHealth(series(4, { cash: c })).dimensions.cash;
    expect(cash(5_000_000).score as number).toBeGreaterThanOrEqual(80);
    expect(cash(1_000_000).score as number).toBeLessThan(60);
    expect(cash(100_000).reason?.key).toBe("cash.critical");
    expect(cash(-100_000).score).toBe(0);
    expect(cash(100_000).reason?.values.coverWeeks).toBeCloseTo(100_000 / 385_000, 5);
  });

  it("marks cash lower when it is falling while the business loses money", () => {
    const falling = Array.from({ length: 4 }, (_, i) =>
      snap({ cash: 2_000_000 - i * 200_000, profit: -150_000 }, `W${i + 1}`),
    );
    const steady = Array.from({ length: 4 }, (_, i) =>
      snap({ cash: 2_000_000 - 3 * 200_000, profit: -150_000 }, `W${i + 1}`),
    );
    expect(computeHealth(falling).dimensions.cash.score as number).toBeLessThan(
      computeHealth(steady).dimensions.cash.score as number,
    );
  });

  it("scores operations down for long waits and lost customers", () => {
    const ops = (over: Partial<Record<MetricKey, number>>) =>
      computeHealth(series(3, over)).dimensions.operations;
    expect(ops({}).reason?.key).toBe("operations.smooth");
    expect(ops({ waitMinutes: 12, lostCustomers: 400, utilization: 1.3 }).status).toBe("risk");
    expect(ops({ waitMinutes: 12, lostCustomers: 400, utilization: 1.3 }).reason?.key).toBe(
      "operations.overloaded",
    );
    expect(ops({ waitMinutes: 3, utilization: 0.9 }).score as number).toBeGreaterThan(
      ops({ waitMinutes: 9 }).score as number,
    );
  });

  it("scores people on labor share and load, and waits for history", () => {
    const people = (over: Partial<Record<MetricKey, number>>) =>
      computeHealth(series(4, over)).dimensions.people;
    expect(people({}).reason?.key).toBe("people.efficient");
    expect(people({ labor: 600_000 }).reason?.key).toBe("people.heavy");
    expect(people({ labor: 600_000 }).score as number).toBeLessThan(people({}).score as number);
    expect(computeHealth(series(3)).dimensions.people.score).toBeNull();
  });

  it("detects trends from the change over two periods", () => {
    const improving = Array.from({ length: 6 }, (_, i) =>
      snap({ cash: 800_000 + i * 700_000 }, `W${i + 1}`),
    );
    const worsening = Array.from({ length: 6 }, (_, i) =>
      snap({ cash: 4_500_000 - i * 700_000 }, `W${i + 1}`),
    );
    expect(computeHealth(improving).dimensions.cash.trend).toBe("improving");
    expect(computeHealth(worsening).dimensions.cash.trend).toBe("worsening");
    expect(computeHealth(series(6)).dimensions.cash.trend).toBe("steady");
    expect(computeHealth(series(3)).dimensions.cash.trend).toBeNull();
  });
});

describe("computeHealth: overall score", () => {
  it("is a weighted average that leaves out unscored dimensions", () => {
    const h = computeHealth(series(2));
    const used = HEALTH_DIMENSIONS.filter((id) => h.dimensions[id].score !== null);
    const weight = used.reduce((acc, id) => acc + HEALTH_WEIGHTS[id], 0);
    const expected =
      used.reduce((acc, id) => acc + (h.dimensions[id].score as number) * HEALTH_WEIGHTS[id], 0) /
      weight;
    expect(Math.abs((h.overall.score as number) - expected)).toBeLessThan(1);
  });

  it("weights add up to one", () => {
    expect(Object.values(HEALTH_WEIGHTS).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });

  it("caps the overall score when cash is critical, however good everything else is", () => {
    const h = computeHealth(series(6, { cash: 50_000 }));
    expect(h.dimensions.cash.score as number).toBeLessThan(CASH_CAP.below);
    expect(h.overall.score as number).toBeLessThanOrEqual(CASH_CAP.cap);
    expect(h.overall.cappedBy).toBe("cash");
  });

  it("caps the overall score when any other dimension is at risk", () => {
    // Everything else is excellent, so without the cap the weighted score would be about 75.
    const h = computeHealth(
      series(6, {
        profit: 250_000,
        grossProfit: 600_000,
        labor: 120_000,
        waitMinutes: 14,
        lostCustomers: 500,
        utilization: 1.4,
      }),
    );
    expect(h.dimensions.operations.score as number).toBeLessThan(DIMENSION_CAP.below);
    expect(h.overall.score as number).toBeLessThanOrEqual(DIMENSION_CAP.cap);
    expect(h.overall.cappedBy).toBe("dimension");
  });

  it("does not cap a healthy business", () => {
    expect(computeHealth(series(6)).overall.cappedBy).toBeNull();
  });

  it("stays within 0..100 and is deterministic, over awkward inputs", () => {
    const awkward = [
      series(5, {
        cash: -9_000_000,
        profit: -9_000_000,
        revenue: 1,
        waitMinutes: 99,
        utilization: 9.99,
      }),
      series(5, {
        cash: 999_999_999,
        profit: 999_999_999,
        revenue: 1_000_000,
        labor: 0,
        rent: 0,
        otherFixed: 0,
        marketing: 0,
      }),
      series(5, { revenue: 0, customers: 0, grossProfit: 0 }),
    ];
    for (const input of awkward) {
      const a = computeHealth(input);
      expect(JSON.stringify(computeHealth(input))).toBe(JSON.stringify(a));
      for (const id of HEALTH_DIMENSIONS) {
        const score = a.dimensions[id].score;
        if (score !== null) {
          expect(score).toBeGreaterThanOrEqual(0);
          expect(score).toBeLessThanOrEqual(100);
        }
      }
      if (a.overall.score !== null) {
        expect(a.overall.score).toBeGreaterThanOrEqual(0);
        expect(a.overall.score).toBeLessThanOrEqual(100);
      }
    }
  });

  it("only ever emits reason keys it has declared, with finite values", () => {
    const inputs = [
      series(1),
      series(2),
      series(4),
      series(6, { cash: 10_000 }),
      series(6, { profit: -400_000 }),
    ];
    for (const input of inputs) {
      const h = computeHealth(input);
      for (const id of HEALTH_DIMENSIONS) {
        const reason = h.dimensions[id].reason;
        if (!reason) continue;
        expect(HEALTH_REASON_KEYS).toContain(reason.key);
        for (const value of Object.values(reason.values)) expect(Number.isFinite(value)).toBe(true);
      }
    }
  });
});
