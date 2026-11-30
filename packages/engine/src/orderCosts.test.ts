import { describe, expect, it } from "vitest";
import { TRACE_NOTE_KEYS } from "./notes";
import { createRng } from "./prng";
import { createInitialState, step } from "./step";
import { runGame } from "./replay";
import type { Policy } from "./replay";
import {
  onlineInitial,
  onlineModel,
  onlineParams,
  testInitial,
  testModel,
} from "./testing/fixtures";
import type { DecisionInput, ModelDefinition, StepResult } from "./types";
import { ENGINE_VERSION } from "./version";

/**
 * Per-order costs (shipping, payment fee) and returns: the two optional blocks that let the
 * same engine run an online store (ONLINE_STORE_PLAN.md O1). The coffee shop has neither block
 * and its output is pinned separately by packages/balance coffee-regression.test.ts.
 */

const SEED = "online-seed";
const orders = onlineParams.orderCosts;
const returnsParams = onlineParams.returns;
if (!orders || !returnsParams) throw new Error("the online fixture must define both blocks");

const choose =
  (choices: Record<string, string>): Policy =>
  (state) =>
    state.activeEvents.flatMap((event): DecisionInput[] => {
      const optionId = choices[event.definitionId];
      return optionId ? [{ eventInstanceId: event.instanceId, optionId }] : [];
    });

const randomPolicy =
  (seed: string, model: ModelDefinition = onlineModel): Policy =>
  (state) =>
    state.activeEvents.map((event) => {
      const def = model.events.find((e) => e.id === event.definitionId);
      if (!def) throw new Error("unknown event");
      const rng = createRng(seed, `P${state.periodIndex}`, `policy:${event.instanceId}`);
      const option = def.options[rng.int(0, def.options.length - 1)];
      if (!option) throw new Error("no options");
      return { eventInstanceId: event.instanceId, optionId: option.id };
    });

const playOnline = (policy: Policy, seed = SEED) =>
  runGame({ initial: onlineInitial, seed, model: onlineModel, policy });

const effectOf = (result: StepResult, metric: string) => {
  const effect = result.trace.effects.find((e) => e.metric === metric);
  if (!effect) throw new Error(`no ${metric} effect`);
  return effect;
};

/** One step from a fresh state with the reputation forced to a value. */
function weekWithReputation(reputation: number, model: ModelDefinition = onlineModel) {
  const state = createInitialState(onlineInitial, SEED, model);
  state.stats.reputation = reputation;
  return step({ state, decisions: [], seed: SEED, engineVersion: ENGINE_VERSION, model });
}

describe("cost of each order", () => {
  it("is product cost plus shipping plus the payment fee, and cost of goods includes all three", () => {
    const game = playOnline(() => []);
    const first = game.results[0];
    if (!first) throw new Error("expected a week");
    const last = first.state.last;
    if (!last) throw new Error("expected an outcome");
    const fee = Math.round(orders.paymentFeeRate * last.price + orders.paymentFeeFixed);
    expect(last.shippingUnit).toBe(orders.shippingPerOrder);
    expect(last.feeUnit).toBe(fee);
    expect(last.unitCost).toBe(onlineParams.start.ingredientCost + orders.shippingPerOrder + fee);
    expect(first.snapshot.metrics.cogs).toBe(last.customers * last.unitCost);
  });

  it("books each part as its own cash line", () => {
    const week = weekWithReputation(50);
    const cash = effectOf(week, "cash").drivers;
    const customers = week.state.last?.customers ?? 0;
    const line = (note: string) => cash.find((d) => d.note === note)?.contribution;
    expect(line("cash.ingredients")).toBe(-customers * onlineParams.start.ingredientCost);
    expect(line("cash.shipping")).toBe(-customers * orders.shippingPerOrder);
    expect(line("cash.order_fees")).toBe(-customers * (week.state.last?.feeUnit ?? 0));
  });

  it("lets an event raise the shipping cost, and blames the event rather than the player", () => {
    const game = playOnline(choose({ shipping_rate_rise: "absorb" }));
    const week = game.results[2];
    if (!week) throw new Error("expected a third week");
    expect(week.state.stats.shippingCost).toBe(Math.round(orders.shippingPerOrder * 1.25));
    const shipping = effectOf(week, "profit").drivers.find((d) => d.note === "profit.shipping");
    expect(shipping?.source).toBe("event");
    expect(shipping?.sourceId).toBe("shipping_rate_rise");
    expect(shipping?.contribution).toBeLessThan(0);
  });

  it("makes a price rise move the payment fee, and blames the price decision for it", () => {
    const game = playOnline(choose({ shipping_rate_rise: "raise_price" }));
    const week = game.results[2];
    if (!week) throw new Error("expected a third week");
    const fees = effectOf(week, "profit").drivers.find((d) => d.note === "profit.order_fees");
    expect(fees?.source).toBe("decision");
    expect(fees?.sourceId).toBe("shipping_rate_rise:raise_price");
    expect(fees?.contribution).toBeLessThan(0);
  });
});

describe("returns", () => {
  it("refunds orders out of revenue and cash, at the price the order was sold for", () => {
    const week = weekWithReputation(50);
    const last = week.state.last;
    if (!last) throw new Error("expected an outcome");
    expect(last.returnedOrders).toBe(Math.round(last.customers * returnsParams.baseRate));
    expect(last.refunds).toBe((last.returnedOrders ?? 0) * last.price);
    expect(week.snapshot.metrics.revenue).toBe(last.customers * last.price - (last.refunds ?? 0));
    const refundLine = effectOf(week, "cash").drivers.find((d) => d.note === "cash.returns");
    expect(refundLine?.contribution).toBe(-(last.refunds ?? 0));
  });

  it("rises when reputation is poor and falls when it is good, within its limits", () => {
    const poor = weekWithReputation(0).state.last;
    const fair = weekWithReputation(50).state.last;
    const great = weekWithReputation(100).state.last;
    const rate = (w: typeof poor) => (w?.returnedOrders ?? 0) / Math.max(1, w?.customers ?? 1);
    expect(rate(poor)).toBeGreaterThan(rate(fair));
    expect(rate(fair)).toBeGreaterThan(rate(great));
    expect(rate(poor)).toBeLessThanOrEqual(returnsParams.maxRate + 0.01);
    expect(rate(great)).toBeGreaterThanOrEqual(0);
  });

  it("does not undo the cost of the returned order: shipping and the fee are still paid", () => {
    const week = weekWithReputation(50);
    const last = week.state.last;
    if (!last) throw new Error("expected an outcome");
    expect(week.snapshot.metrics.cogs).toBe(last.customers * last.unitCost);
  });

  it("explains refunds in the trace for revenue and profit", () => {
    const game = playOnline(() => []);
    // Orders grow in the opening weeks, so refunds grow and show up as a driver.
    const second = game.results[1];
    if (!second) throw new Error("expected a second week");
    expect(effectOf(second, "revenue").drivers.some((d) => d.note === "revenue.returns")).toBe(
      true,
    );
    expect(effectOf(second, "profit").drivers.some((d) => d.note === "profit.returns")).toBe(true);
  });
});

describe("invariants with per-order costs and returns", () => {
  const games = Array.from({ length: 20 }, (_, i) =>
    playOnline(randomPolicy(`on-${i}`), `on-${i}`),
  );

  it("has drivers that sum exactly to every effect's delta", () => {
    for (const game of games) {
      for (const result of game.results) {
        for (const effect of result.trace.effects) {
          const sum = effect.drivers.reduce((acc, d) => acc + d.contribution, 0);
          expect(Math.abs(sum - effect.delta)).toBeLessThan(1e-6);
        }
      }
    }
  });

  it("keeps the rounding driver at integer-rounding size, so no cost is hiding in it", () => {
    for (const game of games) {
      for (const result of game.results) {
        for (const metric of ["profit", "revenue", "cash"]) {
          const rounding = effectOf(result, metric).drivers.find((d) => d.sourceId === "rounding");
          if (rounding) expect(Math.abs(rounding.contribution)).toBeLessThanOrEqual(2);
        }
      }
    }
  });

  it("reconciles cash: cash change = profit - change in receivables + change in payables", () => {
    for (const game of games) {
      let cash = onlineInitial.startingCash;
      let receivables = 0;
      let payables = 0;
      for (const result of game.results) {
        const m = result.snapshot.metrics;
        const expected =
          (m.profit ?? 0) - ((m.receivables ?? 0) - receivables) + ((m.payables ?? 0) - payables);
        expect((m.cash ?? 0) - cash).toBe(expected);
        cash = m.cash ?? 0;
        receivables = m.receivables ?? 0;
        payables = m.payables ?? 0;
      }
    }
  });

  it("keeps every money figure in whole cents", () => {
    for (const game of games) {
      for (const result of game.results) {
        const last = result.state.last;
        for (const value of [
          last?.unitCost,
          last?.shippingUnit,
          last?.feeUnit,
          last?.refunds,
          result.snapshot.metrics.revenue,
          result.snapshot.metrics.profit,
          result.snapshot.metrics.cash,
        ]) {
          expect(Number.isInteger(value)).toBe(true);
        }
      }
    }
  });

  it("only emits trace notes that are listed (or authored by an event)", () => {
    const authored = new Set(
      onlineModel.events.flatMap((e) =>
        [...(e.onRaise ?? []), ...e.options.flatMap((o) => o.effects)].map((fx) => fx.note),
      ),
    );
    for (const game of games) {
      for (const result of game.results) {
        for (const effect of result.trace.effects) {
          for (const d of effect.drivers) {
            expect(TRACE_NOTE_KEYS.includes(d.note) || authored.has(d.note)).toBe(true);
          }
        }
      }
    }
  });

  it("replays exactly from its stored inputs", () => {
    const game = games[3];
    if (!game) throw new Error("expected a game");
    const again = runGame({
      initial: game.record.initial,
      seed: game.record.seed,
      model: onlineModel,
      policy: (state) => game.record.decisions[state.periodIndex] ?? [],
    });
    expect(JSON.stringify(again.results)).toBe(JSON.stringify(game.results));
  });
});

describe("a model without these blocks (the coffee shop) is untouched", () => {
  const game = runGame({
    initial: testInitial,
    seed: SEED,
    model: testModel,
    policy: randomPolicy(SEED, testModel),
  });

  it("has no shipping lever and none of the new outcome fields", () => {
    expect("shippingCost" in game.initialState.stats).toBe(false);
    for (const result of game.results) {
      expect("shippingCost" in result.state.stats).toBe(false);
      const last = result.state.last;
      expect(last).not.toBeNull();
      for (const key of ["shippingUnit", "feeUnit", "returnedOrders", "refunds"]) {
        expect(key in (last ?? {})).toBe(false);
      }
    }
  });

  it("emits none of the new trace notes or cash lines", () => {
    const newNotes = [
      "revenue.returns",
      "profit.returns",
      "profit.shipping",
      "profit.order_fees",
      "cash.returns",
      "cash.shipping",
      "cash.order_fees",
    ];
    for (const result of game.results) {
      for (const effect of result.trace.effects) {
        for (const d of effect.drivers) expect(newNotes).not.toContain(d.note);
      }
    }
  });
});

describe("a channel with its own fees", () => {
  it("charges the channel's payment fee instead of the model's", () => {
    const channel = {
      ...onlineModel.locations["test_loc"]!,
      paymentFeeRate: 0.095,
      paymentFeeFixed: 45,
    };
    const model: ModelDefinition = { ...onlineModel, locations: { test_loc: channel } };
    const week = weekWithReputation(50, model);
    const last = week.state.last;
    if (!last) throw new Error("expected an outcome");
    expect(last.feeUnit).toBe(Math.round(0.095 * last.price + 45));
    expect(last.feeUnit).toBeGreaterThan(
      Math.round(orders.paymentFeeRate * last.price + orders.paymentFeeFixed),
    );
  });

  it("falls back to the model's fee when the channel sets none", () => {
    const last = weekWithReputation(50).state.last;
    expect(last?.feeUnit).toBe(
      Math.round(orders.paymentFeeRate * (last?.price ?? 0) + orders.paymentFeeFixed),
    );
  });
});
