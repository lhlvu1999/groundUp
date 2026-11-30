import type { ExportedDecision, ExportedWeek, RunExport } from "./playtest";

/**
 * Sharing a run (opt-in) with the run database.
 *
 * The shape of what is sent, and the rule that nothing identifying goes with it. Pure, so the
 * app and the server use the same definitions and the same redaction.
 */

/** Change this whenever the wording of what players agree to changes. */
export const SHARE_CONSENT_VERSION = "2026-11-v1";

/** What a simulation upload carries: the same file a facilitator exports, made anonymous. */
export interface SimulationSubmission {
  /** Random, made in the browser. Sending the same run twice stores it once. */
  clientRunId: string;
  consentVersion: string;
  mode: "simulation";
  export: RunExport;
}

/**
 * A real business's weekly figures. Provisional: Live Business Mode has no model yet, so this
 * is deliberately small and carries only ids and numbers, never typed text.
 */
export interface LiveSubmission {
  clientRunId: string;
  consentVersion: string;
  mode: "live";
  live: {
    category: string;
    weeks: ExportedWeek[];
    decisions: ExportedDecision[];
  };
}

export type RunSubmission = SimulationSubmission | LiveSubmission;

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/**
 * Removes what could identify a person from an export before it is sent: the facilitator label
 * and the business name the player typed (it is inside the replayable record). The run
 * replays the same without them.
 */
export function redactForSharing(data: RunExport): RunExport {
  let record = data.record;
  if (isObject(record) && isObject(record.initial)) {
    record = { ...record, initial: { ...record.initial, businessName: "" } };
  }
  return { ...data, participant: "", record };
}
