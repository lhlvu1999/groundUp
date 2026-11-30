/**
 * A balance target: one business, with everything the balance tools need to play it. The tools
 * take a target instead of assuming the coffee shop, so the same Monte Carlo runs, bands and
 * goal analysis cover every business (ONLINE_STORE_PLAN.md O3).
 */
import {
  budgets as coffeeBudgets,
  coffeeShopModel,
  onlineStoreBudgets,
  onlineStoreModel,
} from "@groundup/content";
import type { BudgetOption } from "@groundup/content";
import type { BusinessType, InitialConditions, ModelDefinition } from "@groundup/engine";
import { BANDS, ONLINE_STORE_BANDS } from "./bands";
import type { Bands } from "./bands";

export interface BalanceTarget {
  id: BusinessType;
  label: string;
  model: ModelDefinition;
  budgets: readonly BudgetOption[];
  bands: Bands;
  /**
   * How much smaller this business's money amounts are than the coffee shop's (1 for coffee).
   * The bots weigh money against growth, so their idea of "a meaningful amount" scales with it.
   */
  moneyScale: number;
  /** Allowed share of typical bots reaching the goal at the Normal budget: [min, max]. */
  goalReachBand: readonly [number, number];
  businessName: string;
  initial(locationId: string, startingCash: number): InitialConditions;
}

const START_DATE = "2026-01-05";

export const coffeeTarget: BalanceTarget = {
  id: "coffee_shop",
  label: "Coffee shop",
  model: coffeeShopModel,
  budgets: coffeeBudgets,
  bands: BANDS,
  moneyScale: 1,
  goalReachBand: [0.15, 0.5],
  businessName: "Northstar Coffee",
  initial: (locationId, startingCash) => ({
    businessName: "Northstar Coffee",
    businessType: "coffee_shop",
    locationId,
    startingCash,
    startDate: START_DATE,
  }),
};

export const onlineStoreTarget: BalanceTarget = {
  id: "online_store",
  label: "Online store",
  model: onlineStoreModel,
  budgets: onlineStoreBudgets,
  bands: ONLINE_STORE_BANDS,
  // The Normal budget is $10,000 against the coffee shop's $50,000.
  moneyScale: 0.2,
  goalReachBand: [0.15, 0.5],
  businessName: "Hearth & Hand",
  initial: (locationId, startingCash) => ({
    businessName: "Hearth & Hand",
    businessType: "online_store",
    locationId,
    startingCash,
    startDate: START_DATE,
  }),
};

export const targets: readonly BalanceTarget[] = [coffeeTarget, onlineStoreTarget];

export function targetFor(id: string): BalanceTarget {
  const found = targets.find((t) => t.id === id);
  if (!found) {
    throw new Error(
      `Unknown business "${id}"; expected one of ${targets.map((t) => t.id).join(", ")}`,
    );
  }
  return found;
}
