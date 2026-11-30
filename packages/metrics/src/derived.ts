import type { MetricKey, MetricSnapshot } from "@groundup/engine";

/**
 * Derived metrics. Heuristics and health scoring read the Metric Store, never the engine,
 * so everything here works the same for a simulated and a real business
 * (ENGINE_SPEC.md §1, §4).
 */

/** A metric's value, or 0 when the snapshot does not provide it. */
export function metric(snapshot: MetricSnapshot, key: MetricKey): number {
  return snapshot.metrics[key] ?? 0;
}

export function sum(snapshots: readonly MetricSnapshot[], key: MetricKey): number {
  return snapshots.reduce((acc, s) => acc + metric(s, key), 0);
}

export function average(values: readonly number[]): number {
  return values.length === 0 ? 0 : values.reduce((a, b) => a + b, 0) / values.length;
}

/** Gross profit as a share of revenue, or null when there was no revenue. */
export function grossMargin(snapshots: readonly MetricSnapshot[]): number | null {
  const revenue = sum(snapshots, "revenue");
  return revenue > 0 ? sum(snapshots, "grossProfit") / revenue : null;
}

/** Net profit as a share of revenue, or null when there was no revenue. */
export function netMargin(snapshots: readonly MetricSnapshot[]): number | null {
  const revenue = sum(snapshots, "revenue");
  return revenue > 0 ? sum(snapshots, "profit") / revenue : null;
}

/** Labor cost as a share of revenue, or null when there was no revenue. */
export function laborShare(snapshots: readonly MetricSnapshot[]): number | null {
  const revenue = sum(snapshots, "revenue");
  return revenue > 0 ? sum(snapshots, "labor") / revenue : null;
}

/** Weekly cost that does not shrink when sales do: payroll, rent, other fixed costs, marketing. */
export function weeklyFixedCost(snapshots: readonly MetricSnapshot[]): number {
  return average(
    snapshots.map(
      (s) =>
        metric(s, "labor") + metric(s, "rent") + metric(s, "otherFixed") + metric(s, "marketing"),
    ),
  );
}

/**
 * How many weeks of fixed costs the cash on hand would cover with no sales at all.
 * 0 when cash is negative; capped at 99 when there are no fixed costs.
 */
export function cashCoverWeeks(snapshots: readonly MetricSnapshot[]): number {
  const last = snapshots[snapshots.length - 1];
  if (!last) return 0;
  const cash = metric(last, "cash");
  if (cash <= 0) return 0;
  const fixed = weeklyFixedCost(snapshots);
  return fixed > 0 ? Math.min(99, cash / fixed) : 99;
}

/**
 * How close sales are to the sales needed to break even, over the last four weeks:
 * 1 means sales exactly cover costs, 0.5 means half of what is needed.
 *
 * Break-even sales are fixed costs divided by the share of each sale left after ingredients,
 * so sales divided by break-even sales is the same as gross profit divided by fixed costs. That
 * is the form used here: it needs only figures any business has, so it works the same for a
 * real business later. Null before there are sales, or if there are no fixed costs to cover.
 */
export function breakEvenCoverage(snapshots: readonly MetricSnapshot[]): number | null {
  const recent = snapshots.slice(-4);
  const revenue = sum(recent, "revenue");
  const fixed = weeklyFixedCost(recent) * recent.length;
  if (revenue <= 0 || fixed <= 0) return null;
  return Math.max(0, sum(recent, "grossProfit")) / fixed;
}
