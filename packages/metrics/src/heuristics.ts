import type { MetricKey, MetricSnapshot } from "@groundup/engine";
import { average, metric, sum } from "./derived";

/**
 * Findings (PRODUCT_SPEC.md §7, ENGINE_SPEC.md §6): transparent rules that look for patterns in the
 * Metric Store and say what they saw. Like Business Health, a pure function of snapshots, so a
 * simulated and a real business get the same findings.
 *
 * - A rule runs only when the data it needs exists. Otherwise it is **skipped**, and the result says
 *   what it was waiting for, never a guess (`skipped`).
 * - Nothing is asserted without its evidence: each finding carries the numbers it rests on.
 * - Impact is always an estimate with its basis (a number of weeks), or absent.
 * - Confidence is computed from how many weeks the rule saw and how strong the signal was, and
 *   says why.
 * - Wording is not here: a finding is keys and numbers, and the content package has the sentences
 *   (`finding.<id>.…`), in each business's own words.
 *
 * Own history only: the spec allows named benchmark ranges for new businesses, but there are no
 * sourced ranges yet, so a rule that needs a baseline waits for enough weeks instead.
 *
 * The thresholds are design targets, kept together here on purpose, like the health scoring.
 */

export type HeuristicId =
  "unprofitable_growth" | "labor_efficiency" | "cash_runway" | "working_capital" | "lost_sales";

export const HEURISTIC_IDS: readonly HeuristicId[] = [
  "unprofitable_growth",
  "labor_efficiency",
  "cash_runway",
  "working_capital",
  "lost_sales",
];

export type FindingKind = "risk" | "opportunity";
export type Severity = "high" | "medium" | "low";
export type ConfidenceLevel = "high" | "medium" | "low";

export interface Finding {
  id: HeuristicId;
  kind: FindingKind;
  severity: Severity;
  /** The figure the finding is mostly about. */
  affects: MetricKey;
  /** Every number the wording may use. Money is in cents, shares in percent (`…Pct`). */
  values: Record<string, number>;
  /** Keys of the lines of evidence, in order (`finding.<id>.evidence.<key>`). */
  evidence: string[];
  /** Keys of likely causes seen in the figures; empty when none stands out. */
  causes: string[];
  /** What the finding thinks is worth looking at (`finding.<id>.action.<key>`). */
  actions: string[];
  /** A money estimate and the weeks it is based on, or null when there is no honest basis. */
  impact: { cents: number; basisWeeks: number } | null;
  confidence: {
    level: ConfidenceLevel;
    reasons: { key: string; values: Record<string, number> }[];
  };
  related: MetricKey[];
}

export interface SkippedCheck {
  id: HeuristicId;
  /** How many weeks of figures the rule needs, and how many there are. */
  needWeeks: number;
  haveWeeks: number;
}

export interface FindingsReport {
  weeks: number;
  findings: Finding[];
  /** Rules that did not run for lack of weeks. A rule that ran and found nothing is in neither list. */
  skipped: SkippedCheck[];
  /** Rules that ran, whether or not they found anything. */
  checked: HeuristicId[];
}

/** Every key a rule can emit, so wording can be checked for gaps (like HEALTH_REASON_KEYS). */
export const FINDING_KEYS: Record<
  HeuristicId,
  { evidence: readonly string[]; causes: readonly string[]; actions: readonly string[] }
> = {
  unprofitable_growth: {
    evidence: ["sales_up", "profit_down"],
    causes: ["materials_faster", "team_cost_up", "marketing_up"],
    actions: ["look_at_costs", "look_at_prices", "look_at_spend"],
  },
  labor_efficiency: {
    evidence: ["share_now", "share_before"],
    causes: ["sales_fell", "team_cost_rose"],
    actions: ["look_at_hours", "look_at_sales"],
  },
  cash_runway: {
    evidence: ["runway", "loss", "overdrawn"],
    causes: [],
    actions: ["look_at_fixed_costs", "look_at_cash_in", "look_at_timing"],
  },
  working_capital: {
    evidence: ["profit_up", "cash_down"],
    causes: ["customers_paying_later", "suppliers_paid_faster", "spent_ahead"],
    actions: ["look_at_timing", "look_at_stock_and_buying", "look_at_cash_in"],
  },
  lost_sales: {
    evidence: ["lost_count"],
    causes: ["at_capacity", "long_waits"],
    actions: ["look_at_capacity", "look_at_wait"],
  },
};

/** The keys of the confidence reasons. */
export const CONFIDENCE_REASON_KEYS: readonly string[] = [
  "few_weeks",
  "enough_weeks",
  "clear_signal",
  "close_call",
  "own_history",
];

// ─── Thresholds ────────────────────────────────────────────────────────────

/**
 * Checked against simulated runs with `pnpm balance:findings`. The first version compared profit
 * as reported, so a single one-off cost (a repair, a refund) in the latest weeks was enough, and it
 * showed in 37% of online store runs, nearly always in week 4, with the drop gone three weeks later
 * in 93% of them. Growth is not what a one-off cost says anything about, so profit is now taken
 * before one-off costs, and the drop has to be big enough to matter next to sales.
 */
export const UNPROFITABLE_GROWTH = {
  minWeeks: 4,
  revenueGrowth: 0.1,
  strongRevenueGrowth: 0.2,
  /** Profit (before one-off costs) must fall by at least this share of the latest weeks' sales... */
  minDrop: 0.05,
  /** ...and by this much to be high priority. */
  bigDrop: 0.1,
};
export const LABOR_EFFICIENCY = {
  window: 3,
  baselineWeeks: 3,
  /** The share must be this many times its own earlier average... */
  ratio: 1.15,
  /** ...and at least this many points higher, so a tiny share cannot trip it. */
  minPointsHigher: 0.03,
  heavyShare: 0.6,
};
/**
 * Checked against simulated runs with `pnpm balance:cash`. The first version warned when cash would
 * cover under 8 weeks of fixed costs, or fell fast enough to last under 13 weeks. It showed in every
 * Normal-budget run, and when it was only "medium" a bankruptcy followed within 6 weeks about 4% of
 * the time, so it could not tell trouble from the ordinary cost of a start. Judging by the loss a
 * week (not by cash on hand, which assumes no sales, or by the change in cash, which counts stock
 * bought for later) and warning later made it say something.
 */
export const CASH_RUNWAY = {
  /** Losing money at a rate that would use up the cash in fewer than this many weeks (two months). */
  runwayWeeks: 8,
  /** Fewer than this many weeks is urgent (a month). */
  urgentRunway: 4,
  /** The loss is averaged over this many weeks, so one odd week does not decide it. */
  window: 3,
};
export const WORKING_CAPITAL = { minWeeks: 3, materialFall: 0.1 };
export const LOST_SALES = { window: 3, minShare: 0.03, bigShare: 0.08, minLost: 10 };

/** How many weeks a rule needs before it runs. */
export const MIN_WEEKS: Record<HeuristicId, number> = {
  unprofitable_growth: UNPROFITABLE_GROWTH.minWeeks,
  labor_efficiency: LABOR_EFFICIENCY.window + LABOR_EFFICIENCY.baselineWeeks,
  cash_runway: CASH_RUNWAY.window,
  working_capital: WORKING_CAPITAL.minWeeks,
  lost_sales: LOST_SALES.window,
};

// ─── Helpers ───────────────────────────────────────────────────────────────

const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, low: 2 };
const pct = (ratio: number): number => ratio * 100;

/**
 * Confidence is computed, not asserted. Few weeks keep it low; a weak or borderline signal keeps it
 * at medium however many weeks there are; it is high only with a long history and a clear signal.
 */
export function confidenceFor(weeks: number, strong: boolean): Finding["confidence"] {
  const level: ConfidenceLevel = weeks < 6 ? "low" : weeks >= 10 && strong ? "high" : "medium";
  return {
    level,
    reasons: [
      { key: weeks < 6 ? "few_weeks" : "enough_weeks", values: { weeks } },
      { key: strong ? "clear_signal" : "close_call", values: {} },
      { key: "own_history", values: {} },
    ],
  };
}

// ─── Rules ─────────────────────────────────────────────────────────────────

/**
 * Sales are up and profit is down: growth that is costing more than it brings. Profit here is what
 * the business earns from running, before one-off costs, which are not a cost of growing.
 */
function unprofitableGrowth(snaps: readonly MetricSnapshot[]): Finding | null {
  const n = snaps.length;
  const w = Math.min(3, Math.floor(n / 2));
  const last = snaps.slice(-w);
  const prev = snaps.slice(-2 * w, -w);
  const revNow = sum(last, "revenue");
  const revPrev = sum(prev, "revenue");
  if (revPrev <= 0) return null;
  // Rounded so that exactly a threshold is not tipped over by floating-point noise.
  const growth = Math.round((revNow / revPrev - 1) * 1e9) / 1e9;
  const profitNow = sum(last, "profit") + sum(last, "oneOffExpense");
  const profitPrev = sum(prev, "profit") + sum(prev, "oneOffExpense");
  if (growth <= UNPROFITABLE_GROWTH.revenueGrowth) return null;
  const drop = profitPrev - profitNow;
  const dropShare = Math.round((drop / revNow) * 1e9) / 1e9;
  if (dropShare < UNPROFITABLE_GROWTH.minDrop) return null;

  const grew = (key: MetricKey): number => {
    const before = sum(prev, key);
    return before > 0 ? sum(last, key) / before - 1 : sum(last, key) > 0 ? 1 : 0;
  };
  const causes: string[] = [];
  if (grew("cogs") > growth) causes.push("materials_faster");
  if (grew("labor") > 0.05) causes.push("team_cost_up");
  if (grew("marketing") > 0.1 && sum(last, "marketing") > sum(prev, "marketing")) {
    causes.push("marketing_up");
  }

  return {
    id: "unprofitable_growth",
    kind: "risk",
    severity: dropShare >= UNPROFITABLE_GROWTH.bigDrop ? "high" : "medium",
    affects: "profit",
    values: {
      weeks: w,
      revenueGrowthPct: pct(growth),
      profitNowCents: profitNow,
      profitPrevCents: profitPrev,
      profitDropCents: drop,
    },
    evidence: ["sales_up", "profit_down"],
    causes,
    actions: ["look_at_costs", "look_at_prices", "look_at_spend"],
    impact: { cents: drop, basisWeeks: w },
    confidence: confidenceFor(n, growth >= UNPROFITABLE_GROWTH.strongRevenueGrowth),
    related: ["revenue", "profit", "cogs", "labor", "marketing"],
  };
}

/** The team costs more of each sale than it used to, against the business's own earlier weeks. */
function laborEfficiency(snaps: readonly MetricSnapshot[]): Finding | null {
  const { window, ratio, minPointsHigher, heavyShare } = LABOR_EFFICIENCY;
  const now = snaps.slice(-window);
  const before = snaps.slice(0, -window);
  const revNow = sum(now, "revenue");
  const revBefore = sum(before, "revenue");
  if (revNow <= 0 || revBefore <= 0) return null;
  const shareNow = sum(now, "labor") / revNow;
  const shareBefore = sum(before, "labor") / revBefore;
  if (shareNow <= shareBefore * ratio || shareNow - shareBefore < minPointsHigher) return null;

  const causes: string[] = [];
  if (revNow / now.length < (revBefore / before.length) * 0.95) causes.push("sales_fell");
  if (sum(now, "labor") / now.length > (sum(before, "labor") / before.length) * 1.05) {
    causes.push("team_cost_rose");
  }
  return {
    id: "labor_efficiency",
    kind: "risk",
    severity: shareNow > heavyShare ? "high" : "medium",
    affects: "labor",
    values: {
      weeks: now.length,
      baselineWeeks: before.length,
      shareNowPct: pct(shareNow),
      shareBeforePct: pct(shareBefore),
      extraCostCents: Math.round((shareNow - shareBefore) * revNow),
    },
    evidence: ["share_now", "share_before"],
    causes,
    actions: ["look_at_hours", "look_at_sales"],
    impact: { cents: Math.round((shareNow - shareBefore) * revNow), basisWeeks: now.length },
    confidence: confidenceFor(snaps.length, shareNow > shareBefore * 1.3),
    related: ["labor", "revenue", "employees", "utilization"],
  };
}

/**
 * Cash could run out. The business is losing money at a rate that would use up its cash in a matter
 * of weeks, or its cash is already below zero. It is a projection from the last few weeks, not a
 * forecast: sales, costs and decisions can change it, and the finding says so.
 *
 * The loss is the profit, not the change in cash. Cash also falls when stock is bought for later and
 * rises when it is sold, and counting that as "burn" warned businesses that were simply restocking.
 * Cash falling while profit is positive is the working capital finding's job.
 */
function cashRunway(snaps: readonly MetricSnapshot[]): Finding | null {
  const c = CASH_RUNWAY;
  const recent = snaps.slice(-c.window);
  const cash = metric(snaps[snaps.length - 1]!, "cash");
  const loss = -average(recent.map((s) => metric(s, "profit")));
  const losing = loss > 0;
  const overdrawn = cash < 0;
  // Below zero there is no time left, whatever the profit; at zero it takes a loss to run short.
  const runway = overdrawn ? 0 : losing ? cash / loss : null;
  if (runway === null || runway >= c.runwayWeeks) return null;

  const urgent = runway < c.urgentRunway;
  const evidence: string[] = [];
  // Below zero "how long it lasts" means nothing, so the loss is stated on its own.
  if (overdrawn) evidence.push("overdrawn");
  if (losing) evidence.push(overdrawn ? "loss" : "runway");
  return {
    id: "cash_runway",
    kind: "risk",
    severity: urgent ? "high" : "medium",
    affects: "cash",
    values: {
      runwayWeeks: runway,
      lossPerWeekCents: Math.max(0, loss),
      window: recent.length,
      cashCents: cash,
      runwayLimit: c.runwayWeeks,
    },
    evidence,
    causes: [],
    actions: ["look_at_fixed_costs", "look_at_cash_in", "look_at_timing"],
    // Nothing honest to estimate in money: the finding is about time left.
    impact: null,
    confidence: confidenceFor(snaps.length, urgent),
    related: ["cash", "profit", "labor", "rent", "otherFixed"],
  };
}

/** Profit is positive but cash is falling: money is leaving by some way other than costs. */
function workingCapital(snaps: readonly MetricSnapshot[]): Finding | null {
  const n = snaps.length;
  const start = snaps[n - 3];
  const final = snaps[n - 1];
  if (!start || !final) return null;
  const cashStart = metric(start, "cash");
  const fall = cashStart - metric(final, "cash");
  const profit = sum(snaps.slice(-2), "profit");
  if (
    profit <= 0 ||
    fall <= 0 ||
    cashStart <= 0 ||
    fall < WORKING_CAPITAL.materialFall * cashStart
  ) {
    return null;
  }
  const gap = fall + profit; // what left cash beyond what profit would have added

  const causes: string[] = [];
  if (metric(final, "receivables") > metric(start, "receivables"))
    causes.push("customers_paying_later");
  if (metric(final, "payables") < metric(start, "payables")) causes.push("suppliers_paid_faster");
  if (causes.length === 0) causes.push("spent_ahead");

  return {
    id: "working_capital",
    kind: "risk",
    severity: fall >= 0.25 * cashStart ? "high" : "medium",
    affects: "cash",
    values: {
      weeks: 2,
      profitCents: profit,
      cashFallCents: fall,
      cashFallPct: pct(fall / cashStart),
      gapCents: gap,
    },
    evidence: ["profit_up", "cash_down"],
    causes,
    actions: ["look_at_timing", "look_at_stock_and_buying", "look_at_cash_in"],
    impact: { cents: gap, basisWeeks: 2 },
    confidence: confidenceFor(n, fall >= 0.25 * cashStart),
    related: ["cash", "profit", "receivables", "payables"],
  };
}

/** Customers left without being served: sales that were there to be had. */
function lostSales(snaps: readonly MetricSnapshot[]): Finding | null {
  const { window, minShare, bigShare, minLost } = LOST_SALES;
  const now = snaps.slice(-window);
  const served = sum(now, "customers");
  const lost = sum(now, "lostCustomers");
  if (served <= 0 || lost < minLost) return null;
  const share = lost / (served + lost);
  if (share < minShare) return null;
  const perCustomer = sum(now, "revenue") / served;
  const cents = Math.round(lost * perCustomer);

  const causes: string[] = [];
  if (average(now.map((s) => metric(s, "utilization"))) >= 0.95) causes.push("at_capacity");
  if (average(now.map((s) => metric(s, "waitMinutes"))) > 5) causes.push("long_waits");

  return {
    id: "lost_sales",
    kind: "opportunity",
    severity: share >= bigShare ? "medium" : "low",
    affects: "lostCustomers",
    values: {
      weeks: now.length,
      lost,
      lostPct: pct(share),
      perCustomerCents: Math.round(perCustomer),
      cents,
    },
    evidence: ["lost_count"],
    causes,
    actions: ["look_at_capacity", "look_at_wait"],
    impact: { cents, basisWeeks: now.length },
    confidence: confidenceFor(snaps.length, share >= bigShare),
    related: ["customers", "lostCustomers", "utilization", "waitMinutes"],
  };
}

const RULES: Record<HeuristicId, (snaps: readonly MetricSnapshot[]) => Finding | null> = {
  unprofitable_growth: unprofitableGrowth,
  labor_efficiency: laborEfficiency,
  cash_runway: cashRunway,
  working_capital: workingCapital,
  lost_sales: lostSales,
};

// ─── Report ────────────────────────────────────────────────────────────────

/** Runs every rule that has the weeks it needs. Does not modify its input. */
export function runHeuristics(snapshots: readonly MetricSnapshot[]): FindingsReport {
  const findings: Finding[] = [];
  const skipped: SkippedCheck[] = [];
  const checked: HeuristicId[] = [];
  for (const id of HEURISTIC_IDS) {
    if (snapshots.length < MIN_WEEKS[id]) {
      skipped.push({ id, needWeeks: MIN_WEEKS[id], haveWeeks: snapshots.length });
      continue;
    }
    checked.push(id);
    const found = RULES[id](snapshots);
    if (found) findings.push(found);
  }
  findings.sort(
    (a, b) =>
      SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] ||
      (b.impact?.cents ?? 0) - (a.impact?.cents ?? 0) ||
      HEURISTIC_IDS.indexOf(a.id) - HEURISTIC_IDS.indexOf(b.id),
  );
  return { weeks: snapshots.length, findings, skipped, checked };
}
