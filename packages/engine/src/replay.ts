import { createInitialState, step } from "./step";
import type {
  DecisionInput,
  InitialConditions,
  ModelDefinition,
  RunRecord,
  SimState,
  StepResult,
} from "./types";
import { ENGINE_VERSION, EngineVersionError } from "./version";

/** Chooses decisions for the current state. Used by tests, bots, and the balance harness. */
export type Policy = (state: SimState) => DecisionInput[];

/** Never decides: events are deferred until they expire into their default option. */
export const deferAllPolicy: Policy = () => [];

/** Immediately chooses every active event's default ("do nothing") option. */
export const defaultOptionPolicy =
  (model: ModelDefinition): Policy =>
  (state) =>
    state.activeEvents.map((event) => {
      const def = model.events.find((e) => e.id === event.definitionId);
      if (!def) throw new Error(`Unknown event definition: ${event.definitionId}`);
      return { eventInstanceId: event.instanceId, optionId: def.defaultOptionId };
    });

export interface GameOutput {
  record: RunRecord;
  initialState: SimState;
  results: StepResult[];
  finalState: SimState;
}

/** Plays a game until it ends or `maxPeriods` steps have run. */
export function runGame(args: {
  initial: InitialConditions;
  seed: string;
  model: ModelDefinition;
  policy: Policy;
  maxPeriods?: number;
}): GameOutput {
  const { initial, seed, model, policy } = args;
  const initialState = createInitialState(initial, seed, model);
  const decisions: DecisionInput[][] = [];
  const results: StepResult[] = [];
  let state = initialState;
  const limit = args.maxPeriods ?? Number.POSITIVE_INFINITY;

  while (state.status === "running" && results.length < limit) {
    const chosen = policy(state);
    const result = step({ state, decisions: chosen, seed, engineVersion: ENGINE_VERSION, model });
    decisions.push(chosen);
    results.push(result);
    state = result.state;
  }

  return {
    record: { engineVersion: ENGINE_VERSION, seed, initial, decisions },
    initialState,
    results,
    finalState: state,
  };
}

/**
 * Rebuilds a run from its stored inputs (ENGINE_SPEC.md §3.2). The run must have been
 * recorded with this engine version; older versions need to be bundled to replay.
 */
export function replayRun(record: RunRecord, model: ModelDefinition): GameOutput {
  if (record.engineVersion !== ENGINE_VERSION) {
    throw new EngineVersionError(ENGINE_VERSION, record.engineVersion);
  }
  const initialState = createInitialState(record.initial, record.seed, model);
  const results: StepResult[] = [];
  let state = initialState;

  for (const decisions of record.decisions) {
    const result = step({
      state,
      decisions,
      seed: record.seed,
      engineVersion: record.engineVersion,
      model,
    });
    results.push(result);
    state = result.state;
  }

  return { record, initialState, results, finalState: state };
}
