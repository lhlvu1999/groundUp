import { describe, expect, it } from "vitest";
import { TRACE_NOTE_KEYS } from "./notes";
import { createRng } from "./prng";
import { createInitialState, step } from "./step";
import { runGame } from "./replay";
import type { Policy } from "./replay";
import {
  onlineInitial,
  onlineModel,
  stockInitial,
  stockModel,
  stockParams,
  stockPriceModel,
  testInitial,
  testModel,
} from "./testing/fixtures";
import type { GameOutput } from "./replay";
import type { ModelDefinition, StepResult } from "./types";
import { ENGINE_VERSION } from "./version";

/**
 * Stock (ONLINE_STORE_PLAN.md O7): the shelf, ordering ahead, running out, and cash sitting in
 * stock. The coffee shop has none of it and its output is pinned by
 * packages/balance coffee-regression.test.ts.
 */

const inv = stockParams.inventory;
if (!inv) throw new Error("the stock fixture must define inventory");

const nothing: Policy = () => [];

const randomPolicy =
  (seed: string, model: ModelDefinition = stockModel): Policy =>
  (state) =>
    state.activeEvents.map((event) => {
      const def = model.events.find((e) => e.id === event.definitionId);
      if (!def) throw new Error("unknown event");
      const rng = createRng(seed, `P${state.periodIndex}`, `policy:${event.instanceId}`);
      const option = def.options[rng.int(0, def.options.length - 1)];
      if (!option) throw new Error("no options");
      return { eventInstanceId: event.instanceId, optionId: option.id };
    });

const play = (
  policy: Policy = nothing,
  seed = "stock-seed",
  model: ModelDefinition = stockModel,
  initial = stockInitial,
): GameOutput => runGame({ initial, seed, model, policy });

const last = (r: StepResult) => {
  const l = r.state.last;
  if (!l) throw new Error("expected an outcome");
  return l;
};

const effectOf = (r: StepResult, metric: string) => {
  const e = r.trace.effects.find((x) => x.metric === metric);
  if (!e) throw new Error(`no ${metric} effect`);
  return e;
};

/** Money tied up in stock: on the shelf plus paid for and on its way. */
const asset = (r: StepResult) => (last(r).stockValue ?? 0) + (last(r).pipelineValue ?? 0);

describe("the shelf", () => {
  it("starts with stock on hand, nothing on order, and the two stock levers", () => {
    const state = createInitialState(stockInitial, "s", stockModel);
    expect(state.stock?.units).toBe(inv.startUnits);
    expect(state.stock?.value).toBe(inv.startUnits * stockParams.start.ingredientCost);
    expect(state.stock?.pipeline).toEqual([]);
    expect(state.stats.stockBuffer).toBe(inv.startBuffer);
    expect(state.stats.leadTime).toBe(inv.leadTimeWeeks);
  });

  it("never goes negative, and an empty shelf is the only reason for a stock-out", () => {
    for (const seed of ["a", "b", "c", "d", "e", "f"]) {
      for (const result of play(randomPolicy(seed), seed).results) {
        const l = last(result);
        expect(l.stockUnits).toBeGreaterThanOrEqual(0);
        expect(l.stockValue).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(l.stockUnits)).toBe(true);
        expect(Number.isInteger(l.stockValue)).toBe(true);
        expect(Number.isInteger(l.purchases)).toBe(true);
        expect(l.stockValue === 0).toBe(l.stockUnits === 0);
        // Orders are lost to stock only when everything on the shelf was sold.
        if ((l.stockouts ?? 0) > 0) expect(l.stockUnits).toBe(0);
      }
    }
  });
});

describe("ordering", () => {
  // The same rule at a lead time of one, two and three weeks. With a longer lead time several
  // orders are on their way at once, and ignoring them would order the same stock twice.
  for (const lead of [1, 2, 3]) {
    it(`orders up to demand x (lead time + buffer), counting what is already on the way (lead time ${lead})`, () => {
      const model: ModelDefinition = {
        ...stockModel,
        events: [],
        params: { ...stockParams, inventory: { ...inv, leadTimeWeeks: lead } },
      };
      const game = play(nothing, "stock-seed", model);
      for (const result of game.results) {
        const l = last(result);
        const servable = l.demandRaw * (l.factors.capacity ?? 1);
        const target = servable * (lead + inv.startBuffer);
        const position = (l.stockUnits ?? 0) + (l.pipelineUnits ?? 0);
        // Always at least the target. More than one item above it only when nothing was ordered.
        expect(position).toBeGreaterThanOrEqual(target - 1e-9);
        if (position >= target + 1) expect(l.purchases).toBe(0);
      }
    });
  }

  it("pays for an order when it is placed, not when it arrives or sells", () => {
    const first = play().results[0];
    if (!first) throw new Error("expected a week");
    const l = last(first);
    const purchases = effectOf(first, "cash").drivers.find(
      (d) => d.note === "cash.stock_purchases",
    );
    expect(l.purchases).toBeGreaterThan(0);
    expect(purchases?.contribution).toBe(-(l.purchases ?? 0));
    // No per-sale materials cash line: materials were already paid for.
    expect(effectOf(first, "cash").drivers.some((d) => d.note === "cash.ingredients")).toBe(false);
  });

  it("goods arrive a lead time later", () => {
    const game = play();
    const first = game.results[0];
    if (!first) throw new Error("expected a week");
    const ordered = game.initialState.stock?.pipeline ?? [];
    expect(ordered).toEqual([]);
    expect(first.state.stock?.pipeline.every((o) => o.arriveAt === 0 + inv.leadTimeWeeks)).toBe(
      true,
    );
  });
});

describe("running out", () => {
  it("loses orders when demand outruns the shelf, and says so in the trace", () => {
    const game = play();
    const spike = game.results[3];
    if (!spike) throw new Error("expected week 4");
    const l = last(spike);
    expect(l.stockouts).toBeGreaterThan(0);
    expect(l.factors.stock).toBeLessThan(1);
    expect(l.lostCustomers).toBeGreaterThanOrEqual(l.stockouts ?? 0);
    expect(l.stockUnits).toBe(0);
    const stockDriver = effectOf(spike, "customers").drivers.find(
      (d) => d.note === "customers.stock_limit",
    );
    expect(stockDriver?.contribution).toBeLessThan(0);
  });

  it("does not run out when a big enough buffer is held", () => {
    const rich: ModelDefinition = {
      ...stockModel,
      params: { ...stockParams, inventory: { ...inv, startBuffer: 4 } },
    };
    // Only the spike: a slow supplier at the same time would be a different test.
    const onlySpike: ModelDefinition = { ...rich, events: [stockModel.events[0] as never] };
    const spike = play(nothing, "stock-seed", onlySpike).results[3];
    if (!spike) throw new Error("expected week 4");
    expect(last(spike).stockouts).toBe(0);
  });

  it("makes holding more stock a choice: a bigger buffer ties up more cash", () => {
    const cautious = play((state) =>
      state.activeEvents.map((e) => ({
        eventInstanceId: e.instanceId,
        optionId: e.definitionId === "demand_spike" ? "hold_more" : "nothing",
      })),
    );
    const plain = play();
    // After the choice, more of the business's money is sitting in stock.
    const week = 5;
    expect(asset(cautious.results[week] as StepResult)).toBeGreaterThan(
      asset(plain.results[week] as StepResult),
    );
  });
});

describe("a slow supplier", () => {
  it("raises the lead time, delays arrivals, and restores it afterwards", () => {
    const game = play();
    const leadAt = (i: number) => game.results[i]?.state.stats.leadTime;
    // Raised for week 3 (index 2): from then on orders take two weeks longer, until it recovers.
    expect(leadAt(1)).toBe(inv.leadTimeWeeks);
    expect(leadAt(2)).toBe(inv.leadTimeWeeks + 2);
    expect(leadAt(5)).toBe(inv.leadTimeWeeks);
    // An order placed in a slow week arrives that much later than one placed in a normal week.
    const slow = game.results[2]?.state.stock?.pipeline.map((o) => o.arriveAt - 2);
    expect(slow?.length).toBeGreaterThan(0);
    expect(slow?.every((lead) => lead === inv.leadTimeWeeks + 2)).toBe(true);
  });

  it("causes more lost orders than a supplier that stays on time", () => {
    const withEvent = play();
    const onTime = play(nothing, "stock-seed", { ...stockModel, events: [] });
    const lost = (g: GameOutput) => g.results.reduce((a, r) => a + (last(r).stockouts ?? 0), 0);
    expect(lost(withEvent)).toBeGreaterThan(lost(onTime));
  });
});

describe("cost of goods is the average cost of the shelf", () => {
  it("lets a price rise reach profit only as the old stock is used up", () => {
    const game = play(nothing, "stock-seed", stockPriceModel);
    const base = stockParams.start.ingredientCost;
    const product = (r: StepResult) => {
      const l = last(r);
      return l.unitCost - (l.shippingUnit ?? 0) - (l.feeUnit ?? 0);
    };
    // The supplier's price rises in week 3 (index 2). The cost of goods sold in that week is
    // still below the new price: most of what was sold was bought at the old one.
    const risen = Math.round(base * 1.3);
    expect(game.results[2]?.state.stats.ingredientCost).toBe(risen);
    const weeks = game.results.map(product);
    expect(weeks[2]).toBeGreaterThan(base - 1);
    expect(weeks[2]).toBeLessThan(risen);
    // And it keeps creeping up toward the new price as the shelf turns over.
    expect(weeks[8] as number).toBeGreaterThan(weeks[2] as number);
    expect(weeks[8] as number).toBeLessThanOrEqual(risen + 1);
  });
});

describe("money and the trace", () => {
  const games = Array.from({ length: 20 }, (_, i) => play(randomPolicy(`inv-${i}`), `inv-${i}`));

  it("conserves money: cash change = profit - change in stock tied up - change in receivables + change in payables", () => {
    for (const game of games) {
      let cash = stockInitial.startingCash;
      let held = game.initialState.stock?.value ?? 0;
      let receivables = 0;
      let payables = 0;
      for (const result of game.results) {
        const m = result.snapshot.metrics;
        const assetNow = asset(result);
        const expected =
          (m.profit ?? 0) -
          (assetNow - held) -
          ((m.receivables ?? 0) - receivables) +
          ((m.payables ?? 0) - payables);
        expect((m.cash ?? 0) - cash).toBe(expected);
        cash = m.cash ?? 0;
        held = assetNow;
        receivables = m.receivables ?? 0;
        payables = m.payables ?? 0;
      }
    }
  });

  it("has drivers that sum exactly to every effect's delta, with only rounding left over", () => {
    for (const game of games) {
      for (const result of game.results) {
        for (const effect of result.trace.effects) {
          const sum = effect.drivers.reduce((acc, d) => acc + d.contribution, 0);
          expect(Math.abs(sum - effect.delta)).toBeLessThan(1e-6);
        }
        for (const metric of ["profit", "revenue", "cash"]) {
          const rounding = effectOf(result, metric).drivers.find((d) => d.sourceId === "rounding");
          if (rounding) expect(Math.abs(rounding.contribution)).toBeLessThanOrEqual(2);
        }
        const customers = effectOf(result, "customers").drivers.find(
          (d) => d.sourceId === "rounding",
        );
        if (customers) expect(Math.abs(customers.contribution)).toBeLessThan(1);
      }
    }
  });

  it("only emits trace notes that are listed (or authored by an event)", () => {
    const authored = new Set(
      stockModel.events.flatMap((e) =>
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
    const game = games[5];
    if (!game) throw new Error("expected a game");
    const again = runGame({
      initial: game.record.initial,
      seed: game.record.seed,
      model: stockModel,
      policy: (state) => game.record.decisions[state.periodIndex] ?? [],
    });
    expect(JSON.stringify(again.results)).toBe(JSON.stringify(game.results));
  });
});

describe("models without stock are untouched", () => {
  it("the coffee shop and the store without a shelf carry none of it", () => {
    for (const [model, initial] of [
      [testModel, testInitial],
      [onlineModel, onlineInitial],
    ] as const) {
      const game = runGame({ initial, seed: "x", model, policy: nothing });
      expect("stock" in game.initialState).toBe(false);
      for (const result of game.results) {
        expect("stock" in result.state).toBe(false);
        expect("stockBuffer" in result.state.stats).toBe(false);
        expect("leadTime" in result.state.stats).toBe(false);
        expect("stock" in last(result).factors).toBe(false);
        for (const key of ["stockUnits", "stockValue", "pipelineUnits", "purchases", "stockouts"]) {
          expect(key in last(result)).toBe(false);
        }
        for (const effect of result.trace.effects) {
          for (const d of effect.drivers) {
            expect(d.note).not.toBe("customers.stock_limit");
            expect(d.note).not.toBe("cash.stock_purchases");
          }
        }
      }
    }
  });

  it("refuses to be stepped on another engine version, as ever", () => {
    const state = createInitialState(stockInitial, "s", stockModel);
    expect(() =>
      step({ state, decisions: [], seed: "s", engineVersion: "0.0.0", model: stockModel }),
    ).toThrow();
    expect(ENGINE_VERSION).toBe("0.2.0");
  });
});
