/**
 * Event coverage: how often each authored event is raised across many seeded games.
 *
 *   pnpm --filter @groundup/balance events [runsPerCombo] [coffee_shop|online_store]
 *
 * An early look at pacing before the full balance harness (M3).
 */
import { pathToFileURL } from "node:url";
import { defaultOptionPolicy, runGame } from "@groundup/engine";
import type { EventDefinition, ModelDefinition, Policy } from "@groundup/engine";
import { coffeeTarget, targetFor } from "./target";
import type { BalanceTarget } from "./target";

export interface Coverage {
  runs: number;
  completed: number;
  bankrupt: number;
  /** Runs in which each event was raised at least once. */
  runsWithEvent: Record<string, number>;
  /**
   * Runs that lasted long enough for each guaranteed event to be raised. A game that ends
   * in bankruptcy earlier never reaches the later guaranteed events.
   */
  eligibleRuns: Record<string, number>;
  /** Eligible runs in which a guaranteed event was NOT raised. Must always be zero. */
  missedGuaranteed: Record<string, number>;
  /** Average number of events raised per run. */
  averageEventsPerRun: number;
}

export function measureCoverage(args: {
  target?: BalanceTarget;
  model?: ModelDefinition;
  seedsPerCombo: number;
  policy?: Policy;
}): Coverage {
  const target = args.target ?? coffeeTarget;
  const model = args.model ?? target.model;
  const policy = args.policy ?? defaultOptionPolicy(model);
  const runsWithEvent: Record<string, number> = Object.fromEntries(
    model.events.map((e) => [e.id, 0]),
  );
  const eligibleRuns: Record<string, number> = {};
  const missedGuaranteed: Record<string, number> = {};
  let runs = 0;
  let completed = 0;
  let bankrupt = 0;
  let totalEvents = 0;

  for (const locationId of Object.keys(model.locations)) {
    for (const budget of target.budgets) {
      for (let i = 0; i < args.seedsPerCombo; i++) {
        const game = runGame({
          initial: target.initial(locationId, budget.startingCash),
          seed: `coverage-${locationId}-${budget.id}-${i}`,
          model,
          policy,
        });
        runs++;
        if (game.finalState.status === "complete") completed++;
        if (game.finalState.status === "bankrupt") bankrupt++;

        const raised = new Set<string>(game.initialState.activeEvents.map((e) => e.definitionId));
        let count = game.initialState.activeEvents.length;
        for (const result of game.results) {
          for (const event of result.newEvents) {
            raised.add(event.definitionId);
            count++;
          }
        }
        totalEvents += count;
        for (const event of model.events) {
          const at = event.guaranteedAt;
          if (at === undefined) continue;
          // An event for period `at` is raised by the step before it, if the run is still going.
          if (at === 0 || game.results.length >= at + 1) {
            eligibleRuns[event.id] = (eligibleRuns[event.id] ?? 0) + 1;
            if (!raised.has(event.id)) {
              missedGuaranteed[event.id] = (missedGuaranteed[event.id] ?? 0) + 1;
            }
          }
        }
        for (const id of raised) runsWithEvent[id] = (runsWithEvent[id] ?? 0) + 1;
      }
    }
  }
  return {
    runs,
    completed,
    bankrupt,
    runsWithEvent,
    eligibleRuns,
    missedGuaranteed,
    averageEventsPerRun: runs > 0 ? totalEvents / runs : 0,
  };
}

/** A copy of the model where only `event` exists and is always raised at period `raiseAt`. */
export function modelWithOnly(
  model: ModelDefinition,
  event: EventDefinition,
  raiseAt = 2,
): ModelDefinition {
  return {
    ...model,
    events: [{ ...event, preconditions: [], guaranteedAt: raiseAt, maxOccurrences: 1 }],
  };
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  const perCombo = Number(process.argv[2] ?? "40");
  const target = targetFor(process.argv[3] ?? "coffee_shop");
  const coverage = measureCoverage({ target, seedsPerCombo: perCombo });
  console.log(
    `${coverage.runs} runs (${coverage.completed} completed, ${coverage.bankrupt} bankrupt), ` +
      `${coverage.averageEventsPerRun.toFixed(1)} events raised per run on average\n`,
  );
  for (const event of target.model.events) {
    const n = coverage.runsWithEvent[event.id] ?? 0;
    const pct = ((100 * n) / coverage.runs).toFixed(0).padStart(3);
    const kind = event.guaranteedAt !== undefined ? `guaranteed @${event.guaranteedAt}` : "chance";
    console.log(`${event.id.padEnd(26)} ${pct}% of runs  (${kind})`);
  }
}
