/**
 * A tiny local event log for playtests (STAGE0_PLAN.md D5): no network, no accounts. Events
 * are appended to localStorage and capped; exportRun.ts builds the playtest export from them.
 *
 * Logging must never break the app, so every failure (private mode, full storage) is swallowed.
 */

const LOG_KEY = "groundup:log:v1";
const MAX_ENTRIES = 2000;

export type TrackName =
  | "run_started"
  | "event_viewed"
  | "decision_deferred"
  | "option_chosen"
  | "prediction_made"
  | "prediction_skipped"
  | "week_finished"
  | "reflect_chosen"
  | "explain_opened"
  | "run_ended"
  | "live_interest"
  | "session_started"
  | "session_ended"
  | "run_exported"
  | "run_shared"
  | "run_share_removed"
  | "rewound"
  | "insights_viewed"
  | "chart_table_opened"
  | "health_sheet_opened"
  | "money_table_opened"
  | "debrief_viewed";

export interface LogEntry {
  t: string;
  name: TrackName;
  /** One browser visit. Lets the export measure time at the screen and decisions per session. */
  session: string;
  /** The run the event belongs to (its start time), when there is one. */
  run?: string;
  data?: Record<string, unknown>;
}

const SESSION_ID = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
let currentRun: string | null = null;

/** Tags every later event with the run it belongs to (null when there is no run). */
export function setLogRun(id: string | null): void {
  currentRun = id;
}

export function readLog(): LogEntry[] {
  try {
    const raw = window.localStorage.getItem(LOG_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as LogEntry[]) : [];
  } catch {
    return [];
  }
}

export function track(name: TrackName, data?: Record<string, unknown>): void {
  try {
    const entries = readLog();
    entries.push({
      t: new Date().toISOString(),
      name,
      session: SESSION_ID,
      ...(currentRun ? { run: currentRun } : {}),
      ...(data ? { data } : {}),
    });
    window.localStorage.setItem(LOG_KEY, JSON.stringify(entries.slice(-MAX_ENTRIES)));
  } catch {
    // Logging is best-effort.
  }
}

export function clearLog(): void {
  try {
    window.localStorage.removeItem(LOG_KEY);
  } catch {
    // ignore
  }
}
