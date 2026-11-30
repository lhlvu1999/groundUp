import type { EventDefinition } from "@groundup/engine";
import { add, mul } from "../../fx";

/**
 * Online event 11 of 11 (added with stock, O7). Teaches cash tied up in stock: a supplier
 * offers a discount for buying far more than you need. The saving is real; so is the money
 * sitting on a shelf, and a business short of cash can be sunk by a "bargain".
 *
 * The deal lasts five weeks: the price and the extra stock go back to normal after that.
 */
export const bulkMaterialsDeal: EventDefinition = {
  id: "bulk_materials_deal",
  version: 1,
  category: "supplier",
  severity: "watch",
  titleKey: "event.bulk_materials_deal.title",
  summaryKey: "event.bulk_materials_deal.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 7,
  expiresAfter: 1,
  defaultOptionId: "skip",
  options: [
    {
      id: "stock_up",
      labelKey: "option.bulk_materials_deal.stock_up",
      tradeoffs: ["margin_up", "stock_cash_tied", "stockout_risk_down"],
      effects: [
        mul("ingredientCost", 0.87, "bulk.discount"),
        add("stockBuffer", 2, "bulk.more_stock"),
        mul("ingredientCost", 1 / 0.87, "bulk.discount_ends", 5),
        add("stockBuffer", -2, "bulk.back_to_normal", 5),
      ],
    },
    {
      id: "take_some",
      labelKey: "option.bulk_materials_deal.take_some",
      tradeoffs: ["margin_up_small", "stock_cash_tied_small"],
      effects: [
        mul("ingredientCost", 0.94, "bulk.small_discount"),
        add("stockBuffer", 0.8, "bulk.some_more_stock"),
        mul("ingredientCost", 1 / 0.94, "bulk.discount_ends", 5),
        add("stockBuffer", -0.8, "bulk.back_to_normal", 5),
      ],
    },
    {
      id: "skip",
      labelKey: "option.bulk_materials_deal.skip",
      tradeoffs: ["cash_kept", "margin_kept"],
      effects: [],
    },
  ],
};
