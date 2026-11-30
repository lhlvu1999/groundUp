import type { MetricSnapshot } from "@groundup/engine";

// The goal's value lives in the content package, next to the model it has to be reachable in.
// It is a share of break-even sales for the first quarter, not a profit.
export { GOAL_COST_COVERAGE } from "@groundup/content";
export { breakEvenCoverage } from "@groundup/metrics";

/** Every simulation starts on the same Monday, so runs are comparable. */
export const SIMULATION_START_DATE = "2026-01-05";

const WEEKS_PER_MONTH = 52 / 12;

/**
 * What the business would earn in a month if the last few weeks continued: the average
 * weekly profit of up to the last four weeks, scaled to a month. Null before the first week.
 */
export function monthlyRunRate(snapshots: readonly MetricSnapshot[]): number | null {
  const recent = snapshots.slice(-4);
  if (recent.length === 0) return null;
  const weekly = recent.reduce((acc, s) => acc + (s.metrics.profit ?? 0), 0) / recent.length;
  return weekly * WEEKS_PER_MONTH;
}
