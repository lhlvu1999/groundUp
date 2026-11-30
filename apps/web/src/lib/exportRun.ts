import { CONTENT_VERSION } from "@groundup/content";
import { ENGINE_VERSION } from "@groundup/engine";
import {
  EXPORT_FORMAT,
  EXPORT_FORMAT_VERSION,
  computeHealth,
  runHeuristics,
} from "@groundup/metrics";
import type { ExportedDecision, ExportedWeek, RunExport } from "@groundup/metrics";
import type { LogEntry } from "./analytics";
import { deriveView } from "./game";
import type { SavedRun } from "./game";
import { judgePrediction } from "./judge";

/**
 * The playtest export (STAGE0_PLAN.md D5): one JSON file per playtester.
 *
 * Everything that describes the run is rebuilt by replaying the saved record, not read from
 * the event log, so it is exact and cannot be lost when the log is trimmed. The log adds only
 * what replay cannot know: how many sessions, how long, which "explain" buttons were tapped and
 * which screens were opened (with the findings on the Insights page at the time).
 *
 * Pure: the caller passes the clock and the log, so this is tested directly.
 */

const REFLECT_LABEL: Record<string, string> = {
  nothing: "nothing",
  smaller: "smaller change",
  wait_longer: "wait longer",
  different: "different option",
  unsure: "not sure",
};

export function buildRunExport(args: {
  save: SavedRun | null;
  log: readonly LogEntry[];
  participant: string;
  now: string;
}): RunExport {
  const { save, log, participant, now } = args;

  let view: ReturnType<typeof deriveView> | null = null;
  if (save) {
    try {
      view = deriveView(save);
    } catch {
      view = null; // A save that cannot be replayed is exported as "no run", with the log.
    }
  }

  const weeks: ExportedWeek[] = [];
  const decisions: ExportedDecision[] = [];
  if (view) {
    view.results.forEach((result, i) => {
      const m = result.snapshot.metrics;
      weeks.push({
        week: result.period.index + 1,
        cash: m.cash ?? 0,
        customers: m.customers ?? 0,
        revenue: m.revenue ?? 0,
        profit: m.profit ?? 0,
        health: computeHealth(view.snapshots.slice(0, i + 1)).overall.score,
        // What the player could have been told that week. Rebuilt from the figures, like the rest.
        findings: runHeuristics(view.snapshots.slice(0, i + 1)).findings.map((f) => ({
          id: f.id,
          severity: f.severity,
        })),
      });
      for (const applied of result.applied) {
        const judgement = judgePrediction({
          prediction: applied.prediction,
          result,
          decisionSourceId: `${applied.definitionId}:${applied.optionId}`,
        });
        const reflection = view.save.reflections[applied.eventInstanceId];
        decisions.push({
          week: result.period.index + 1,
          event: applied.definitionId,
          option: applied.optionId,
          automatic: applied.automatic,
          predictedProfit: applied.prediction?.profit ?? null,
          predictedCustomers: applied.prediction?.customers ?? null,
          actualProfit: judgement.profit?.actual ?? null,
          actualCustomers: judgement.customers?.actual ?? null,
          verdict: judgement.verdict,
          reflection: reflection ? (REFLECT_LABEL[reflection] ?? reflection) : null,
        });
      }
    });
  }

  const startedAt = save?.startedAt;
  const sessionsOfThisRun = new Set(
    log.filter((e) => startedAt && e.run === startedAt).map((e) => e.session),
  );
  return {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: now,
    participant: participant.trim(),
    versions: {
      engine: ENGINE_VERSION,
      content: CONTENT_VERSION,
      ...(save?.record.modelHash ? { model: save.record.modelHash } : {}),
    },
    run:
      view && save
        ? {
            seed: save.record.seed,
            startedAt: save.startedAt,
            status: view.status,
            weeksPlayed: view.results.length,
            runLengthWeeks: view.model.params.runLengthWeeks,
            location: save.record.initial.locationId,
            startingCash: save.record.initial.startingCash,
          }
        : null,
    weeks,
    decisions,
    record: save?.record ?? null,
    // Events from other runs on this device are left out. An entry with no run (a session
    // starting before a business was opened) is kept only if its session went on to play
    // this run, so earlier unrelated visits do not inflate sessions and time at the screen.
    log: log
      .filter((e) => !startedAt || (e.run ? e.run === startedAt : sessionsOfThisRun.has(e.session)))
      .map(({ t, name, session, run, data }) => ({
        t,
        name,
        session,
        ...(run ? { run } : {}),
        ...(data ? { data } : {}),
      })),
  };
}

/** "groundup-P03-2026-01-05.json" */
export function exportFileName(participant: string, now: string): string {
  const label = participant.trim().replace(/[^A-Za-z0-9_-]+/g, "-") || "run";
  return `groundup-${label}-${now.slice(0, 10)}.json`;
}
