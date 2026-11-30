/**
 * How often each finding shows across simulated runs.
 *
 * A finding that shows in nearly every run tells a player nothing, whatever it says, and one that
 * never shows is dead weight. So before any rule is trusted, count: in how many runs does it show,
 * from which week, for how long, and how often at its highest priority. Played with bots that do not
 * react to findings, on the same seeds every time (see playRuns).
 */
import type { MetricSnapshot } from "@groundup/engine";
import { HEURISTIC_IDS, MIN_WEEKS, runHeuristics } from "@groundup/metrics";
import type { HeuristicId } from "@groundup/metrics";
import { median } from "./stats";
import type { PlayedRun } from "./playRuns";

export type Shown = "high" | "medium" | "low" | null;

/** What each rule showed at the end of week 1, 2, …: `null` where it showed nothing or had not the weeks. */
export function sightings(snapshots: readonly MetricSnapshot[]): Record<HeuristicId, Shown[]> {
  const out = Object.fromEntries(HEURISTIC_IDS.map((id) => [id, [] as Shown[]])) as Record<
    HeuristicId,
    Shown[]
  >;
  snapshots.forEach((_, i) => {
    const found = runHeuristics(snapshots.slice(0, i + 1)).findings;
    for (const id of HEURISTIC_IDS) {
      out[id].push(found.find((f) => f.id === id)?.severity ?? null);
    }
  });
  return out;
}

export interface RuleSurvey {
  id: HeuristicId;
  runs: number;
  /** Runs long enough for the rule to run at all. */
  eligibleRuns: number;
  /** Of those, runs where it showed at least once, and where it showed at its highest level. */
  shownRuns: number;
  highRuns: number;
  /** Weeks where it showed, as a share of the weeks it could have. */
  weeksShown: number;
  weeksEligible: number;
  /** Median week of the first showing, over the runs it showed in. */
  medianFirstWeek: number | null;
  /** Median number of weeks it showed for, over the runs it showed in. */
  medianWeeksShown: number | null;
}

export function survey(runs: readonly PlayedRun[]): RuleSurvey[] {
  const seen = runs.map((r) => sightings(r.snapshots));
  return HEURISTIC_IDS.map((id) => {
    const min = MIN_WEEKS[id];
    const per = seen.map((s, i) => ({ weeks: s[id], length: runs[i]!.snapshots.length }));
    const eligible = per.filter((p) => p.length >= min);
    const shown = eligible.filter((p) => p.weeks.some((w) => w !== null));
    const top = id === "lost_sales" ? "medium" : "high";
    const firsts = shown.map((p) => p.weeks.findIndex((w) => w !== null) + 1);
    const counts = shown.map((p) => p.weeks.filter((w) => w !== null).length);
    return {
      id,
      runs: runs.length,
      eligibleRuns: eligible.length,
      shownRuns: shown.length,
      highRuns: eligible.filter((p) => p.weeks.includes(top)).length,
      weeksShown: per.reduce((n, p) => n + p.weeks.filter((w) => w !== null).length, 0),
      weeksEligible: per.reduce((n, p) => n + Math.max(0, p.length - min + 1), 0),
      medianFirstWeek: firsts.length === 0 ? null : median(firsts),
      medianWeeksShown: counts.length === 0 ? null : median(counts),
    };
  });
}

const pct = (a: number, b: number): string => (b === 0 ? "n/a" : `${Math.round((a / b) * 100)}%`);

export function describeSurvey(label: string, rows: readonly RuleSurvey[]): string {
  const lines = [`${label} (${rows[0]?.runs ?? 0} runs)`];
  for (const r of rows) {
    lines.push(
      `  ${r.id.padEnd(20)} shown in ${pct(r.shownRuns, r.eligibleRuns).padStart(4)} of runs, top level in ${pct(r.highRuns, r.eligibleRuns).padStart(4)}; ` +
        `${pct(r.weeksShown, r.weeksEligible).padStart(4)} of weeks; first week ${r.medianFirstWeek ?? "-"}, for ${r.medianWeeksShown ?? "-"} weeks`,
    );
  }
  return lines.join("\n");
}
