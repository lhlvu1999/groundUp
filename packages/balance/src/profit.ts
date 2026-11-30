/**
 * Profit paths: how long does a business take to turn a profit, and how much can decisions change that?
 *
 * Plays the same seeded games with the bots and with an "oracle": a player who tries every
 * option of every decision on a copy of the game and keeps the one that ends best. The oracle
 * knows the luck in advance, so it is an upper bound on what any real player could do, not a
 * realistic player. If even the oracle cannot reach a target, the target is out of reach by
 * decisions alone, and only the model (or the target) can change that.
 */
import { GOAL_COST_COVERAGE } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type {
  DecisionInput,
  GameOutput,
  InitialConditions,
  ModelDefinition,
  Policy,
  SimState,
} from "@groundup/engine";
import { breakEvenCoverage } from "@groundup/metrics";
import { median } from "./stats";
import { seedFor } from "./simulate";
import { strategies } from "./strategies";
import { coffeeTarget } from "./target";
import type { BalanceTarget } from "./target";

export interface ProfitPath {
  /** Profit per week, in cents. */
  weekly: number[];
  /** The first week (1-based) with a profit, or null if there never was one. */
  firstProfitWeek: number | null;
  /** Mean weekly profit over the last four weeks. */
  runRate: number;
  /** How close sales were to break-even sales over the last four weeks (1 = covered). Null if unknown. */
  coverage: number | null;
  /** Customers served in the last week. */
  customers: number;
  status: GameOutput["finalState"]["status"];
  finalCash: number;
}

export function profitPath(game: GameOutput): ProfitPath {
  const weekly = game.results.map((r) => r.snapshot.metrics.profit ?? 0);
  const first = weekly.findIndex((p) => p > 0);
  const last4 = weekly.slice(-4);
  return {
    weekly,
    firstProfitWeek: first >= 0 ? first + 1 : null,
    runRate: last4.length ? last4.reduce((a, b) => a + b, 0) / last4.length : 0,
    coverage: breakEvenCoverage(game.results.map((r) => r.snapshot)),
    customers: game.results[game.results.length - 1]?.snapshot.metrics.customers ?? 0,
    status: game.finalState.status,
    finalCash: game.finalState.cash,
  };
}

const defaultFor = (model: ModelDefinition, state: SimState, instanceId: string): DecisionInput => {
  const event = state.activeEvents.find((e) => e.instanceId === instanceId)!;
  const def = model.events.find((e) => e.id === event.definitionId)!;
  return { eventInstanceId: instanceId, optionId: def.defaultOptionId };
};

/** What the oracle is trying to maximise. */
export type Objective = (game: GameOutput) => number;

/** End of run: cash in hand plus twelve weeks of the final run-rate profit. */
export const scoreObjective: Objective = (game) => {
  const p = profitPath(game);
  return p.finalCash + 12 * p.runRate;
};
/** The profit being made at the end, whatever it cost to get there. */
export const runRateObjective: Objective = (game) => profitPath(game).runRate;
/** How close sales are to break-even sales at the end: the measure the player's goal uses. */
export const coverageObjective: Objective = (game) => profitPath(game).coverage ?? 0;

/**
 * Plays the game one decision at a time. For each active event it tries every option on a copy
 * of the game (earlier choices fixed, later events left to their defaults) and keeps the best.
 */
export function oracleGame(args: {
  initial: InitialConditions;
  seed: string;
  model?: ModelDefinition;
  objective?: Objective;
}): GameOutput {
  const model = args.model ?? coffeeTarget.model;
  const objective = args.objective ?? scoreObjective;
  const fixed: DecisionInput[][] = [];

  const play = (extra: (state: SimState, week: number) => DecisionInput[] | null): GameOutput => {
    let week = 0;
    const policy: Policy = (state) => {
      const w = week++;
      if (w < fixed.length) return fixed[w] as DecisionInput[];
      const chosen = extra(state, w);
      if (chosen) return chosen;
      return state.activeEvents.map((e) => defaultFor(model, state, e.instanceId));
    };
    return runGame({ initial: args.initial, seed: args.seed, model, policy });
  };

  const policy: Policy = (state) => {
    const week = fixed.length;
    const chosen: DecisionInput[] = [];
    for (const event of state.activeEvents) {
      const def = model.events.find((e) => e.id === event.definitionId)!;
      let best = def.defaultOptionId;
      let bestValue = -Infinity;
      for (const option of def.options) {
        const trial = play((s, w) => {
          if (w !== week) return null;
          return s.activeEvents.map((e) => {
            if (e.instanceId === event.instanceId) {
              return { eventInstanceId: e.instanceId, optionId: option.id };
            }
            const already = chosen.find((c) => c.eventInstanceId === e.instanceId);
            return already ?? defaultFor(model, s, e.instanceId);
          });
        });
        const value = objective(trial);
        if (value > bestValue) {
          bestValue = value;
          best = option.id;
        }
      }
      chosen.push({ eventInstanceId: event.instanceId, optionId: best });
    }
    fixed.push(chosen);
    return chosen;
  };

  return runGame({ initial: args.initial, seed: args.seed, model, policy });
}

// ─── Report ───────────────────────────────────────────────────────────────

export interface PlayerKind {
  id: string;
  label: string;
  play(initial: InitialConditions, seed: string): GameOutput;
}

export function playerKinds(options: {
  oracle: boolean;
  target?: BalanceTarget;
  model?: ModelDefinition;
}): PlayerKind[] {
  const target = options.target ?? coffeeTarget;
  const model = options.model ?? target.model;
  const kinds: PlayerKind[] = strategies.map((s) => ({
    id: s.id,
    label: s.label,
    play: (initial, seed) =>
      runGame({
        initial,
        seed,
        model,
        policy: (state) => s.choose(state, { model, seed, moneyScale: target.moneyScale }),
      }),
  }));
  if (options.oracle) {
    kinds.push({
      id: "oracle",
      label: "Best play, aiming at the goal (knows the luck)",
      play: (initial, seed) => oracleGame({ initial, seed, model, objective: coverageObjective }),
    });
  }
  return kinds;
}

/**
 * The share of typical (non-oracle) bots that reach the player's goal by week 12 at the Normal
 * budget, over every location. The goal is meant to be a real stretch: reachable by some
 * ordinary play, not by nearly all of it and not by almost none.
 */
export function typicalBotGoalShare(target: BalanceTarget, seeds: number): number {
  const rows = pathRows({
    target,
    seeds,
    oracle: false,
    budgetIds: ["normal"],
    prefix: "goalband",
  });
  const all = rows.flatMap((r) => r.coverages);
  return all.length ? all.filter((c) => c >= GOAL_COST_COVERAGE).length / all.length : 0;
}

export interface PathRow {
  player: string;
  location: string;
  budget: string;
  games: number;
  /** Share of games that made a profit in their final week. */
  profitableAtEnd: number;
  /** Share that reached the shown goal by the end. */
  reachedGoal: number;
  /** Median share of break-even sales reached by the end. */
  medianCoverage: number;
  /** Each game's coverage at the end, so any target can be tried afterwards. */
  coverages: number[];
  /** Median week of the first profitable week, among games that had one. */
  medianFirstProfitWeek: number | null;
  /** Share of games that ever had a profitable week. */
  everProfitable: number;
  medianRunRate: number;
  medianCustomers: number;
  bankrupt: number;
}

export function pathRows(args: {
  target?: BalanceTarget;
  seeds: number;
  budgetIds?: string[];
  oracle: boolean;
  prefix?: string;
  model?: ModelDefinition;
  /** The share of break-even sales that counts as reaching the goal (1 = fully covered). */
  goalCoverage?: number;
}): PathRow[] {
  const rows: PathRow[] = [];
  const target = args.target ?? coffeeTarget;
  const model = args.model ?? target.model;
  const kinds = playerKinds({ oracle: args.oracle, target, model });
  const chosenBudgets = target.budgets.filter(
    (b) => !args.budgetIds || args.budgetIds.includes(b.id),
  );
  for (const kind of kinds) {
    for (const location of Object.keys(model.locations)) {
      for (const budget of chosenBudgets) {
        const paths: ProfitPath[] = [];
        for (let i = 0; i < args.seeds; i++) {
          const seed = seedFor(args.prefix ?? "profit", location, budget.id, i);
          paths.push(profitPath(kind.play(target.initial(location, budget.startingCash), seed)));
        }
        const n = paths.length;
        const firsts = paths.map((p) => p.firstProfitWeek).filter((w): w is number => w !== null);
        rows.push({
          player: kind.id,
          location,
          budget: budget.id,
          games: n,
          profitableAtEnd: paths.filter((p) => p.runRate > 0).length / n,
          reachedGoal:
            paths.filter((p) => (p.coverage ?? 0) >= (args.goalCoverage ?? GOAL_COST_COVERAGE))
              .length / n,
          medianCoverage: median(paths.map((p) => p.coverage ?? 0)),
          coverages: paths.map((p) => p.coverage ?? 0),
          medianFirstProfitWeek: firsts.length ? median(firsts) : null,
          everProfitable: firsts.length / n,
          medianRunRate: median(paths.map((p) => p.runRate)),
          medianCustomers: median(paths.map((p) => p.customers)),
          bankrupt: paths.filter((p) => p.status === "bankrupt").length / n,
        });
      }
    }
  }
  return rows;
}
