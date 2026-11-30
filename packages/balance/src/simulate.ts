/**
 * Monte Carlo runner: plays many seeded games per strategy, location and budget.
 *
 * Seeds are shared across strategies (same location, budget and seed index), so
 * strategies are compared on identical luck. Only decisions differ.
 */
import type { BudgetOption } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type { GameOutput, ModelDefinition, RunStatus } from "@groundup/engine";
import { coffeeTarget } from "./target";
import type { BalanceTarget } from "./target";
import { mean } from "./stats";
import { strategies as allStrategies } from "./strategies";
import type { Strategy } from "./strategies";

/** Weeks of trailing run-rate profit counted as ongoing value in the score. */
export const RUN_RATE_WEEKS = 12;
const TRAILING_WEEKS = 4;

export interface RunSummary {
  strategy: string;
  location: string;
  budget: BudgetOption["id"];
  seedIndex: number;
  status: RunStatus;
  weeks: number;
  startingCash: number;
  finalCash: number;
  minCash: number;
  /** Mean weekly profit over the last four weeks played (cents). */
  runRate: number;
  /** finalCash + 12 weeks of run-rate profit (cents). The single outcome used to compare plays. */
  score: number;
  avgWait: number;
  maxCustomers: number;
  /** One entry per decision made (automatic expiries are not included). */
  choices: { event: string; option: string }[];
  eventsRaised: number;
}

export interface RunPlan {
  /** Which business to play. Default: the coffee shop. */
  target?: BalanceTarget;
  model?: ModelDefinition;
  strategies?: readonly Strategy[];
  locations?: readonly string[];
  budgets?: readonly BudgetOption[];
  seedsPerCombo: number;
  /** Prefix that keeps seed sets for different analyses independent. */
  seedPrefix?: string;
}

export function seedFor(prefix: string, location: string, budget: string, index: number): string {
  return `${prefix}-${location}-${budget}-${index}`;
}

/** Key shared by every strategy's run of the same scenario. */
export const scenarioKey = (r: Pick<RunSummary, "location" | "budget" | "seedIndex">): string =>
  `${r.location}|${r.budget}|${r.seedIndex}`;

/** Turns a finished game into the summary used for scoring and reporting. */
export function summarizeGame(args: {
  game: GameOutput;
  strategy: string;
  location: string;
  budget: BudgetOption;
  seedIndex: number;
}): RunSummary {
  const { game, strategy, location, budget, seedIndex } = args;
  const metrics = game.results.map((r) => r.snapshot.metrics);
  const lastFew = metrics.slice(-TRAILING_WEEKS);
  const runRate = mean(lastFew.map((m) => m.profit ?? 0));
  const finalCash = game.finalState.cash;
  const choices = game.results.flatMap((r) =>
    r.applied
      .filter((d) => !d.automatic)
      .map((d) => ({ event: d.definitionId, option: d.optionId })),
  );

  return {
    strategy,
    location,
    budget: budget.id,
    seedIndex,
    status: game.finalState.status,
    weeks: game.results.length,
    startingCash: budget.startingCash,
    finalCash,
    minCash: Math.min(budget.startingCash, ...metrics.map((m) => m.cash ?? 0)),
    runRate,
    score: finalCash + RUN_RATE_WEEKS * runRate,
    avgWait: mean(metrics.map((m) => m.waitMinutes ?? 0)),
    maxCustomers: Math.max(0, ...metrics.map((m) => m.customers ?? 0)),
    choices,
    eventsRaised:
      game.initialState.activeEvents.length +
      game.results.reduce((acc, r) => acc + r.newEvents.length, 0),
  };
}

export function playOne(args: {
  target?: BalanceTarget;
  model: ModelDefinition;
  strategy: Strategy;
  location: string;
  budget: BudgetOption;
  seedIndex: number;
  seed: string;
}): RunSummary {
  const { model, strategy, location, budget, seedIndex, seed } = args;
  const target = args.target ?? coffeeTarget;
  const game = runGame({
    initial: target.initial(location, budget.startingCash),
    seed,
    model,
    policy: (state) => strategy.choose(state, { model, seed, moneyScale: target.moneyScale }),
  });
  return summarizeGame({ game, strategy: strategy.id, location, budget, seedIndex });
}

export function runMonteCarlo(plan: RunPlan): RunSummary[] {
  const target = plan.target ?? coffeeTarget;
  const model = plan.model ?? target.model;
  const strategyList = plan.strategies ?? allStrategies;
  const locationList = plan.locations ?? Object.keys(model.locations);
  const budgetList = plan.budgets ?? target.budgets;
  const prefix = plan.seedPrefix ?? "bal";
  const runs: RunSummary[] = [];

  for (const location of locationList) {
    for (const budget of budgetList) {
      for (let i = 0; i < plan.seedsPerCombo; i++) {
        const seed = seedFor(prefix, location, budget.id, i);
        for (const strategy of strategyList) {
          runs.push(playOne({ target, model, strategy, location, budget, seedIndex: i, seed }));
        }
      }
    }
  }
  return runs;
}
