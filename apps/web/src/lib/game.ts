import { ENGINE_VERSION, replayRun, step } from "@groundup/engine";
import type {
  DecisionInput,
  InitialConditions,
  ModelDefinition,
  RunRecord,
  RunStatus,
  SimEvent,
  SimState,
  StepResult,
} from "@groundup/engine";
import { currentFingerprint, resolveModel } from "@groundup/content";
import type { ModelStatus } from "@groundup/content";
import { computeHealth } from "@groundup/metrics";
import type { HealthReport } from "@groundup/metrics";
import type { MetricSnapshot } from "@groundup/engine";
import { profileFor } from "./business";
import type { BusinessProfile } from "./business";

/**
 * The game as pure functions (STAGE0_PLAN.md D2).
 *
 * A saved run is the engine's own replayable record (starting conditions, seed, engine
 * version, and every week's decisions) plus the small amount of screen state that belongs
 * to the current week. The simulation state is never stored: it is rebuilt by replaying the
 * record, which is what makes save and resume exact, and what makes a run shareable later.
 *
 * Nothing here touches React, storage or the clock, so all of it is unit-tested directly.
 */

export type ReflectChoice = "nothing" | "smaller" | "wait_longer" | "different" | "unsure";

export const REFLECT_CHOICES: readonly { value: ReflectChoice; label: string }[] = [
  { value: "nothing", label: "Nothing" },
  { value: "smaller", label: "A smaller change" },
  { value: "wait_longer", label: "Wait longer" },
  { value: "different", label: "A different option" },
  { value: "unsure", label: "Not sure" },
];

export interface SavedRun {
  version: 1;
  record: RunRecord;
  /** Decisions made this week, not yet applied. Applied together by finishWeek. */
  staged: DecisionInput[];
  /** Events the player chose to decide later this week. Reset every week. */
  deferred: string[];
  /** What the player said they would do differently, by event instance id. */
  reflections: Record<string, ReflectChoice>;
  startedAt: string;
  savedAt: string;
  /**
   * How many times the player has gone back to an earlier week in this run. Absent (0) for a run
   * played straight through. A run with rewinds is practice with hindsight, so it is not offered
   * for sharing.
   */
  rewinds?: number;
  /**
   * The earlier times through the same game, oldest first, so the debrief can compare them with
   * this one. Each is the decisions of that attempt and the week the player went back to.
   * Only the last few are kept.
   */
  paths?: { decisions: DecisionInput[][]; rewoundTo: number }[];
}

/** How many earlier attempts a rewound run remembers. */
export const MAX_KEPT_PATHS = 3;

export interface StagedEntry {
  event: SimEvent;
  decision: DecisionInput;
}

export interface GameView {
  save: SavedRun;
  /** Which business this run is, with its wording. */
  profile: BusinessProfile;
  /** The rules this run is played under: the ones it started on, which may be an earlier release. */
  model: ModelDefinition;
  /** Whether those are the rules in use now, an earlier release that is kept, or from before runs were stamped. */
  modelStatus: Exclude<ModelStatus, "unavailable">;
  initialState: SimState;
  /** State after the last completed week. */
  state: SimState;
  results: StepResult[];
  /** The week being played, counting from 1. After the run ends, the last week played. */
  week: number;
  status: RunStatus;
  /** The most recently simulated week, or null before the first. */
  lastResult: StepResult | null;
  /** Events that need a decision and have been neither staged nor deferred. */
  undecided: SimEvent[];
  /** Events the player chose to decide later this week. */
  deferred: SimEvent[];
  /** Decisions made this week, in the order they were made. */
  stagedEntries: StagedEntry[];
  snapshots: MetricSnapshot[];
  health: HealthReport;
}

const nowIso = (): string => new Date().toISOString();

export function createRun(args: {
  initial: InitialConditions;
  seed: string;
  now?: string;
}): SavedRun {
  const now = args.now ?? nowIso();
  return {
    version: 1,
    record: {
      engineVersion: ENGINE_VERSION,
      // Pinned to the rules it starts on, so a later change to them cannot change this run.
      modelHash: currentFingerprint(args.initial.businessType ?? "coffee_shop"),
      seed: args.seed,
      initial: args.initial,
      decisions: [],
    },
    staged: [],
    deferred: [],
    reflections: {},
    startedAt: now,
    savedAt: now,
  };
}

/** Rebuilds everything the screens need from a saved run. Throws if the record is invalid. */
export function deriveView(save: SavedRun, modelOverride?: ModelDefinition): GameView {
  // The run says which business it is; saves from before there was a choice are coffee shops.
  const profile = profileFor(save.record.initial.businessType);
  // The run is replayed under the rules it was played on, not whatever is in use now.
  const resolved = resolveModel(profile.id, save.record.modelHash);
  const model = modelOverride ?? resolved.model;
  if (!model) {
    throw new Error("This run was played on a version of the game's rules that is no longer kept.");
  }
  const game = replayRun(save.record, model);
  const state = game.finalState;
  const active = state.activeEvents;
  const activeIds = new Set(active.map((e) => e.instanceId));

  // Screen state may refer to events that no longer exist (after a week passes). Ignore those.
  const staged = save.staged.filter((d) => activeIds.has(d.eventInstanceId));
  const stagedIds = new Set(staged.map((d) => d.eventInstanceId));
  const deferredIds = new Set(
    save.deferred.filter((id) => activeIds.has(id) && !stagedIds.has(id)),
  );
  const byId = new Map(active.map((e) => [e.instanceId, e]));

  const snapshots = game.results.map((r) => r.snapshot);
  const lastResult = game.results[game.results.length - 1] ?? null;

  return {
    save,
    profile,
    model,
    modelStatus: resolved.status === "unavailable" ? "current" : resolved.status,
    initialState: game.initialState,
    state,
    results: game.results,
    week: state.status === "running" ? state.periodIndex + 1 : Math.max(1, state.periodIndex),
    status: state.status,
    lastResult,
    undecided: active.filter((e) => !stagedIds.has(e.instanceId) && !deferredIds.has(e.instanceId)),
    deferred: active.filter((e) => deferredIds.has(e.instanceId)),
    stagedEntries: staged.flatMap((decision) => {
      const event = byId.get(decision.eventInstanceId);
      return event ? [{ event, decision }] : [];
    }),
    snapshots,
    health: computeHealth(snapshots),
  };
}

const stamp = (now?: string): string => now ?? nowIso();

/** Records a decision for this week, replacing an earlier one for the same event. */
export function stageDecision(save: SavedRun, decision: DecisionInput, now?: string): SavedRun {
  return {
    ...save,
    staged: [
      ...save.staged.filter((d) => d.eventInstanceId !== decision.eventInstanceId),
      decision,
    ],
    deferred: save.deferred.filter((id) => id !== decision.eventInstanceId),
    savedAt: stamp(now),
  };
}

/** Takes a decision back so it can be changed. The event returns to the undecided list. */
export function unstageDecision(save: SavedRun, instanceId: string, now?: string): SavedRun {
  return {
    ...save,
    staged: save.staged.filter((d) => d.eventInstanceId !== instanceId),
    savedAt: stamp(now),
  };
}

export function deferEvent(save: SavedRun, instanceId: string, now?: string): SavedRun {
  return {
    ...save,
    staged: save.staged.filter((d) => d.eventInstanceId !== instanceId),
    deferred: save.deferred.includes(instanceId) ? save.deferred : [...save.deferred, instanceId],
    savedAt: stamp(now),
  };
}

export function undeferEvent(save: SavedRun, instanceId: string, now?: string): SavedRun {
  return {
    ...save,
    deferred: save.deferred.filter((id) => id !== instanceId),
    savedAt: stamp(now),
  };
}

export function setReflection(
  save: SavedRun,
  instanceId: string,
  choice: ReflectChoice,
  now?: string,
): SavedRun {
  return {
    ...save,
    reflections: { ...save.reflections, [instanceId]: choice },
    savedAt: stamp(now),
  };
}

/**
 * Applies this week's decisions and simulates the week. Returns the new saved run (its
 * record gains one week of decisions; staged and deferred reset). The simulation is run once
 * here to validate the decisions, so an invalid one throws before anything is saved.
 */
export function finishWeek(
  save: SavedRun,
  modelOverride?: ModelDefinition,
  now?: string,
): SavedRun {
  const view = deriveView(save, modelOverride);
  const model = view.model;
  if (view.status !== "running") {
    throw new Error(`The run has ended (${view.status}); no more weeks can be played`);
  }
  const decisions = view.stagedEntries.map((entry) => entry.decision);
  step({
    state: view.state,
    decisions,
    seed: save.record.seed,
    engineVersion: save.record.engineVersion,
    model,
  });
  return {
    ...save,
    record: { ...save.record, decisions: [...save.record.decisions, decisions] },
    staged: [],
    deferred: [],
    savedAt: stamp(now),
  };
}

/**
 * Goes back to the start of `week` (1 is the very beginning) and carries on from there. The
 * seed is kept, so the luck is the same: the same events come at the same times, and only what the
 * player does differently changes what happens. That is what makes it a way to learn, and why a run
 * with rewinds is not offered for sharing.
 *
 * Because a run is its record, this is just the record cut short: the weeks played before `week`
 * stay exactly as they were. The decisions made in the weeks that are undone (and any reflections on
 * them) are dropped. Works on a finished run, including one that ran out of cash.
 */
export function rewindTo(save: SavedRun, week: number, now?: string): SavedRun {
  const played = save.record.decisions.length;
  if (!Number.isInteger(week) || week < 1 || week > played) {
    throw new Error(`Cannot go back to week ${week}: weeks 1 to ${played} have been played`);
  }
  const undone = new Set(
    save.record.decisions
      .slice(week - 1)
      .flatMap((decisions) => decisions.map((d) => d.eventInstanceId)),
  );
  return {
    ...save,
    record: { ...save.record, decisions: save.record.decisions.slice(0, week - 1) },
    staged: [],
    deferred: [],
    reflections: Object.fromEntries(
      Object.entries(save.reflections).filter(([instanceId]) => !undone.has(instanceId)),
    ),
    rewinds: (save.rewinds ?? 0) + 1,
    paths: [...(save.paths ?? []), { decisions: save.record.decisions, rewoundTo: week }].slice(
      -MAX_KEPT_PATHS,
    ),
    savedAt: stamp(now),
  };
}

/** Whether an event can still be put off. If not, it resolves to its default this week. */
export function canDefer(event: SimEvent, state: SimState): boolean {
  return event.expiresAt > state.periodIndex;
}
