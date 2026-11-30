/**
 * Scripted bot strategies (ENGINE_SPEC.md §9.3).
 *
 * Bots never see "right answers". Each one scores an event's options by the estimated
 * impact of their effects (the same estimate the content lint uses) with a different
 * attitude to money and growth, then picks the best-scoring option. That keeps the bots
 * independent of how any particular event is authored.
 */
import { estimateImpact } from "@groundup/content";
import type { ImpactDim, ImpactVector } from "@groundup/content";
import { createRng } from "@groundup/engine";
import type { DecisionInput, EventDefinition, ModelDefinition, SimState } from "@groundup/engine";

export type StrategyId = "do_nothing" | "cheap" | "growth" | "balanced" | "random";

export interface StrategyContext {
  model: ModelDefinition;
  seed: string;
  /** How small this business's money amounts are next to the coffee shop's. Default 1. */
  moneyScale?: number;
}

export interface Strategy {
  id: StrategyId;
  label: string;
  /** What kind of player this stands in for. */
  description: string;
  choose(state: SimState, ctx: StrategyContext): DecisionInput[];
}

/** Rough size of a meaningful change on each dimension; used to compare unlike units. */
const SCALE: Record<ImpactDim, number> = {
  profit: 100_000, // $1,000 over the run
  cashNow: 50_000, // $500 now
  demand: 20,
  capacity: 10,
  reputation: 3,
  loyalty: 3,
  morale: 3,
  awareness: 3,
};

const GROWTH_DIMS: readonly ImpactDim[] = [
  "demand",
  "capacity",
  "reputation",
  "loyalty",
  "awareness",
  "morale",
];

const ALL_DIMS: readonly ImpactDim[] = [
  "profit",
  "cashNow",
  "demand",
  "capacity",
  "reputation",
  "loyalty",
  "morale",
  "awareness",
];

type Scorer = (impact: ImpactVector) => number;

/** Dimensions measured in money, whose "meaningful amount" scales with the business. */
const MONEY_DIMS: readonly ImpactDim[] = ["profit", "cashNow"];

function scaled(dim: ImpactDim, moneyScale: number): number {
  return MONEY_DIMS.includes(dim) ? SCALE[dim] * moneyScale : SCALE[dim];
}

const impactCache = new WeakMap<ModelDefinition, Map<string, ImpactVector>>();

function impactsFor(model: ModelDefinition, event: EventDefinition): Map<string, ImpactVector> {
  let perModel = impactCache.get(model);
  if (!perModel) {
    perModel = new Map();
    impactCache.set(model, perModel);
  }
  for (const option of event.options) {
    const key = `${event.id}/${option.id}`;
    if (!perModel.has(key)) perModel.set(key, estimateImpact(option.effects, model.params));
  }
  return perModel;
}

/** Picks the option with the highest score; the first listed option wins ties. */
function pickBest(model: ModelDefinition, event: EventDefinition, score: Scorer): string {
  const impacts = impactsFor(model, event);
  let bestId = event.options[0]?.id ?? event.defaultOptionId;
  let best = Number.NEGATIVE_INFINITY;
  for (const option of event.options) {
    const impact = impacts.get(`${event.id}/${option.id}`);
    if (!impact) continue;
    const value = score(impact);
    if (value > best + 1e-9) {
      best = value;
      bestId = option.id;
    }
  }
  return bestId;
}

function decideAll(
  state: SimState,
  ctx: StrategyContext,
  chooseFor: (event: EventDefinition, instanceId: string, periodIndex: number) => string,
): DecisionInput[] {
  return state.activeEvents.map((active) => {
    const def = ctx.model.events.find((e) => e.id === active.definitionId);
    if (!def) throw new Error(`Unknown event definition: ${active.definitionId}`);
    return {
      eventInstanceId: active.instanceId,
      optionId: chooseFor(def, active.instanceId, state.periodIndex),
    };
  });
}

const weighted =
  (weights: Partial<Record<ImpactDim, number>>, moneyScale: number): Scorer =>
  (impact) =>
    ALL_DIMS.reduce(
      (acc, dim) => acc + ((weights[dim] ?? 0) * impact[dim]) / scaled(dim, moneyScale),
      0,
    );

const frugal = (moneyScale: number): Scorer => weighted({ cashNow: 1, profit: 0.2 }, moneyScale);
const expansive =
  (moneyScale: number): Scorer =>
  (impact) =>
    GROWTH_DIMS.reduce((acc, dim) => acc + impact[dim] / scaled(dim, moneyScale), 0) +
    // Growth-minded, not reckless: profit still counts a little.
    (0.5 * impact.profit) / scaled("profit", moneyScale);
const evenHanded = (moneyScale: number): Scorer =>
  weighted(
    {
      profit: 1,
      cashNow: 1,
      demand: 1,
      capacity: 1,
      reputation: 1,
      loyalty: 1,
      morale: 1,
      awareness: 1,
    },
    moneyScale,
  );

export const strategies: readonly Strategy[] = [
  {
    id: "do_nothing",
    label: "Do nothing",
    description: "Always takes the event's default ('do nothing') option.",
    choose: (state, ctx) => decideAll(state, ctx, (event) => event.defaultOptionId),
  },
  {
    id: "cheap",
    label: "Always cheap",
    description: "Protects cash: picks the option that spends least or brings in cash now.",
    choose: (state, ctx) =>
      decideAll(state, ctx, (event) => pickBest(ctx.model, event, frugal(ctx.moneyScale ?? 1))),
  },
  {
    id: "growth",
    label: "Invests in growth",
    description:
      "Spends to grow (demand, capacity, goodwill) but only what it can afford: an option may not cost more than 15% of cash on hand.",
    choose: (state, ctx) =>
      decideAll(state, ctx, (event) => {
        const impacts = impactsFor(ctx.model, event);
        const affordable = event.options.filter((option) => {
          const impact = impacts.get(`${event.id}/${option.id}`);
          return impact !== undefined && -impact.cashNow <= 0.15 * Math.max(0, state.cash);
        });
        const pool = affordable.length > 0 ? { ...event, options: affordable } : event;
        const scale = ctx.moneyScale ?? 1;
        return pickBest(ctx.model, pool, affordable.length > 0 ? expansive(scale) : frugal(scale));
      }),
  },
  {
    id: "balanced",
    label: "Balanced",
    description: "Weighs money, customers, capacity and people about equally.",
    choose: (state, ctx) =>
      decideAll(state, ctx, (event) => pickBest(ctx.model, event, evenHanded(ctx.moneyScale ?? 1))),
  },
  {
    id: "random",
    label: "Random",
    description: "Picks any option with equal chance (a player with no plan).",
    choose: (state, ctx) =>
      decideAll(state, ctx, (event, instanceId, periodIndex) => {
        const rng = createRng(ctx.seed, `P${periodIndex}`, `bot:random:${instanceId}`);
        const option = event.options[rng.int(0, event.options.length - 1)];
        return option?.id ?? event.defaultOptionId;
      }),
  },
];

export function strategyById(id: StrategyId): Strategy {
  const found = strategies.find((s) => s.id === id);
  if (!found) throw new Error(`Unknown strategy: ${id}`);
  return found;
}
