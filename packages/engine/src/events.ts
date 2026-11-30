import type {
  Condition,
  EventDefinition,
  ModelDefinition,
  SimEvent,
  SimState,
  ConditionStat,
} from "./types";
import { createRng } from "./prng";
import { clamp } from "./effects";
import { weekPeriod } from "./period";

/** Reads a value a condition can test. Weekly outcomes read as 0 before the first week. */
export function readConditionStat(state: SimState, stat: ConditionStat): number {
  switch (stat) {
    case "periodIndex":
      return state.periodIndex;
    case "cash":
      return state.cash;
    case "utilization":
      return state.last?.utilization ?? 0;
    case "waitMinutes":
      return state.last?.waitMinutes ?? 0;
    case "customers":
      return state.last?.customers ?? 0;
    case "profit":
      return state.last?.profit ?? 0;
    default:
      // A lever the model does not have (shipping cost on a coffee shop) reads as zero.
      return state.stats[stat] ?? 0;
  }
}

export function conditionMet(state: SimState, condition: Condition): boolean {
  const actual = readConditionStat(state, condition.stat);
  switch (condition.op) {
    case ">":
      return actual > condition.value;
    case ">=":
      return actual >= condition.value;
    case "<":
      return actual < condition.value;
    case "<=":
      return actual <= condition.value;
    case "==":
      return actual === condition.value;
  }
}

export function instanceIdFor(definitionId: string, raisedAt: number): string {
  return `${definitionId}#${raisedAt}`;
}

export function findDefinition(model: ModelDefinition, definitionId: string): EventDefinition {
  const def = model.events.find((e) => e.id === definitionId);
  if (!def) {
    throw new Error(`Unknown event definition: ${definitionId}`);
  }
  return def;
}

/**
 * Samples events to present at the start of `state.periodIndex`.
 *
 * Probability = base x state-dependent modifiers (ENGINE_SPEC.md §3.5; PRODUCT_SPEC.md §6).
 * Every definition draws from its own stream, so adding an event never shifts the
 * randomness other events see. Guaranteed events are raised first and ignore the
 * per-period cap.
 */
export function sampleNewEvents(state: SimState, model: ModelDefinition, seed: string): SimEvent[] {
  const t = state.periodIndex;
  const period = weekPeriod(state.startDate, t);
  const { maxNewPerPeriod, maxActive } = model.params.events;

  const guaranteed: SimEvent[] = [];
  const sampled: SimEvent[] = [];

  for (const def of model.events) {
    const rng = createRng(seed, period.id, `event:${def.id}`);
    // Always consume one draw so the stream position never depends on the checks below.
    const roll = rng.next();

    const history = state.eventHistory[def.id];
    if (history && history.count >= def.maxOccurrences) continue;
    if (history && t - history.lastRaisedAt < def.cooldownPeriods) continue;
    if (state.activeEvents.some((e) => e.definitionId === def.id)) continue;
    if (!def.preconditions.every((c) => conditionMet(state, c))) continue;

    const forced = def.guaranteedAt === t;
    let probability = def.baseProbability;
    for (const modifier of def.modifiers) {
      if (conditionMet(state, modifier.when)) probability *= modifier.multiplier;
    }
    probability = clamp(probability, 0, 0.95);

    if (!forced && !(roll < probability)) continue;

    const event: SimEvent = {
      instanceId: instanceIdFor(def.id, t),
      definitionId: def.id,
      definitionVersion: def.version,
      raisedAt: t,
      expiresAt: t + def.expiresAfter,
      onRaiseApplied: false,
    };
    (forced ? guaranteed : sampled).push(event);
  }

  const result = [...guaranteed];
  let newCount = 0;
  for (const event of sampled) {
    if (newCount >= maxNewPerPeriod) break;
    if (state.activeEvents.length + result.length >= maxActive) break;
    result.push(event);
    newCount++;
  }
  return result;
}

/** Records raised events in history. */
export function recordRaised(state: SimState, events: SimEvent[]): void {
  for (const event of events) {
    const previous = state.eventHistory[event.definitionId];
    state.eventHistory[event.definitionId] = {
      count: (previous?.count ?? 0) + 1,
      lastRaisedAt: event.raisedAt,
    };
  }
}
