import { resolveModel } from "@groundup/content";
import { ENGINE_VERSION } from "@groundup/engine";
import type { SavedRun } from "./game";

/**
 * Saving and loading the run in localStorage (STAGE0_PLAN.md D2, D3).
 *
 * Storage can be missing, full, blocked (private windows) or tampered with, and none of those
 * may crash the app: loading reports a problem instead of throwing, and saving reports
 * whether it worked so the UI can say so.
 */

export const RUN_KEY = "groundup:run:v1";
const INTEREST_KEY = "groundup:live-interest:v1";

export type LoadProblem = "unreadable" | "old_engine" | "old_rules";

export interface LoadResult {
  run: SavedRun | null;
  problem: LoadProblem | null;
}

const isObject = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);

/** Weeks of decisions, as in a record: each decision names an event and an option. */
function isDecisions(weeks: unknown): boolean {
  return (
    Array.isArray(weeks) &&
    weeks.every(
      (week) =>
        Array.isArray(week) &&
        week.every(
          (d) =>
            isObject(d) && typeof d.eventInstanceId === "string" && typeof d.optionId === "string",
        ),
    )
  );
}

function isPaths(x: unknown): boolean {
  return (
    Array.isArray(x) &&
    x.length <= 10 &&
    x.every(
      (p) =>
        isObject(p) &&
        isDecisions(p.decisions) &&
        typeof p.rewoundTo === "number" &&
        Number.isInteger(p.rewoundTo) &&
        p.rewoundTo >= 1,
    )
  );
}

/** A structural check, so a damaged save is rejected instead of crashing the replay. */
export function isSavedRun(x: unknown): x is SavedRun {
  if (!isObject(x) || x.version !== 1) return false;
  const record = x.record;
  if (!isObject(record)) return false;
  if (typeof record.engineVersion !== "string" || typeof record.seed !== "string") return false;
  if (record.modelHash !== undefined && typeof record.modelHash !== "string") return false;
  if (!isObject(record.initial)) return false;
  if (!Array.isArray(record.decisions)) return false;
  for (const week of record.decisions) {
    if (!Array.isArray(week)) return false;
    for (const d of week) {
      if (!isObject(d) || typeof d.eventInstanceId !== "string" || typeof d.optionId !== "string") {
        return false;
      }
    }
  }
  return (
    Array.isArray(x.staged) &&
    Array.isArray(x.deferred) &&
    isObject(x.reflections) &&
    typeof x.startedAt === "string" &&
    typeof x.savedAt === "string" &&
    (x.rewinds === undefined ||
      (typeof x.rewinds === "number" && Number.isInteger(x.rewinds) && x.rewinds >= 0)) &&
    (x.paths === undefined || isPaths(x.paths))
  );
}

export function loadRun(): LoadResult {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(RUN_KEY);
  } catch {
    return { run: null, problem: null };
  }
  if (raw === null) return { run: null, problem: null };

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { run: null, problem: "unreadable" };
  }
  if (!isSavedRun(parsed)) return { run: null, problem: "unreadable" };
  // A run can only be replayed by the engine version that played it (ENGINE_SPEC.md §3.3).
  if (parsed.record.engineVersion !== ENGINE_VERSION) return { run: null, problem: "old_engine" };
  // And only under the rules it was played on: kept ones replay exactly, a lost one cannot.
  const rules = resolveModel(
    parsed.record.initial.businessType ?? "coffee_shop",
    parsed.record.modelHash,
  );
  if (rules.status === "unavailable") return { run: null, problem: "old_rules" };
  return { run: parsed, problem: null };
}

export function saveRun(run: SavedRun): boolean {
  try {
    window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
    return true;
  } catch {
    return false;
  }
}

export function clearRun(): void {
  try {
    window.localStorage.removeItem(RUN_KEY);
  } catch {
    // ignore
  }
}

/** Live Business Mode is not built yet; this records only that someone asked, on this device. */
export function recordLiveInterest(): void {
  try {
    window.localStorage.setItem(INTEREST_KEY, new Date().toISOString());
  } catch {
    // ignore
  }
}

export function hasLiveInterest(): boolean {
  try {
    return window.localStorage.getItem(INTEREST_KEY) !== null;
  } catch {
    return false;
  }
}
