import type { EventDefinition } from "@groundup/engine";
import { add, between, demandMod, expense, mul } from "../../fx";

/**
 * Online event 6 of 11. Teaches planning for a season you can see coming: the gift rush starts
 * next week, so whatever you do about it (stock up, advertise, charge more) is decided while
 * there is still time to act. Stock ordered now arrives next week, just as the rush begins.
 * Guaranteed in week 5 (the second week of February).
 */
export const valentinesRush: EventDefinition = {
  id: "valentines_rush",
  version: 2,
  category: "seasonal",
  severity: "watch",
  titleKey: "event.valentines_rush.title",
  summaryKey: "event.valentines_rush.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 4 }],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 5,
  expiresAfter: 1,
  defaultOptionId: "do_nothing",
  // The rush starts next week, not this one.
  onRaise: [demandMod(between(1.25, 1.4), 2, "gifts.demand", 1)],
  options: [
    {
      id: "stock_up_early",
      labelKey: "option.valentines_rush.stock_up_early",
      tradeoffs: ["stock_cash_tied", "stockout_risk_down"],
      effects: [
        add("stockBuffer", 1.5, "gifts.stock_up"),
        add("stockBuffer", -1.5, "gifts.stock_normal", 3),
      ],
    },
    {
      id: "gift_ads",
      labelKey: "option.valentines_rush.gift_ads",
      tradeoffs: ["traffic_up_briefly", "upfront_cost"],
      effects: [
        expense(10_000, "gifts.ads_cost"),
        demandMod(between(1.12, 1.22), 2, "gifts.ads_demand", 1),
      ],
    },
    {
      id: "seasonal_pricing",
      labelKey: "option.valentines_rush.seasonal_pricing",
      tradeoffs: ["margin_up", "demand_risk"],
      // Higher prices for the rush, back to normal afterwards.
      effects: [
        mul("price", 1.08, "gifts.seasonal_price", 1),
        mul("price", 1 / 1.08, "gifts.price_back", 3),
      ],
    },
    {
      id: "do_nothing",
      labelKey: "option.valentines_rush.do_nothing",
      tradeoffs: ["no_cost", "stockout_risk"],
      effects: [],
    },
  ],
};
