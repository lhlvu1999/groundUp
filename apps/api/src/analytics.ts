import { COMPLETION_TARGET, COMPLETION_WEEKS } from "@groundup/metrics";
import type { Db } from "./db";
import type { Source } from "./store";
import { BUSINESS_TYPES } from "./verify";

/** Which runs a report covers. Not given: real people only (player and playtest). "all" adds synthetic testers. */
export type ReportSource = Source | "all";

/**
 * Questions the run database answers. Everything here is a read-only aggregate over anonymous
 * rows. The completion and accuracy rules are the same ones the playtest summary uses
 * (`@groundup/metrics`), so a number means the same thing in both places. The tests check that.
 */

export interface Segment {
  /** Which business: budgets and locations mean different things for each. */
  business: string;
  budget: number;
  location: string;
  runs: number;
  bankrupt: number;
  meanFinalCash: number | null;
  medianFinalCash: number | null;
  meanFinalHealth: number | null;
}

export interface OptionShare {
  event: string;
  option: string;
  chosen: number;
  automatic: number;
  /** Share of this event's chosen (not automatic) decisions. */
  share: number | null;
}

export interface BusinessSummary {
  business: string;
  runs: number;
  completed: number;
  bankrupt: number;
  bankruptRate: number | null;
}

export interface Report {
  filter: { source: ReportSource | null; business: string | null };
  runsByModeAndSource: { mode: string; source: string; runs: number }[];
  /**
   * Simulation runs per business. The totals below pool every business (or the one filtered
   * to), so read them next to this: a store and a café are not the same game.
   */
  byBusiness: BusinessSummary[];
  /** Simulation runs only, from here on. */
  simulation: {
    runs: number;
    completed: number;
    completionRate: number | null;
    meetsCompletionTarget: boolean | null;
    bankrupt: number;
    bankruptRate: number | null;
    meanActiveMinutes: number | null;
    meanSessions: number | null;
    deferralsPerRun: number | null;
    explainTapsPerRun: number | null;
  };
  predictions: {
    decisions: number;
    withPrediction: number;
    predictionRate: number | null;
    judged: number;
    accuracy: number | null;
    accuracyEarly: number | null;
    accuracyLate: number | null;
    judgedEarly: number;
    judgedLate: number;
  };
  segments: Segment[];
  options: OptionShare[];
}

const ratio = (n: number, d: number): number | null => (d > 0 ? n / d : null);

const HALF = "GREATEST(1, CEIL(r.run_length_weeks / 2.0))";

export async function buildReport(
  db: Db,
  filter: { source?: ReportSource; business?: string } = {},
): Promise<Report> {
  const source = filter.source ?? null;
  const business = filter.business ?? null;
  if (business !== null && !BUSINESS_TYPES.some((t) => t === business)) {
    throw new Error(`Unknown business "${business}"`);
  }
  // `business` is one of a fixed list of names (checked just above), never free text.
  const onlyBusiness = business ? ` AND r.business_category = '${business}'` : "";
  const which = `((($1::text IS NULL AND r.source <> 'synthetic') OR $1::text = 'all' OR r.source = $1::text)${onlyBusiness})`;
  const where = `r.mode = 'simulation' AND ${which}`;

  const byMode = await db.query<{ mode: string; source: string; runs: number }>(
    `SELECT r.mode, r.source, count(*)::int AS runs
       FROM runs r WHERE ${which}
      GROUP BY 1, 2 ORDER BY 1, 2`,
    [source],
  );

  const [totals] = (
    await db.query<{
      runs: number;
      completed: number;
      bankrupt: number;
      mean_minutes: number | null;
      mean_sessions: number | null;
    }>(
      `SELECT count(*)::int AS runs,
              count(*) FILTER (WHERE r.weeks_played >= $2 OR r.status IN ('complete', 'bankrupt'))::int AS completed,
              count(*) FILTER (WHERE r.status = 'bankrupt')::int AS bankrupt,
              avg(r.active_minutes)::float8 AS mean_minutes,
              avg(r.sessions)::float8 AS mean_sessions
         FROM runs r WHERE ${where}`,
      [source, COMPLETION_WEEKS],
    )
  ).rows;

  const perBusiness = await db.query<{
    business: string;
    runs: number;
    completed: number;
    bankrupt: number;
  }>(
    `SELECT r.business_category AS business,
            count(*)::int AS runs,
            count(*) FILTER (WHERE r.weeks_played >= $2 OR r.status IN ('complete', 'bankrupt'))::int AS completed,
            count(*) FILTER (WHERE r.status = 'bankrupt')::int AS bankrupt
       FROM runs r WHERE ${where}
      GROUP BY 1 ORDER BY 1`,
    [source, COMPLETION_WEEKS],
  );

  const [pred] = (
    await db.query<{
      decisions: number;
      with_prediction: number;
      judged: number;
      right_all: number;
      judged_early: number;
      right_early: number;
      judged_late: number;
      right_late: number;
    }>(
      `SELECT count(*) FILTER (WHERE NOT d.automatic)::int AS decisions,
              count(*) FILTER (WHERE NOT d.automatic AND (d.predicted_profit IS NOT NULL OR d.predicted_customers IS NOT NULL))::int AS with_prediction,
              count(*) FILTER (WHERE d.verdict IS NOT NULL)::int AS judged,
              count(*) FILTER (WHERE d.verdict = 'as_expected')::int AS right_all,
              count(*) FILTER (WHERE d.verdict IS NOT NULL AND d.week <= ${HALF})::int AS judged_early,
              count(*) FILTER (WHERE d.verdict = 'as_expected' AND d.week <= ${HALF})::int AS right_early,
              count(*) FILTER (WHERE d.verdict IS NOT NULL AND d.week > ${HALF})::int AS judged_late,
              count(*) FILTER (WHERE d.verdict = 'as_expected' AND d.week > ${HALF})::int AS right_late
         FROM run_decisions d JOIN runs r ON r.id = d.run_id WHERE ${where}`,
      [source],
    )
  ).rows;

  const activity = await db.query<{ name: string; n: number }>(
    `SELECT e.name, count(*)::int AS n
       FROM run_events e JOIN runs r ON r.id = e.run_id
      WHERE ${where} AND e.name IN ('decision_deferred', 'explain_opened')
      GROUP BY 1`,
    [source],
  );
  const activityCount = (name: string) => activity.rows.find((a) => a.name === name)?.n ?? 0;

  const segments = await db.query<{
    business: string;
    budget: number;
    location: string;
    runs: number;
    bankrupt: number;
    mean_cash: number | null;
    median_cash: number | null;
    mean_health: number | null;
  }>(
    `SELECT r.business_category AS business, r.starting_cash AS budget, r.location, count(*)::int AS runs,
            count(*) FILTER (WHERE r.status = 'bankrupt')::int AS bankrupt,
            avg(r.final_cash)::float8 AS mean_cash,
            (percentile_cont(0.5) WITHIN GROUP (ORDER BY r.final_cash))::float8 AS median_cash,
            avg(r.final_health)::float8 AS mean_health
       FROM runs r WHERE ${where}
      GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`,
    [source],
  );

  const options = await db.query<{
    event: string;
    option: string;
    chosen: number;
    automatic: number;
  }>(
    `SELECT d.event, d.option,
            count(*) FILTER (WHERE NOT d.automatic)::int AS chosen,
            count(*) FILTER (WHERE d.automatic)::int AS automatic
       FROM run_decisions d JOIN runs r ON r.id = d.run_id WHERE ${where}
      GROUP BY 1, 2 ORDER BY 1, 3 DESC, 2`,
    [source],
  );
  const chosenByEvent = new Map<string, number>();
  for (const o of options.rows) {
    chosenByEvent.set(o.event, (chosenByEvent.get(o.event) ?? 0) + o.chosen);
  }

  const runs = totals?.runs ?? 0;
  const completionRate = ratio(totals?.completed ?? 0, runs);
  return {
    filter: { source, business },
    runsByModeAndSource: byMode.rows,
    byBusiness: perBusiness.rows.map((b) => ({
      business: b.business,
      runs: b.runs,
      completed: b.completed,
      bankrupt: b.bankrupt,
      bankruptRate: ratio(b.bankrupt, b.runs),
    })),
    simulation: {
      runs,
      completed: totals?.completed ?? 0,
      completionRate,
      meetsCompletionTarget: completionRate === null ? null : completionRate >= COMPLETION_TARGET,
      bankrupt: totals?.bankrupt ?? 0,
      bankruptRate: ratio(totals?.bankrupt ?? 0, runs),
      meanActiveMinutes: totals?.mean_minutes ?? null,
      meanSessions: totals?.mean_sessions ?? null,
      deferralsPerRun: ratio(activityCount("decision_deferred"), runs),
      explainTapsPerRun: ratio(activityCount("explain_opened"), runs),
    },
    predictions: {
      decisions: pred?.decisions ?? 0,
      withPrediction: pred?.with_prediction ?? 0,
      predictionRate: ratio(pred?.with_prediction ?? 0, pred?.decisions ?? 0),
      judged: pred?.judged ?? 0,
      accuracy: ratio(pred?.right_all ?? 0, pred?.judged ?? 0),
      accuracyEarly: ratio(pred?.right_early ?? 0, pred?.judged_early ?? 0),
      accuracyLate: ratio(pred?.right_late ?? 0, pred?.judged_late ?? 0),
      judgedEarly: pred?.judged_early ?? 0,
      judgedLate: pred?.judged_late ?? 0,
    },
    segments: segments.rows.map((s) => ({
      business: s.business,
      budget: s.budget,
      location: s.location,
      runs: s.runs,
      bankrupt: s.bankrupt,
      meanFinalCash: s.mean_cash,
      medianFinalCash: s.median_cash,
      meanFinalHealth: s.mean_health,
    })),
    options: options.rows.map((o) => ({
      ...o,
      share: ratio(o.chosen, chosenByEvent.get(o.event) ?? 0),
    })),
  };
}

// ─── Plain text ───────────────────────────────────────────────────────────

const pct = (x: number | null) => (x === null ? "n/a" : `${Math.round(x * 100)}%`);
const num = (x: number | null, d = 1) => (x === null ? "n/a" : x.toFixed(d));
const usd = (cents: number | null) =>
  cents === null ? "n/a" : `$${Math.round(cents / 100).toLocaleString("en-US")}`;

export function renderReport(r: Report): string {
  const s = r.simulation;
  const lines: string[] = [];
  const filters = [
    r.filter.source ? `source: ${r.filter.source}` : null,
    r.filter.business ? `business: ${r.filter.business}` : null,
  ].filter(Boolean);
  lines.push(`Run database report${filters.length ? ` (${filters.join(", ")})` : ""}`);
  lines.push(
    "Runs: " +
      (r.runsByModeAndSource.map((x) => `${x.runs} ${x.mode}/${x.source}`).join(", ") || "none"),
  );
  lines.push("");
  lines.push(
    `Completion (${COMPLETION_WEEKS} weeks): ${s.completed} of ${s.runs} = ${pct(s.completionRate)} (target ${pct(COMPLETION_TARGET)}) ` +
      (s.meetsCompletionTarget === null ? "" : s.meetsCompletionTarget ? "MET" : "NOT MET"),
  );
  lines.push(`Ran out of cash: ${s.bankrupt} (${pct(s.bankruptRate)})`);
  lines.push(
    `Predictions on ${pct(r.predictions.predictionRate)} of decisions; ${r.predictions.judged} judged; as expected ${pct(r.predictions.accuracy)} ` +
      `(first half ${pct(r.predictions.accuracyEarly)}, second half ${pct(r.predictions.accuracyLate)})`,
  );
  lines.push(
    `Time at the screen ${num(s.meanActiveMinutes)} min, ${num(s.meanSessions)} sessions; ${num(s.deferralsPerRun)} deferrals and ${num(s.explainTapsPerRun)} explain taps per run`,
  );
  lines.push("");
  if (r.byBusiness.length > 1) {
    lines.push("By business (the totals above pool them)");
    for (const b of r.byBusiness) {
      lines.push(
        `  ${b.business.padEnd(14)} runs ${String(b.runs).padStart(4)}  finished ${String(b.completed).padStart(4)}  out of cash ${String(b.bankrupt).padStart(3)} (${pct(b.bankruptRate)})`,
      );
    }
    lines.push("");
  }
  lines.push("By business, starting budget and location");
  for (const g of r.segments) {
    lines.push(
      `  ${g.business.padEnd(14)} ${usd(g.budget).padEnd(9)} ${g.location.padEnd(12)} runs ${String(g.runs).padStart(4)}  out of cash ${String(g.bankrupt).padStart(3)}  median final cash ${usd(g.medianFinalCash)}  health ${num(g.meanFinalHealth, 0)}`,
    );
  }
  lines.push("");
  lines.push("What people chose (not counting defaults that applied on their own)");
  let current = "";
  for (const o of r.options) {
    if (o.event !== current) {
      current = o.event;
      lines.push(`  ${o.event}`);
    }
    lines.push(
      `    ${o.option.padEnd(24)} ${String(o.chosen).padStart(4)}  ${pct(o.share).padStart(4)}` +
        (o.automatic > 0 ? `  (+${o.automatic} by default)` : ""),
    );
  }
  return lines.join("\n");
}
