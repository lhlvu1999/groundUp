import { coffeeShopModel, strings } from "@groundup/content";
import { HEALTH_REASON_KEYS } from "@groundup/metrics";
import { describe, expect, it } from "vitest";
import { createRun, deriveView, finishWeek, stageDecision } from "./game";
import type { SavedRun } from "./game";
import { describeForecast, forecastDoNothing } from "./forecast";
import { decisionContribution, judgePrediction, movement } from "./judge";
import {
  dimensionName,
  findDefinition,
  healthReasonText,
  optionViews,
  suggestNames,
} from "./present";
import { combineEffects, driverRows, summarizeEffect } from "./traceAdapter";

const NOW = "2026-01-01T00:00:00.000Z";
const initial = {
  businessName: "Test Cafe",
  businessType: "coffee_shop" as const,
  locationId: "downtown",
  startingCash: 5_000_000,
  startDate: "2026-01-05",
};

function advance(save: SavedRun, n: number): SavedRun {
  let s = save;
  for (let i = 0; i < n; i++) s = finishWeek(s, coffeeShopModel, NOW);
  return s;
}

const atWeek = (week: number, seed = "logic"): SavedRun =>
  advance(createRun({ initial, seed, now: NOW }), week - 1);

describe("forecastDoNothing", () => {
  it("estimates the supplier price rise as a cost, with the exact lever change", () => {
    const view = deriveView(atWeek(3));
    const event = view.undecided.find((e) => e.definitionId === "supplier_price_increase");
    expect(event).toBeDefined();
    const forecast = forecastDoNothing({
      state: view.state,
      instanceId: event?.instanceId as string,
      model: coffeeShopModel,
      seed: view.save.record.seed,
    });
    expect(forecast.weeks).toBe(8);
    expect(forecast.profit).toBeLessThan(0);
    expect(forecast.cash).toBeLessThan(0);
    const cost = forecast.leverChanges.find((c) => c.key === "ingredientCost");
    expect(cost).toMatchObject({ from: 162, to: 180, kind: "money" });
  });

  it("is deterministic and leaves the state it is given untouched", () => {
    const view = deriveView(atWeek(3));
    const instanceId = view.undecided[0]?.instanceId as string;
    const before = JSON.stringify(view.state);
    const run = () =>
      forecastDoNothing({
        state: view.state,
        instanceId,
        model: coffeeShopModel,
        seed: view.save.record.seed,
      });
    expect(JSON.stringify(run())).toBe(JSON.stringify(run()));
    expect(JSON.stringify(view.state)).toBe(before);
  });

  it("finds almost nothing to say about an option that is a no-op by default (catering declined)", () => {
    const view = deriveView(atWeek(5));
    const event = view.undecided.find((e) => e.definitionId === "catering_order");
    expect(event).toBeDefined();
    const forecast = forecastDoNothing({
      state: view.state,
      instanceId: event?.instanceId as string,
      model: coffeeShopModel,
      seed: view.save.record.seed,
    });
    expect(forecast.profit).toBe(0);
    expect(forecast.leverChanges).toEqual([]);
    expect(describeForecast(forecast).headline).toBeNull();
  });

  it("stops at the end of the run instead of simulating past it", () => {
    // The slow-week event is guaranteed at week 10, with only weeks 10 to 12 left.
    // It can also fire earlier by chance, so look for a game where it is waiting at week 10.
    let view = deriveView(atWeek(10));
    let event = view.undecided.find((e) => e.definitionId === "slow_week_payroll");
    for (let i = 0; !event && i < 60; i++) {
      view = deriveView(atWeek(10, `late-${i}`));
      event = view.undecided.find((e) => e.definitionId === "slow_week_payroll");
    }
    if (!event) throw new Error("expected the slow-week event at week 10 in some game");
    const forecast = forecastDoNothing({
      state: view.state,
      instanceId: event.instanceId,
      model: coffeeShopModel,
      seed: view.save.record.seed,
    });
    expect(forecast.weeks).toBe(3);
  });

  it("words the forecast with thresholds, signs and the horizon", () => {
    expect(
      describeForecast({ weeks: 8, profit: -130_000, customers: -200, cash: 0, leverChanges: [] }),
    ).toEqual({
      headline: "−$1,300 profit over the next 8 weeks",
      profit: "−$1,300 profit over the next 8 weeks",
      customers: "About 200 fewer customers over the next 8 weeks",
    });
    expect(
      describeForecast({ weeks: 1, profit: 100, customers: 40, cash: 0, leverChanges: [] }),
    ).toEqual({
      headline: "About 40 more customers over the next 1 week",
      profit: null,
      customers: "About 40 more customers over the next 1 week",
    });
    expect(
      describeForecast({ weeks: 8, profit: 100, customers: 3, cash: 0, leverChanges: [] }).headline,
    ).toBeNull();
  });
});

describe("judging predictions against the decision's own effect", () => {
  it("treats small movements as 'about the same'", () => {
    expect(movement(100, 100_000, { pct: 0.02, floor: 1_500 })).toBe("flat");
    expect(movement(5_000, 100_000, { pct: 0.02, floor: 1_500 })).toBe("up");
    expect(movement(-5_000, 100_000, { pct: 0.02, floor: 1_500 })).toBe("down");
    expect(movement(-3, 0, { pct: 0.02, floor: 5 })).toBe("flat");
  });

  /** Raise the price at the supplier event and look at the week that follows. */
  function priceRiseWeek(
    prediction: { profit?: "up" | "down" | "flat"; customers?: "up" | "down" | "flat" } | undefined,
  ) {
    const run = atWeek(3);
    const id = deriveView(run).undecided.find((e) => e.definitionId === "supplier_price_increase")
      ?.instanceId as string;
    const after = finishWeek(
      stageDecision(
        run,
        { eventInstanceId: id, optionId: "raise_price", ...(prediction ? { prediction } : {}) },
        NOW,
      ),
      coffeeShopModel,
      NOW,
    );
    return deriveView(after).lastResult;
  }

  it("says a price rise raised profit per sale and cost customers, as an informed player expects", () => {
    const result = priceRiseWeek({ profit: "up", customers: "down" });
    if (!result) throw new Error("expected a result");
    const judged = judgePrediction({
      prediction: { profit: "up", customers: "down" },
      result,
      decisionSourceId: "supplier_price_increase:raise_price",
    });
    expect(judged.profit?.actual).toBe("up");
    expect(judged.customers?.actual).toBe("down");
    expect(judged.verdict).toBe("as_expected");
    expect(judged.arrivesLater).toBe(false);
  });

  it("gives 'partly' and 'different' verdicts, never a wrong 'as expected'", () => {
    const result = priceRiseWeek(undefined);
    if (!result) throw new Error("expected a result");
    const source = "supplier_price_increase:raise_price";
    expect(
      judgePrediction({
        prediction: { profit: "up", customers: "up" },
        result,
        decisionSourceId: source,
      }).verdict,
    ).toBe("partly");
    expect(
      judgePrediction({
        prediction: { profit: "down", customers: "up" },
        result,
        decisionSourceId: source,
      }).verdict,
    ).toBe("different");
  });

  it("gives no verdict without a prediction, or when the decision's effects arrive later", () => {
    const result = priceRiseWeek(undefined);
    if (!result) throw new Error("expected a result");
    expect(
      judgePrediction({
        prediction: undefined,
        result,
        decisionSourceId: "supplier_price_increase:raise_price",
      }).verdict,
    ).toBeNull();

    // Switching supplier only pays off after a delay, so nothing can be judged yet.
    const run = atWeek(3);
    const id = deriveView(run).undecided.find((e) => e.definitionId === "supplier_price_increase")
      ?.instanceId as string;
    const after = deriveView(
      finishWeek(
        stageDecision(
          run,
          { eventInstanceId: id, optionId: "switch_supplier", prediction: { profit: "up" } },
          NOW,
        ),
        coffeeShopModel,
        NOW,
      ),
    ).lastResult;
    if (!after) throw new Error("expected a result");
    const judged = judgePrediction({
      prediction: { profit: "up" },
      result: after,
      decisionSourceId: "supplier_price_increase:switch_supplier",
    });
    expect(judged.arrivesLater).toBe(true);
    expect(judged.verdict).toBeNull();
  });

  it("measures only the decision's own contribution", () => {
    const result = priceRiseWeek(undefined);
    const customers = result?.trace.effects.find((e) => e.metric === "customers");
    expect(decisionContribution(customers, "supplier_price_increase:raise_price")).toBeLessThan(0);
    expect(decisionContribution(customers, "no:such")).toBe(0);
    expect(decisionContribution(undefined, "x")).toBe(0);
  });
});

describe("trace helpers over a whole run", () => {
  it("combines weeks so the drivers add up to the final value", () => {
    const view = deriveView(advance(createRun({ initial, seed: "combine", now: NOW }), 8));
    const profits = view.results.map((r) => r.trace.effects.find((e) => e.metric === "profit"));
    const combined = combineEffects(profits.filter((e): e is NonNullable<typeof e> => Boolean(e)));
    expect(combined).not.toBeNull();
    if (!combined) return;
    const last = view.snapshots[view.snapshots.length - 1];
    expect(combined.after).toBe(last?.metrics.profit);
    const sum = combined.drivers.reduce((acc, d) => acc + d.contribution, 0);
    expect(Math.abs(sum - combined.delta)).toBeLessThan(1e-6);
    expect(combineEffects([])).toBeNull();
    expect(driverRows(combined).length).toBeGreaterThan(0);
    expect(summarizeEffect(combined)).toMatch(/^Profit (rose|fell)/);
  });
});

describe("presentation", () => {
  it("lists an event's options with trade-offs, marking the default openly", () => {
    const def = findDefinition(coffeeShopModel, "supplier_price_increase");
    if (!def) throw new Error("missing event");
    const options = optionViews(def);
    expect(options).toHaveLength(4);
    expect(options.filter((o) => o.isDefault).map((o) => o.id)).toEqual(["keep_price"]);
    const raise = options.find((o) => o.id === "raise_price");
    expect(raise?.title).toBe("Raise your price by 6%");
    expect(raise?.tradeoffs.map((t) => t.label)).toContain("Margin improves");
    expect(raise?.tradeoffs.find((t) => t.id === "margin_up")?.direction).toBe("up");
  });

  it("has wording for every health reason the scoring can produce, and fills its placeholders", () => {
    for (const key of HEALTH_REASON_KEYS) {
      const template = strings[`health.${key}`];
      expect(template, `no wording for health.${key}`).toBeTruthy();
      const placeholders = [...(template ?? "").matchAll(/\{(\w+)\}/g)].map((m) => m[1] as string);
      const values = Object.fromEntries(placeholders.map((p) => [p, 12.345]));
      const rendered = healthReasonText({ key, values });
      expect(rendered).not.toMatch(/[{}]/);
    }
  });

  it("formats reason values readably", () => {
    expect(healthReasonText({ key: "cash.tight", values: { coverWeeks: 3.456 } })).toBe(
      "Cash covers only about 3.5 weeks of fixed costs.",
    );
    expect(healthReasonText({ key: "cash.comfortable", values: { coverWeeks: 14.2 } })).toBe(
      "Cash covers about 14 weeks of fixed costs.",
    );
    expect(healthReasonText({ key: "sales.slipping", values: { growthPct: -12.4 } })).toBe(
      "Sales are down about 12% on the weeks before.",
    );
  });

  it("names the dimensions and suggests business names per location", () => {
    expect(dimensionName("cash")).toBe("Cash");
    expect(suggestNames("university").length).toBeGreaterThanOrEqual(3);
    expect(suggestNames("unknown").length).toBeGreaterThan(0);
  });
});
