import { applyEffect, cloneState, newEffectContext, quantize } from "./effects";
import { findDefinition, recordRaised, sampleNewEvents } from "./events";
import { weekPeriod } from "./period";
import { createRng } from "./prng";
import { buildTrace } from "./trace";
import { METRIC_UNITS } from "./types";
import type {
  AppliedDecision,
  Completeness,
  EffectDefinition,
  InitialConditions,
  LastWeek,
  MetricKey,
  MetricSnapshot,
  ModelDefinition,
  Period,
  SimState,
  SourceRef,
  StepInput,
  StepResult,
} from "./types";
import { ENGINE_VERSION, EngineVersionError } from "./version";
import { computeWeek } from "./week";

function schedule(
  state: SimState,
  effects: EffectDefinition[],
  source: SourceRef,
  t: number,
  tag: string,
): void {
  effects.forEach((effect, i) => {
    state.scheduled.push({
      key: `${source.sourceId}@${t}:${tag}:${i}`,
      applyAt: t + (effect.delay ?? 0),
      effect,
      source,
    });
  });
}

/**
 * Creates the state at the start of week 1, including any events raised at period 0.
 * The same (initial, seed, model) always produces the same state.
 */
export function createInitialState(
  initial: InitialConditions,
  seed: string,
  model: ModelDefinition,
): SimState {
  const loc = model.locations[initial.locationId];
  if (!loc) {
    throw new Error(`Unknown location: ${initial.locationId}`);
  }
  const { start } = model.params;
  // How well the concept suits this place: a hidden, per-game draw on its own random stream.
  const fitDraw = createRng(seed, "W00", "market_fit").next();
  const marketFit = quantize(1 + model.params.demand.marketFitSpread * (2 * fitDraw - 1));
  const state: SimState = {
    businessId: initial.businessId ?? "sim",
    businessName: initial.businessName,
    currency: initial.currency ?? "USD",
    locationId: initial.locationId,
    startDate: initial.startDate,
    periodIndex: 0,
    status: "running",
    cash: initial.startingCash,
    stats: {
      price: start.price,
      ingredientCost: start.ingredientCost,
      employees: start.employees,
      hoursPerEmployee: start.hoursPerEmployee,
      wage: start.wage,
      openHours: start.openHours,
      marketing: start.marketing,
      otherFixed: start.otherFixed,
      rent: Math.round((loc.monthlyRent * 12) / 52),
      // Only models with per-order costs have this lever, so other models' state is unchanged.
      ...(model.params.orderCosts
        ? { shippingCost: model.params.orderCosts.shippingPerOrder }
        : {}),
      // Only models with stock have these two levers.
      ...(model.params.inventory
        ? {
            stockBuffer: model.params.inventory.startBuffer,
            leadTime: model.params.inventory.leadTimeWeeks,
          }
        : {}),
      throughput: 1,
      awareness: start.awareness,
      reputation: start.reputation,
      loyalty: start.loyalty,
      morale: start.morale,
    },
    marketFit,
    provenance: {},
    demandMods: [],
    scheduled: [],
    pending: [],
    activeEvents: [],
    eventHistory: {},
    ...(model.params.inventory
      ? {
          stock: {
            units: model.params.inventory.startUnits,
            value: model.params.inventory.startUnits * start.ingredientCost,
            pipeline: [],
          },
        }
      : {}),
    last: null,
  };
  const raised = sampleNewEvents(state, model, seed);
  state.activeEvents.push(...raised);
  recordRaised(state, raised);
  return state;
}

function buildSnapshot(state: SimState, period: Period, outcome: LastWeek): MetricSnapshot {
  const receivables = state.pending
    .filter((f) => f.kind === "receivable")
    .reduce((acc, f) => acc + f.amount, 0);
  const payables = state.pending
    .filter((f) => f.kind === "payable")
    .reduce((acc, f) => acc - f.amount, 0);

  const metrics: Record<MetricKey, number> = {
    cash: state.cash,
    revenue: outcome.revenue,
    cogs: outcome.cogs,
    labor: outcome.labor,
    rent: outcome.rent,
    otherFixed: outcome.otherFixed,
    marketing: outcome.marketing,
    oneOffExpense: outcome.oneOffExpense,
    grossProfit: outcome.revenue - outcome.cogs,
    profit: outcome.profit,
    customers: outcome.customers,
    price: outcome.price,
    // Whole cents: with stock the average cost per item is a fraction.
    unitCost: Math.round(outcome.unitCost),
    employees: outcome.employees,
    receivables,
    payables,
    utilization: outcome.utilization,
    waitMinutes: outcome.waitMinutes,
    lostCustomers: outcome.lostCustomers,
    complaints: outcome.complaints,
  };
  const completeness = Object.fromEntries(
    (Object.keys(METRIC_UNITS) as MetricKey[]).map((key) => [key, "provided" as Completeness]),
  ) as Record<MetricKey, Completeness>;

  return {
    businessId: state.businessId,
    periodId: period.id,
    source: "simulation",
    sourceVersion: ENGINE_VERSION,
    currency: state.currency,
    metrics,
    completeness,
  };
}

/**
 * Advances the simulation by one week. Pure: the input state is never modified, and the
 * same (state, decisions, seed, engineVersion, model) always yields the same result.
 * See ENGINE_SPEC.md §3.1 and STAGE0_PLAN.md §6.
 */
export function step(input: StepInput): StepResult {
  if (input.engineVersion !== ENGINE_VERSION) {
    throw new EngineVersionError(ENGINE_VERSION, input.engineVersion);
  }
  const { seed, model } = input;
  const prev = input.state;
  if (prev.status !== "running") {
    throw new Error(`Run is ${prev.status}; no further steps are possible`);
  }

  const state = cloneState(prev);
  const t = state.periodIndex;
  const period = weekPeriod(state.startDate, t);
  const ctx = newEffectContext();
  const applied: AppliedDecision[] = [];

  // 1. World changes from events raised at the start of this period.
  for (const event of state.activeEvents) {
    if (event.onRaiseApplied) continue;
    const def = findDefinition(model, event.definitionId);
    schedule(state, def.onRaise ?? [], { source: "event", sourceId: def.id }, t, "raise");
    event.onRaiseApplied = true;
  }

  // 2. The user's decisions.
  for (const decision of input.decisions) {
    const index = state.activeEvents.findIndex((e) => e.instanceId === decision.eventInstanceId);
    const event = state.activeEvents[index];
    if (!event) {
      throw new Error(`No active event with id "${decision.eventInstanceId}"`);
    }
    const def = findDefinition(model, event.definitionId);
    const option = def.options.find((o) => o.id === decision.optionId);
    if (!option) {
      throw new Error(`Event "${def.id}" has no option "${decision.optionId}"`);
    }
    schedule(
      state,
      option.effects,
      { source: "decision", sourceId: `${def.id}:${option.id}` },
      t,
      "option",
    );
    applied.push({
      eventInstanceId: event.instanceId,
      definitionId: def.id,
      optionId: option.id,
      automatic: false,
      ...(decision.prediction ? { prediction: decision.prediction } : {}),
    });
    state.activeEvents.splice(index, 1);
  }

  // 3. Events left undecided past their deferral window apply their default option.
  for (const event of state.activeEvents.filter((e) => e.expiresAt <= t)) {
    const def = findDefinition(model, event.definitionId);
    const option = def.options.find((o) => o.id === def.defaultOptionId);
    if (!option) {
      throw new Error(`Event "${def.id}" default option "${def.defaultOptionId}" does not exist`);
    }
    schedule(
      state,
      option.effects,
      { source: "event", sourceId: `${def.id}:expired` },
      t,
      "default",
    );
    applied.push({
      eventInstanceId: event.instanceId,
      definitionId: def.id,
      optionId: option.id,
      automatic: true,
    });
  }
  state.activeEvents = state.activeEvents.filter((e) => e.expiresAt > t);

  // 4. Apply effects that are due (in scheduling order).
  const due = state.scheduled.filter((s) => s.applyAt <= t);
  state.scheduled = state.scheduled.filter((s) => s.applyAt > t);
  for (const scheduled of due) {
    const rng = createRng(seed, period.id, `fx:${scheduled.key}`);
    applyEffect(state, scheduled.effect, scheduled.source, ctx, rng, t);
  }

  // 5. Simulate the week.
  const week = computeWeek(state, model, period, seed, ctx);
  state.periodIndex = t + 1;

  if (state.cash < model.params.bankruptcyCashFloor) {
    state.status = "bankrupt";
  } else if (state.periodIndex >= model.params.runLengthWeeks) {
    state.status = "complete";
  }

  // 6. Raise events for the next week.
  let newEvents: StepResult["newEvents"] = [];
  if (state.status === "running") {
    newEvents = sampleNewEvents(state, model, seed);
    state.activeEvents.push(...newEvents);
    recordRaised(state, newEvents);
  }

  const trace = buildTrace({ period, prev, cur: state, week, ctx });
  const snapshot = buildSnapshot(state, period, week.outcome);

  return { state, period, snapshot, trace, applied, newEvents };
}
