import { archivedModels, coffeeShopModel, onlineStoreModel } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type { InitialConditions, ModelDefinition, Policy } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import { foreignWord } from "../testers/words";
import { coffeeProfile, onlineStoreProfile } from "./business";
import type { BusinessProfile } from "./business";
import { moneyTable } from "./moneyTable";

/**
 * "Where the money went" for both businesses. The one rule that matters: the lines add up to
 * the week's profit exactly, in every week of every kind of run, so the table can never disagree
 * with the number the player sees above it.
 */

const FIRST_COFFEE_RELEASE = "m-04919e6893218a";

/** Picks a different option each week, so the one-off sales, costs and fixed-cost changes appear. */
const rotating =
  (model: ModelDefinition, shift: number): Policy =>
  (state) =>
    state.activeEvents.map((event) => {
      const def = model.events.find((e) => e.id === event.definitionId);
      if (!def) throw new Error(`unknown event ${event.definitionId}`);
      const option = def.options[(state.periodIndex + shift) % def.options.length];
      if (!option) throw new Error(`no option for ${def.id}`);
      return { eventInstanceId: event.instanceId, optionId: option.id };
    });

const initialFor = (
  type: "coffee_shop" | "online_store",
  locationId: string,
  startingCash: number,
): InitialConditions => ({
  businessName: "Test",
  businessType: type,
  locationId,
  startingCash,
  startDate: "2026-01-05",
});

/** Every week of a spread of runs: each place, three seeds, three ways of playing. */
function weeksOf(
  model: ModelDefinition,
  type: "coffee_shop" | "online_store",
  cash: number,
  profile: BusinessProfile,
) {
  const weeks: {
    table: ReturnType<typeof moneyTable>;
    last: NonNullable<ReturnType<typeof lastOf>>;
  }[] = [];
  for (const locationId of Object.keys(model.locations)) {
    for (const seed of ["m-1", "m-2", "m-3"]) {
      for (const shift of [0, 1, 2]) {
        const game = runGame({
          initial: initialFor(type, locationId, cash),
          seed,
          model,
          policy: rotating(model, shift),
        });
        for (const result of game.results) {
          const last = lastOf(result);
          if (last) weeks.push({ table: moneyTable(last, model.params, profile), last });
        }
      }
    }
  }
  return weeks;
}
const lastOf = (result: { state: { last?: unknown } }) =>
  result.state.last as import("@groundup/engine").LastWeek | undefined;

const first = archivedModels().find((m) => m.hash === FIRST_COFFEE_RELEASE);

describe.each([
  ["the coffee shop (rules in use)", coffeeShopModel, "coffee_shop", 5_000_000, coffeeProfile],
  [
    "the first coffee release",
    first?.model ?? coffeeShopModel,
    "coffee_shop",
    5_000_000,
    coffeeProfile,
  ],
  ["the online store", onlineStoreModel, "online_store", 650_000, onlineStoreProfile],
] as const)("the money table for %s", (_name, model, type, cash, profile) => {
  const weeks = weeksOf(model, type, cash, profile);

  it("adds up to the week's profit exactly, in every week of every run", () => {
    expect(weeks.length).toBeGreaterThan(200);
    for (const { table, last } of weeks) {
      expect(table.profit).toBe(last.profit);
      expect(table.sales).toBe(last.customers * last.price);
      for (const r of table.rows) expect(Number.isInteger(r.amount)).toBe(true);
    }
  });

  it("shows money in as positive and money out as negative, never the other way", () => {
    for (const { table } of weeks) {
      for (const r of table.rows) {
        if (r.kind === "in") expect(r.amount).toBeGreaterThanOrEqual(0);
        else expect(r.amount).toBeLessThanOrEqual(0);
      }
    }
  });

  it("always has the standing lines, and leaves a line out only when it is zero and occasional", () => {
    for (const { table } of weeks) {
      const ids = table.rows.map((r) => r.id);
      for (const id of ["sales", "product", "wages", "rent", "marketing"]) {
        expect(ids).toContain(id);
      }
      for (const r of table.rows) {
        if (
          ["refunds", "one_off_sales", "one_off_cost", "fixed_changes", "one_off_expense"].includes(
            r.id,
          )
        ) {
          expect(r.amount).not.toBe(0);
        }
      }
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("uses only its own business's words", () => {
    const labels = [...new Set(weeks.flatMap(({ table }) => table.rows.map((r) => r.label)))];
    for (const label of labels) expect(foreignWord(type, label), label).toBeNull();
  });
});

describe("the coffee shop's lines", () => {
  const weeks = weeksOf(coffeeShopModel, "coffee_shop", 5_000_000, coffeeProfile);

  it("splits the fixed costs into the model's six named lines, in order, with card fees and no shipping", () => {
    const ids = (weeks[0]?.table.rows ?? []).map((r) => r.id);
    expect(ids).toEqual([
      "sales",
      "product",
      "fees",
      "wages",
      "rent",
      "fixed_utilities",
      "fixed_insurance",
      "fixed_pos_internet",
      "fixed_accounting_licences",
      "fixed_repairs_cleaning",
      "fixed_everything_else",
      "marketing",
    ]);
    const labels = (weeks[0]?.table.rows ?? []).map((r) => r.label);
    expect(labels).toContain("Card fees");
    expect(labels).toContain("Utilities (power, water, gas)");
    expect(labels).not.toContain("Shipping");
  });

  it("puts what events changed in fixed costs on its own line, and still adds up", () => {
    const changed = weeks.filter(
      ({ last }) => last.otherFixed !== coffeeShopModel.params.start.otherFixed,
    );
    expect(changed.length).toBeGreaterThan(0);
    for (const { table, last } of changed) {
      const line = table.rows.find((r) => r.id === "fixed_changes");
      expect(line?.amount).toBe(-(last.otherFixed - coffeeShopModel.params.start.otherFixed));
      expect(table.profit).toBe(last.profit);
    }
  });

  it("shows a one-off sale as its own money in, and its cost as its own money out", () => {
    const oneOff = weeks.filter(({ last }) => last.oneOffRevenue !== 0);
    expect(oneOff.length).toBeGreaterThan(0);
    for (const { table, last } of oneOff) {
      expect(table.rows.find((r) => r.id === "one_off_sales")?.amount).toBe(last.oneOffRevenue);
    }
  });
});

describe("the first coffee release (before card fees and named lines)", () => {
  const rules = first?.model;
  const weeks = rules ? weeksOf(rules, "coffee_shop", 5_000_000, coffeeProfile) : [];

  it("has one 'other fixed costs' line and no fee line, as it was played", () => {
    expect(weeks.length).toBeGreaterThan(0);
    for (const { table } of weeks) {
      const ids = table.rows.map((r) => r.id);
      expect(ids).toContain("fixed");
      expect(ids).not.toContain("fees");
      expect(ids.some((id) => id.startsWith("fixed_"))).toBe(false);
    }
  });
});

describe("the online store's lines", () => {
  const weeks = weeksOf(onlineStoreModel, "online_store", 650_000, onlineStoreProfile);

  it("shows shipping and payment fees, names its channel fee, and keeps a single fixed-cost line", () => {
    const ids = (weeks[0]?.table.rows ?? []).map((r) => r.id);
    expect(ids).toEqual(expect.arrayContaining(["shipping", "fees", "rent", "fixed"]));
    const labels = (weeks[0]?.table.rows ?? []).map((r) => r.label);
    expect(labels).toContain("Channel fee");
    expect(labels).toContain("Payment fees");
    expect(labels).toContain("Materials");
    expect(labels).not.toContain("Card fees");
  });

  it("shows refunds when orders came back, as money out", () => {
    const refunded = weeks.filter(({ last }) => (last.refunds ?? 0) > 0);
    expect(refunded.length).toBeGreaterThan(0);
    for (const { table, last } of refunded) {
      expect(table.rows.find((r) => r.id === "refunds")?.amount).toBe(-(last.refunds ?? 0));
    }
  });
});
