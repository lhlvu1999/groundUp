/**
 * How well the "cash could run short" finding predicts real trouble.
 *
 * The finding (packages/metrics/src/heuristics.ts, `cash_runway`) is a warning, so it is judged like
 * one: replay many simulated runs week by week, ask the finding what it would have shown at the end
 * of each week, and compare with what happened next. Nothing here changes a rule; it measures one.
 *
 * Two things matter to a player. A warning that never comes before a real bankruptcy is useless,
 * and a warning that shows in nearly every run, bankrupt or not, teaches people to ignore it. So
 * the report gives both: how many bankruptcies were seen coming, and how many runs that were fine
 * were warned anyway.
 */
import type { MetricSnapshot } from "@groundup/engine";
import { runHeuristics } from "@groundup/metrics";
import { median, share } from "./stats";
import { playRuns } from "./playRuns";
import { targets } from "./target";
import type { BalanceTarget } from "./target";

export type Warning = "high" | "medium" | null;

/** One simulated run, reduced to what the calibration needs. */
export interface CashRun {
  business: string;
  strategy: string;
  location: string;
  budget: string;
  seedIndex: number;
  /** Weeks played. */
  weeks: number;
  bankrupt: boolean;
  /** What the finding showed at the end of week 1, 2, … */
  warnings: Warning[];
  /** Cash at the end of each week, in cents. */
  cash: number[];
}

/** What the cash finding shows after each week of these figures. */
export function warningsByWeek(
  snapshots: readonly MetricSnapshot[],
  find: (weeks: readonly MetricSnapshot[]) => Warning = defaultFind,
): Warning[] {
  return snapshots.map((_, i) => find(snapshots.slice(0, i + 1)));
}

function defaultFind(weeks: readonly MetricSnapshot[]): Warning {
  const found = runHeuristics(weeks).findings.find((f) => f.id === "cash_runway");
  return found ? (found.severity === "high" ? "high" : "medium") : null;
}

export function collectRuns(args: {
  target: BalanceTarget;
  seeds: number;
  find?: (weeks: readonly MetricSnapshot[]) => Warning;
  prefix?: string;
}): CashRun[] {
  return playRuns({
    target: args.target,
    seeds: args.seeds,
    ...(args.prefix ? { prefix: args.prefix } : {}),
  }).map((run) => ({
    business: run.business,
    strategy: run.strategy,
    location: run.location,
    budget: run.budget,
    seedIndex: run.seedIndex,
    weeks: run.snapshots.length,
    bankrupt: run.bankrupt,
    warnings: warningsByWeek(run.snapshots, args.find),
    cash: run.snapshots.map((s) => s.metrics.cash ?? 0),
  }));
}

// ─── Scoring ───────────────────────────────────────────────────────────────

export interface Calibration {
  runs: number;
  bankruptRuns: number;
  /** Of the bankrupt runs, how many were warned at least `minLead` weeks before it happened. */
  warnedBeforeBankruptcy: number;
  /** Median weeks between the first warning and the bankruptcy, over the warned bankrupt runs. */
  medianLeadWeeks: number | null;
  /** Of the runs that were not bankrupt, how many were warned at any point. */
  fineRuns: number;
  fineRunsWarned: number;
  /** Of the runs that were not bankrupt, how many were warned of "high" priority at any point. */
  fineRunsWarnedHigh: number;
  /** Runs whose cash never went below zero, and how many of those were warned anyway. */
  neverShortRuns: number;
  neverShortWarned: number;
  /** Median week of the first warning, over every run that was warned. */
  medianFirstWarningWeek: number | null;
  /**
   * Week by week: how often a bankruptcy followed (within `horizon` weeks) when the finding was
   * showing at each level, against when it was not. `null` where there were no such weeks.
   */
  followedByBankruptcy: Record<"high" | "medium" | "none", { weeks: number; rate: number | null }>;
}

/** The first week (1-based) of a warning, or null. */
const firstWarning = (run: CashRun): number | null => {
  const i = run.warnings.findIndex((w) => w !== null);
  return i < 0 ? null : i + 1;
};

export function score(
  runs: readonly CashRun[],
  options: { minLead?: number; horizon?: number } = {},
): Calibration {
  const minLead = options.minLead ?? 2;
  const horizon = options.horizon ?? 4;
  const bankrupt = runs.filter((r) => r.bankrupt);
  const fine = runs.filter((r) => !r.bankrupt);
  const neverShort = runs.filter((r) => r.cash.every((c) => c >= 0));

  // The run's last week is the week it went bankrupt, so a warning in a week before it is early.
  const leads = bankrupt.flatMap((r) => {
    const first = firstWarning(r);
    return first === null ? [] : [r.weeks - first];
  });
  const warned = leads.filter((lead) => lead >= minLead);

  const buckets = {
    high: { weeks: 0, hits: 0 },
    medium: { weeks: 0, hits: 0 },
    none: { weeks: 0, hits: 0 },
  };
  for (const run of runs) {
    run.warnings.forEach((warning, i) => {
      const week = i + 1;
      // Only weeks that were not already the end: a run that has ended has nothing left to predict.
      if (week >= run.weeks) return;
      const bucket = buckets[warning ?? "none"];
      bucket.weeks += 1;
      if (run.bankrupt && run.weeks - week <= horizon) bucket.hits += 1;
    });
  }
  const rate = (b: { weeks: number; hits: number }) => ({
    weeks: b.weeks,
    rate: b.weeks === 0 ? null : b.hits / b.weeks,
  });
  const firsts = runs.flatMap((r) => {
    const first = firstWarning(r);
    return first === null ? [] : [first];
  });

  return {
    runs: runs.length,
    bankruptRuns: bankrupt.length,
    warnedBeforeBankruptcy: warned.length,
    medianLeadWeeks: leads.length === 0 ? null : median(leads),
    fineRuns: fine.length,
    fineRunsWarned: fine.filter((r) => firstWarning(r) !== null).length,
    fineRunsWarnedHigh: fine.filter((r) => r.warnings.includes("high")).length,
    neverShortRuns: neverShort.length,
    neverShortWarned: neverShort.filter((r) => firstWarning(r) !== null).length,
    medianFirstWarningWeek: firsts.length === 0 ? null : median(firsts),
    followedByBankruptcy: {
      high: rate(buckets.high),
      medium: rate(buckets.medium),
      none: rate(buckets.none),
    },
  };
}

// ─── Report ────────────────────────────────────────────────────────────────

const pct = (x: number | null): string => (x === null ? "n/a" : `${Math.round(x * 100)}%`);

export function describe(label: string, c: Calibration): string {
  return [
    `${label}: ${c.runs} runs, ${c.bankruptRuns} bankrupt (${pct(share(c.bankruptRuns, c.runs))}).`,
    `  Bankrupt runs warned at least 2 weeks ahead: ${c.warnedBeforeBankruptcy} of ${c.bankruptRuns} (${pct(c.bankruptRuns === 0 ? null : c.warnedBeforeBankruptcy / c.bankruptRuns)}), median lead ${c.medianLeadWeeks ?? "n/a"} weeks.`,
    `  Runs that stayed solvent: ${c.fineRunsWarned} of ${c.fineRuns} saw the warning (${pct(c.fineRuns === 0 ? null : c.fineRunsWarned / c.fineRuns)}); ${c.fineRunsWarnedHigh} saw a high-priority one (${pct(c.fineRuns === 0 ? null : c.fineRunsWarnedHigh / c.fineRuns)}).`,
    `  Runs whose cash never went below zero: ${c.neverShortWarned} of ${c.neverShortRuns} were warned anyway (${pct(c.neverShortRuns === 0 ? null : c.neverShortWarned / c.neverShortRuns)}).`,
    `  First warning: median week ${c.medianFirstWarningWeek ?? "n/a"}.`,
    `  Bankruptcy within 4 weeks, by what was showing: high ${pct(c.followedByBankruptcy.high.rate)} (${c.followedByBankruptcy.high.weeks} weeks), medium ${pct(c.followedByBankruptcy.medium.rate)} (${c.followedByBankruptcy.medium.weeks}), nothing ${pct(c.followedByBankruptcy.none.rate)} (${c.followedByBankruptcy.none.weeks}).`,
  ].join("\n");
}

export function businesses(): readonly BalanceTarget[] {
  return targets;
}
