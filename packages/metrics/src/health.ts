import type { MetricSnapshot } from "@groundup/engine";
import {
  average,
  cashCoverWeeks,
  grossMargin,
  laborShare,
  metric,
  netMargin,
  sum,
} from "./derived";

/**
 * Business Health (PRODUCT_SPEC.md §8.2).
 *
 * A pure function of Metric Store snapshots: five dimensions scored 0-100 from a few
 * defined metrics, rolled into one overall score. Every score carries the inputs and a
 * reason key, so it can always be explained, and a dimension without enough data is
 * reported as `null`, never guessed.
 *
 * The thresholds are design targets, tuned by judgement and the balance harness, not
 * facts about the world. They live in this file, together, on purpose.
 */

export type HealthDimensionId = "sales" | "profitability" | "cash" | "operations" | "people";

export const HEALTH_DIMENSIONS: readonly HealthDimensionId[] = [
  "sales",
  "profitability",
  "cash",
  "operations",
  "people",
];

export type HealthStatus = "strong" | "good" | "attention" | "risk";
export type HealthTrend = "improving" | "steady" | "worsening";

/** Starting weights (PRODUCT_SPEC.md §8.2). Cash weighs most: cash is what ends a business. */
export const HEALTH_WEIGHTS: Record<HealthDimensionId, number> = {
  cash: 0.3,
  profitability: 0.25,
  sales: 0.2,
  operations: 0.15,
  people: 0.1,
};

/** Overall score caps: a business can be sales-strong and still be one payroll from failing. */
export const CASH_CAP = { below: 25, cap: 49 } as const;
export const DIMENSION_CAP = { below: 40, cap: 69 } as const;

/** Periods needed before scores stop being "early days". */
export const SETTLED_AFTER_PERIODS = 4;

/** A trend needs a score change of at least this many points to count. */
export const TREND_THRESHOLD = 5;

export interface HealthReason {
  /** Template key; the wording lives in content strings (`health.<dimension>.<key>`). */
  key: string;
  values: Record<string, number>;
}

export interface DimensionHealth {
  id: HealthDimensionId;
  /** 0-100, or null when there is not enough data. */
  score: number | null;
  status: HealthStatus | null;
  trend: HealthTrend | null;
  reason: HealthReason | null;
}

export interface HealthReport {
  periods: number;
  /** True for the first weeks of a business, when scores are still settling. */
  provisional: boolean;
  overall: {
    score: number | null;
    status: HealthStatus | null;
    /** Which rule capped the score, if any. */
    cappedBy: "cash" | "dimension" | null;
    /** How many of the five dimensions had enough data to be scored. */
    coverage: { used: number; total: number };
  };
  dimensions: Record<HealthDimensionId, DimensionHealth>;
}

/** Every reason key the scoring can emit, so content can be checked for missing wording. */
export const HEALTH_REASON_KEYS: readonly string[] = [
  "sales.growing",
  "sales.steady",
  "sales.slipping",
  "profitability.profitable",
  "profitability.thin",
  "profitability.losing",
  "cash.comfortable",
  "cash.adequate",
  "cash.tight",
  "cash.critical",
  "operations.smooth",
  "operations.busy",
  "operations.strained",
  "operations.overloaded",
  "people.efficient",
  "people.fair",
  "people.heavy",
];

export function statusForScore(score: number): HealthStatus {
  if (score >= 80) return "strong";
  if (score >= 60) return "good";
  if (score >= 40) return "attention";
  return "risk";
}

const clamp = (x: number, lo = 0, hi = 100): number => Math.min(hi, Math.max(lo, x));

/** Piecewise-linear lookup. `points` must be sorted by x; values outside are clamped. */
export function interpolate(x: number, points: readonly (readonly [number, number])[]): number {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return 0;
  if (x <= first[0]) return first[1];
  if (x >= last[0]) return last[1];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (a && b && x <= b[0]) {
      const t = (x - a[0]) / (b[0] - a[0]);
      return a[1] + t * (b[1] - a[1]);
    }
  }
  return last[1];
}

type Scored = { score: number; reason: HealthReason };

// ─── Dimensions ────────────────────────────────────────────────────────────

function scoreSales(snaps: readonly MetricSnapshot[]): Scored | null {
  const n = snaps.length;
  if (n < 2) return null;
  const w = Math.min(3, Math.floor(n / 2));
  const last = snaps.slice(-w);
  const prev = snaps.slice(-2 * w, -w);
  const growth = (key: "revenue" | "customers"): number => {
    const now = sum(last, key);
    const before = sum(prev, key);
    if (before > 0) return now / before - 1;
    return now > 0 ? 1 : 0;
  };
  const g = (growth("revenue") + growth("customers")) / 2;
  // Flat sales is "Good", not "Needs attention": a steady business is healthy.
  const score = clamp(65 + 120 * g);
  const key = g >= 0.05 ? "growing" : g <= -0.05 ? "slipping" : "steady";
  return { score, reason: { key: `sales.${key}`, values: { growthPct: g * 100 } } };
}

function scoreProfitability(snaps: readonly MetricSnapshot[]): Scored | null {
  if (snaps.length === 0) return null;
  const window = snaps.slice(-4);
  const net = netMargin(window);
  const gross = grossMargin(window);
  // No revenue at all is the worst case for margin, not a missing value.
  const netScore = interpolate(net ?? -0.5, [
    [-0.5, 0],
    [-0.2, 15],
    [0, 40],
    [0.1, 70],
    [0.2, 90],
    [0.3, 100],
  ]);
  const grossScore = interpolate(gross ?? 0.3, [
    [0.3, 0],
    [0.5, 50],
    [0.7, 100],
  ]);
  const score = 0.7 * netScore + 0.3 * grossScore;
  const key = (net ?? -1) >= 0.1 ? "profitable" : (net ?? -1) >= 0 ? "thin" : "losing";
  return {
    score,
    reason: {
      key: `profitability.${key}`,
      values: { netMarginPct: (net ?? 0) * 100, grossMarginPct: (gross ?? 0) * 100 },
    },
  };
}

function scoreCash(snaps: readonly MetricSnapshot[]): Scored | null {
  if (snaps.length === 0) return null;
  const window = snaps.slice(-4);
  const cover = cashCoverWeeks(window);
  let score = interpolate(cover, [
    [0, 0],
    [2, 20],
    [4, 40],
    [8, 65],
    [12, 80],
    [26, 100],
  ]);
  // Losing money while cash falls is worse than the balance alone suggests.
  if (snaps.length >= 3) {
    const lastThree = snaps.slice(-3);
    const first = lastThree[0];
    const final = lastThree[lastThree.length - 1];
    if (
      first &&
      final &&
      metric(final, "cash") < metric(first, "cash") &&
      sum(lastThree, "profit") < 0
    ) {
      score -= 10;
    }
  }
  const key =
    cover >= 12 ? "comfortable" : cover >= 6 ? "adequate" : cover >= 3 ? "tight" : "critical";
  return { score: clamp(score), reason: { key: `cash.${key}`, values: { coverWeeks: cover } } };
}

function scoreOperations(snaps: readonly MetricSnapshot[]): Scored | null {
  if (snaps.length === 0) return null;
  const window = snaps.slice(-3);
  const wait = average(window.map((s) => metric(s, "waitMinutes")));
  const utilization = average(window.map((s) => metric(s, "utilization")));
  const served = sum(window, "customers");
  const lost = sum(window, "lostCustomers");
  const lostShare = served + lost > 0 ? lost / (served + lost) : 0;

  const waitScore = clamp(100 - 8 * Math.max(0, wait - 3));
  const lostScore = clamp(100 - 400 * lostShare);
  const overloadScore = clamp(100 - 150 * Math.max(0, utilization - 1));
  const score = 0.4 * waitScore + 0.4 * lostScore + 0.2 * overloadScore;

  const key =
    score < 40
      ? "overloaded"
      : score < 60
        ? "strained"
        : score >= 80 && utilization < 0.85
          ? "smooth"
          : "busy";
  return {
    score,
    reason: {
      key: `operations.${key}`,
      values: { waitMinutes: wait, lostPct: lostShare * 100, utilizationPct: utilization * 100 },
    },
  };
}

function scorePeople(snaps: readonly MetricSnapshot[]): Scored | null {
  // Labor share is meaningless while revenue is still ramping from zero.
  if (snaps.length < SETTLED_AFTER_PERIODS) return null;
  const window = snaps.slice(-4);
  const share = laborShare(window) ?? 1.5;
  const utilization = average(window.map((s) => metric(s, "utilization")));

  const shareScore = interpolate(share, [
    [0.25, 100],
    [0.35, 85],
    [0.5, 55],
    [0.8, 25],
    [1.5, 0],
  ]);
  // Under-used staff are a cost; over-worked staff are a risk. The sweet spot is in between.
  const loadScore = interpolate(utilization, [
    [0, 30],
    [0.3, 50],
    [0.55, 85],
    [0.9, 100],
    [1.1, 70],
    [1.5, 30],
  ]);
  const score = 0.6 * shareScore + 0.4 * loadScore;
  const key = share > 0.5 ? "heavy" : shareScore >= 80 ? "efficient" : "fair";
  return {
    score,
    reason: {
      key: `people.${key}`,
      values: { laborSharePct: share * 100, utilizationPct: utilization * 100 },
    },
  };
}

const SCORERS: Record<HealthDimensionId, (snaps: readonly MetricSnapshot[]) => Scored | null> = {
  sales: scoreSales,
  profitability: scoreProfitability,
  cash: scoreCash,
  operations: scoreOperations,
  people: scorePeople,
};

function scoreAll(snaps: readonly MetricSnapshot[]): Record<HealthDimensionId, Scored | null> {
  return {
    sales: SCORERS.sales(snaps),
    profitability: SCORERS.profitability(snaps),
    cash: SCORERS.cash(snaps),
    operations: SCORERS.operations(snaps),
    people: SCORERS.people(snaps),
  };
}

// ─── Report ────────────────────────────────────────────────────────────────

/**
 * Scores a business from its snapshots, oldest first. Does not modify its input.
 */
export function computeHealth(snapshots: readonly MetricSnapshot[]): HealthReport {
  const now = scoreAll(snapshots);
  // A trend compares today's score with the score two periods ago.
  const earlier =
    snapshots.length >= SETTLED_AFTER_PERIODS ? scoreAll(snapshots.slice(0, -2)) : null;

  const dimensions = {} as Record<HealthDimensionId, DimensionHealth>;
  for (const id of HEALTH_DIMENSIONS) {
    const scored = now[id];
    const before = earlier?.[id] ?? null;
    let trend: HealthTrend | null = null;
    if (scored && before) {
      const diff = scored.score - before.score;
      trend =
        diff >= TREND_THRESHOLD ? "improving" : diff <= -TREND_THRESHOLD ? "worsening" : "steady";
    }
    dimensions[id] = {
      id,
      score: scored ? Math.round(scored.score) : null,
      status: scored ? statusForScore(Math.round(scored.score)) : null,
      trend,
      reason: scored ? scored.reason : null,
    };
  }

  const used = HEALTH_DIMENSIONS.filter((id) => dimensions[id].score !== null);
  let overall: number | null = null;
  let cappedBy: "cash" | "dimension" | null = null;

  if (used.length > 0) {
    const weight = used.reduce((acc, id) => acc + HEALTH_WEIGHTS[id], 0);
    let raw =
      used.reduce((acc, id) => acc + (dimensions[id].score ?? 0) * HEALTH_WEIGHTS[id], 0) / weight;

    const cash = dimensions.cash.score;
    if (cash !== null && cash < CASH_CAP.below && raw > CASH_CAP.cap) {
      raw = CASH_CAP.cap;
      cappedBy = "cash";
    } else if (
      used.some((id) => (dimensions[id].score ?? 100) < DIMENSION_CAP.below) &&
      raw > DIMENSION_CAP.cap
    ) {
      raw = DIMENSION_CAP.cap;
      cappedBy = "dimension";
    }
    overall = Math.round(raw);
  }

  return {
    periods: snapshots.length,
    provisional: snapshots.length < SETTLED_AFTER_PERIODS,
    overall: {
      score: overall,
      status: overall === null ? null : statusForScore(overall),
      cappedBy,
      coverage: { used: used.length, total: HEALTH_DIMENSIONS.length },
    },
    dimensions,
  };
}
