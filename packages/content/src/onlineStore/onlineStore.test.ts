import { TRACE_NOTE_KEYS, createRng, runGame } from "@groundup/engine";
import type { EffectDefinition, Policy } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import {
  coffeeShopModel,
  conceptIds,
  metaFor,
  onlineStoreBudgets,
  onlineStoreEvents,
  onlineStoreModel,
  onlineStoreParams,
  onlineStoreStrings,
  strings,
  textFor,
  validateEvent,
  validateModel,
} from "../index";

/** All dotted paths of numeric leaves in the parameter object (excluding meta and version). */
function numericLeafPaths(value: unknown, prefix = ""): string[] {
  if (typeof value === "number") return [prefix];
  if (Array.isArray(value)) return [prefix];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => {
      if (!prefix && (key === "meta" || key === "version")) return [];
      return numericLeafPaths(child, prefix ? `${prefix}.${key}` : key);
    });
  }
  return [];
}

const effectsOf = (event: (typeof onlineStoreEvents)[number]): EffectDefinition[] => [
  ...(event.onRaise ?? []),
  ...event.options.flatMap((o) => o.effects),
];

/** Words that belong to the coffee shop and must never reach a store player. */
const COFFEE_WORDS =
  /\b(coffee|cups?|baristas?|espresso|latte|drinks?|brew\w*|beans?|caf[eé]s?|menu|counter|walk-?ins?|neighbou?rhood|ingredients?|portions?)\b/i;

describe("online store parameters and channels", () => {
  it("records a source and confidence for every numeric parameter", () => {
    const paths = numericLeafPaths(onlineStoreParams);
    expect(paths.length).toBeGreaterThan(40);
    expect(paths.filter((path) => !metaFor(onlineStoreParams, path))).toEqual([]);
  });

  it("has per-order costs, returns, a shelf, and an always-open website", () => {
    expect(onlineStoreParams.orderCosts).toBeDefined();
    expect(onlineStoreParams.returns).toBeDefined();
    expect(onlineStoreParams.inventory).toBeDefined();
    // Opening hours never change demand: the factor is sqrt(open hours / reference hours).
    expect(onlineStoreParams.start.openHours).toBe(onlineStoreParams.reference.openHours);
  });

  it("offers three channels, and only marketplaces and social sell with their own fees", () => {
    expect(Object.keys(onlineStoreModel.locations).sort()).toEqual([
      "marketplace",
      "social",
      "website",
    ]);
    const { marketplace, website, social } = onlineStoreModel.locations;
    expect(marketplace?.paymentFeeRate).toBeGreaterThan(
      onlineStoreParams.orderCosts?.paymentFeeRate ?? 1,
    );
    expect(social?.paymentFeeRate).toBeGreaterThan(
      onlineStoreParams.orderCosts?.paymentFeeRate ?? 1,
    );
    // The own website pays the processor's rate and nothing more.
    expect(website?.paymentFeeRate).toBeUndefined();
  });

  it("offers three budgets, ordered hard to easy", () => {
    const cash = onlineStoreBudgets.map((b) => b.startingCash);
    expect(onlineStoreBudgets.map((b) => b.id)).toEqual(["hard", "normal", "easy"]);
    expect([...cash].sort((a, b) => a - b)).toEqual(cash);
  });
});

describe("the eleven online store events", () => {
  it("has exactly eleven events with unique ids, in the planned set", () => {
    expect(onlineStoreEvents.map((e) => e.id)).toEqual([
      "shipping_rate_increase",
      "viral_post",
      "ad_costs_rise",
      "damaged_shipment",
      "platform_fee_rise",
      "valentines_rush",
      "wholesale_offer",
      "supplier_delay",
      "copycat_seller",
      "repeat_customer_rewards",
      "bulk_materials_deal",
    ]);
  });

  it("passes structural validation and the dominance lint", () => {
    expect(validateModel(onlineStoreModel)).toEqual([]);
  });

  it("gives every event three or four options", () => {
    for (const event of onlineStoreEvents) {
      expect(event.options.length).toBeGreaterThanOrEqual(3);
      expect(event.options.length).toBeLessThanOrEqual(4);
    }
  });

  it("guarantees the core teaching events at their planned weeks", () => {
    const guaranteed = Object.fromEntries(
      onlineStoreEvents
        .filter((e) => e.guaranteedAt !== undefined)
        .map((e) => [e.id, e.guaranteedAt]),
    );
    expect(guaranteed).toEqual({
      shipping_rate_increase: 2,
      wholesale_offer: 4,
      valentines_rush: 5,
      bulk_materials_deal: 7,
    });
  });

  it("makes profit and cash diverge in the wholesale order (profit now, cash later)", () => {
    const order = onlineStoreEvents.find((e) => e.id === "wholesale_offer");
    const sale = order?.options
      .find((o) => o.id === "accept_full")
      ?.effects.find((e) => e.kind === "sale");
    expect(sale && sale.kind === "sale" ? sale.cashDelay : 0).toBeGreaterThan(0);
  });

  it("changes shipping cost only where the model has per-order costs", () => {
    const [first] = onlineStoreEvents;
    if (!first) throw new Error("expected an event");
    expect(validateEvent(first, onlineStoreParams)).toEqual([]);
    // The same event on the coffee shop would create a lever that shop does not have.
    const problems = validateEvent(first, coffeeShopModel.params);
    expect(problems.some((p) => p.includes("no per-order costs"))).toBe(true);
    // And no coffee event touches it.
    for (const event of coffeeShopModel.events) {
      expect(
        validateEvent(event, coffeeShopModel.params).some((p) => p.includes("per-order")),
      ).toBe(false);
    }
  });

  it("teaches stock: some event moves the stock buffer or the supplier's lead time, and every change is undone", () => {
    const stockEvents = onlineStoreEvents.filter((e) =>
      effectsOf(e).some(
        (fx) => fx.kind === "stat" && (fx.target === "stockBuffer" || fx.target === "leadTime"),
      ),
    );
    expect(stockEvents.map((e) => e.id).sort()).toEqual([
      "bulk_materials_deal",
      "supplier_delay",
      "valentines_rush",
    ]);
    // Every temporary change to stock is reversed later, so no choice leaves it shifted for good.
    for (const event of stockEvents) {
      const all = [event.onRaise ?? [], ...event.options.map((o) => o.effects)];
      for (const effects of all) {
        for (const target of ["stockBuffer", "leadTime"] as const) {
          const total = effects
            .filter((fx) => fx.kind === "stat" && fx.target === target)
            .reduce(
              (acc, fx) =>
                acc + (fx.kind === "stat" && typeof fx.value === "number" ? fx.value : 0),
              0,
            );
          expect(Math.abs(total), `${event.id} ${target}`).toBeLessThan(1e-9);
        }
      }
    }
  });

  it("never changes opening hours, so the always-open website stays always open", () => {
    for (const event of onlineStoreEvents) {
      for (const effect of effectsOf(event)) {
        expect(effect.kind === "stat" && effect.target === "openHours").toBe(false);
      }
    }
  });
});

describe("online store text", () => {
  const textOf = (key: string) => textFor("online_store", key);
  const missing = (key: string) => textOf(key) === key;

  it("has text for every key the events reference", () => {
    const gaps = new Set<string>();
    for (const event of onlineStoreEvents) {
      for (const key of [event.titleKey, event.summaryKey]) if (missing(key)) gaps.add(key);
      for (const option of event.options) {
        if (missing(option.labelKey)) gaps.add(option.labelKey);
        for (const tag of option.tradeoffs)
          if (missing(`tradeoff.${tag}`)) gaps.add(`tradeoff.${tag}`);
      }
      for (const effect of effectsOf(event)) {
        if (missing(`note.${effect.note}`)) gaps.add(`note.${effect.note}`);
      }
    }
    expect([...gaps].sort()).toEqual([]);
  });

  it("has text for every driver note the engine can emit", () => {
    expect(TRACE_NOTE_KEYS.filter((key) => missing(`note.${key}`))).toEqual([]);
  });

  it("does not use any text it does not need: every store-only key is used or overrides a shared one", () => {
    const used = new Set<string>();
    for (const event of onlineStoreEvents) {
      used.add(event.titleKey);
      used.add(event.summaryKey);
      for (const option of event.options) {
        used.add(option.labelKey);
        option.tradeoffs.forEach((t) => used.add(`tradeoff.${t}`));
      }
      for (const effect of effectsOf(event)) used.add(`note.${effect.note}`);
    }
    const orphans = Object.keys(onlineStoreStrings).filter(
      (key) => strings[key] === undefined && !used.has(key),
    );
    expect(orphans).toEqual([]);
  });

  it("shows no coffee word anywhere a store player can see", () => {
    const keys = new Set<string>();
    for (const event of onlineStoreEvents) {
      keys.add(event.titleKey);
      keys.add(event.summaryKey);
      for (const option of event.options) {
        keys.add(option.labelKey);
        option.tradeoffs.forEach((t) => keys.add(`tradeoff.${t}`));
      }
      for (const effect of effectsOf(event)) keys.add(`note.${effect.note}`);
    }
    for (const key of TRACE_NOTE_KEYS) keys.add(`note.${key}`);
    for (const key of Object.keys(strings)) {
      if (/^(health|concept)\./.test(key)) keys.add(key);
    }
    const offenders = [...keys]
      .filter((key) => COFFEE_WORDS.test(textOf(key)))
      .map((key) => `${key}: ${textOf(key)}`);
    expect(offenders).toEqual([]);
  });

  it("leaves the coffee shop's wording exactly as it was", () => {
    for (const key of Object.keys(strings)) {
      expect(
        onlineStoreStrings[key] === undefined || textFor("coffee_shop", key) === strings[key],
      ).toBe(true);
    }
    // A key the store re-words still reads the coffee way for the coffee shop.
    expect(textFor("coffee_shop", "note.profit.unit_cost")).toBe("Cost of each cup");
    expect(textFor("online_store", "note.profit.unit_cost")).toBe("Materials cost per item");
  });

  it("has all three reading levels for the new concept", () => {
    expect(conceptIds as readonly string[]).toContain("order_economics");
    for (const part of ["title", "beginner", "manager", "expert"]) {
      expect(strings[`concept.order_economics.${part}`]).toBeTruthy();
    }
  });
});

describe("the store plays end to end", () => {
  const randomPolicy =
    (seed: string): Policy =>
    (state) =>
      state.activeEvents.map((event) => {
        const def = onlineStoreModel.events.find((e) => e.id === event.definitionId);
        if (!def) throw new Error("unknown event");
        const rng = createRng(seed, `P${state.periodIndex}`, `policy:${event.instanceId}`);
        const option = def.options[rng.int(0, def.options.length - 1)];
        if (!option) throw new Error("no options");
        return { eventInstanceId: event.instanceId, optionId: option.id };
      });

  const games = Object.keys(onlineStoreModel.locations).flatMap((locationId) =>
    Array.from({ length: 30 }, (_, i) =>
      runGame({
        initial: {
          businessName: "Test Candles",
          businessType: "online_store",
          locationId,
          startingCash: onlineStoreBudgets[1]?.startingCash ?? 1_000_000,
          startDate: "2026-01-05",
        },
        seed: `store-${locationId}-${i}`,
        model: onlineStoreModel,
        policy: randomPolicy(`store-${locationId}-${i}`),
      }),
    ),
  );

  it("finishes every game with finite numbers and a sound trace", () => {
    for (const game of games) {
      expect(["complete", "bankrupt"]).toContain(game.finalState.status);
      for (const result of game.results) {
        for (const value of Object.values(result.snapshot.metrics)) {
          expect(Number.isFinite(value)).toBe(true);
        }
        for (const effect of result.trace.effects) {
          const sum = effect.drivers.reduce((acc, d) => acc + d.contribution, 0);
          expect(Math.abs(sum - effect.delta)).toBeLessThan(1e-6);
        }
      }
    }
  });

  it("has display text for every note that appears in any trace", () => {
    const unseen = new Set<string>();
    for (const game of games) {
      for (const result of game.results) {
        for (const effect of result.trace.effects) {
          for (const d of effect.drivers) {
            if (textFor("online_store", `note.${d.note}`) === `note.${d.note}`) unseen.add(d.note);
          }
        }
      }
    }
    expect([...unseen].sort()).toEqual([]);
  });

  it("raises every event in some game, so none is dead content", () => {
    const raised = new Set<string>();
    for (const game of games) {
      for (const result of game.results) {
        for (const e of result.newEvents) raised.add(e.definitionId);
      }
      for (const e of game.initialState.activeEvents) raised.add(e.definitionId);
    }
    expect(onlineStoreEvents.map((e) => e.id).filter((id) => !raised.has(id))).toEqual([]);
  });

  it("uses a different cost per order for each channel's fees", () => {
    const feeOf = (locationId: string) =>
      games.find((g) => g.record.initial.locationId === locationId)?.results[0]?.state.last
        ?.feeUnit;
    expect(feeOf("marketplace")).toBeGreaterThan(feeOf("website") ?? Infinity);
    expect(feeOf("social")).toBeGreaterThan(feeOf("website") ?? Infinity);
  });
});
