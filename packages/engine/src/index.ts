/**
 * Simulation engine. Pure and deterministic: the same (initialState, decisions, seed,
 * engineVersion, model) always produces the same result. See ENGINE_SPEC.md §3.
 */

export { ENGINE_VERSION, EngineVersionError } from "./version";
export { createInitialState, step } from "./step";
export { deferAllPolicy, defaultOptionPolicy, replayRun, runGame } from "./replay";
export type { GameOutput, Policy } from "./replay";
export { createRng } from "./prng";
export type { Rng } from "./prng";
export { addDays, monthOf, weekPeriod } from "./period";
export { conditionMet, findDefinition, readConditionStat } from "./events";
export { TRACE_NOTE_KEYS } from "./notes";
export { METRIC_UNITS, HIDDEN_KEYS } from "./types";
export type * from "./types";
