import type { EventDefinition } from "@groundup/engine";
import { add, between, demandMod, expense, mul } from "../fx";

/**
 * Event 4 of 10. Teaches price versus demand and margin protection.
 * The competitor's promotion is a world change that lasts several weeks; the options are
 * different ways to respond to it.
 */
export const competitorPromo: EventDefinition = {
  id: "competitor_promo",
  version: 1,
  category: "market",
  severity: "important",
  titleKey: "event.competitor_promo.title",
  summaryKey: "event.competitor_promo.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 4 }],
  baseProbability: 0.1,
  modifiers: [{ when: { stat: "reputation", op: "<=", value: 45 }, multiplier: 1.5 }],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "ignore",
  onRaise: [demandMod(between(0.88, 0.95), 6, "competitor.promo")],
  options: [
    {
      id: "match_price",
      labelKey: "option.competitor_promo.match_price",
      tradeoffs: ["customers_protected", "margin_down"],
      effects: [mul("price", 0.9, "pricing.match_competitor")],
    },
    {
      id: "loyalty_offer",
      labelKey: "option.competitor_promo.loyalty_offer",
      tradeoffs: ["loyalty_up", "upfront_cost"],
      effects: [expense(25_000, "offer.cost"), add("loyalty", between(4, 7), "offer.loyalty", 1)],
    },
    {
      id: "differentiate_quality",
      labelKey: "option.competitor_promo.differentiate_quality",
      tradeoffs: ["reputation_up", "cost_up", "price_up_slightly"],
      effects: [
        mul("ingredientCost", 1.06, "quality.better_beans"),
        mul("price", 1.03, "pricing.premium"),
        add("reputation", between(2, 4), "quality.reputation", 2),
      ],
    },
    {
      id: "ignore",
      labelKey: "option.competitor_promo.ignore",
      tradeoffs: ["traffic_down", "margin_kept"],
      effects: [],
    },
  ],
};
