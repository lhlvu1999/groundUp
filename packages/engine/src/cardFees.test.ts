import { describe, expect, it } from "vitest";
import { TRACE_NOTE_KEYS } from "./notes";
import { runGame } from "./replay";
import { createInitialState, step } from "./step";
import { testInitial, testModel, testParams } from "./testing/fixtures";
import type { ModelDefinition, StepResult } from "./types";
import { ENGINE_VERSION } from "./version";

/**
 * Card fees: the optional `cardFees` block lets a counter business (the coffee shop) pay a share
 * of every sale plus a flat amount, without the shipping and online wording of `orderCosts`.
 * A model without the block must be exactly what it was, so earlier releases still replay.
 */

const SEED = "card-seed";
const FEES = { rate: 0.026, fixed: 15 };

const withFees: ModelDefinition = {
  ...testModel,
  params: { ...testParams, cardFees: FEES },
};

const firstWeek = (model: ModelDefinition, price?: number): StepResult => {
  const state = createInitialState(testInitial, SEED, model);
  if (price !== undefined) state.stats.price = price;
  return step({ state, decisions: [], seed: SEED, engineVersion: ENGINE_VERSION, model });
};

const effectOf = (result: StepResult, metric: string) => {
  const effect = result.trace.effects.find((e) => e.metric === metric);
  if (!effect) throw new Error(`no ${metric} effect`);
  return effect;
};

describe("card fees", () => {
  it("cost a share of the price plus a flat amount on every sale, and sit in cost of goods", () => {
    const week = firstWeek(withFees);
    const last = week.state.last;
    if (!last) throw new Error("expected an outcome");
    const fee = Math.round(FEES.rate * last.price + FEES.fixed);
    expect(last.feeUnit).toBe(fee);
    expect(last.unitCost).toBe(testParams.start.ingredientCost + fee);
    expect(week.snapshot.metrics.cogs).toBe(last.customers * last.unitCost);
  });

  it("have no shipping: a counter business shows no shipping figure at all", () => {
    const last = firstWeek(withFees).state.last;
    expect(last?.shippingUnit).toBeUndefined();
    expect(last?.feeUnit).toBeGreaterThan(0);
  });

  it("are booked as their own cash line, named for a counter business", () => {
    const week = firstWeek(withFees);
    const customers = week.state.last?.customers ?? 0;
    const cash = effectOf(week, "cash").drivers;
    const line = cash.find((d) => d.note === "cash.card_fees");
    expect(line?.contribution).toBe(-customers * (week.state.last?.feeUnit ?? 0));
    expect(cash.some((d) => d.note === "cash.order_fees")).toBe(false);
    expect(cash.some((d) => d.note === "cash.shipping")).toBe(false);
  });

  it("lower profit by exactly the fees, and nothing else changes in the first week", () => {
    const plain = firstWeek(testModel);
    const fees = firstWeek(withFees);
    const customers = fees.state.last?.customers ?? 0;
    expect(customers).toBe(plain.state.last?.customers);
    const unit = fees.state.last?.feeUnit ?? 0;
    expect(fees.snapshot.metrics.revenue).toBe(plain.snapshot.metrics.revenue);
    expect(fees.snapshot.metrics.profit).toBe(
      (plain.snapshot.metrics.profit ?? 0) - customers * unit,
    );
    expect(fees.snapshot.metrics.cash).toBe((plain.snapshot.metrics.cash ?? 0) - customers * unit);
  });

  it("move with the price", () => {
    const base = firstWeek(withFees).state.last?.feeUnit ?? 0;
    const dearer = firstWeek(withFees, 600).state.last?.feeUnit ?? 0;
    expect(dearer).toBe(Math.round(FEES.rate * 600 + FEES.fixed));
    expect(dearer).toBeGreaterThan(base);
  });

  it("leave a model without the block exactly as it was: no fee field, no cash line, no note", () => {
    const week = firstWeek(testModel);
    expect(week.state.last?.feeUnit).toBeUndefined();
    expect(week.state.last?.shippingUnit).toBeUndefined();
    const notes = [...effectOf(week, "cash").drivers, ...effectOf(week, "profit").drivers].map(
      (d) => d.note,
    );
    expect(notes.some((note) => note.includes("card_fees") || note.includes("order_fees"))).toBe(
      false,
    );
  });

  it("use note keys the engine declares, so the text for them is checked", () => {
    expect(TRACE_NOTE_KEYS).toContain("profit.card_fees");
    expect(TRACE_NOTE_KEYS).toContain("cash.card_fees");
  });

  it("replay: the same run twice gives the same weeks", () => {
    const play = () =>
      runGame({ initial: testInitial, seed: SEED, model: withFees, policy: () => [] });
    expect(play().results.map((r) => r.snapshot.metrics)).toEqual(
      play().results.map((r) => r.snapshot.metrics),
    );
  });
});
