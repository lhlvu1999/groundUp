import type { EventDefinition } from "@groundup/engine";
import { add, between, expense, mul } from "../../fx";

/**
 * Online event 10 of 10. Teaches retention: it costs less to sell to someone who bought
 * before than to win a new shopper with an ad. Rewards cost margin on every order.
 */
export const repeatCustomerRewards: EventDefinition = {
  id: "repeat_customer_rewards",
  version: 1,
  category: "opportunity",
  severity: "watch",
  titleKey: "event.repeat_customer_rewards.title",
  summaryKey: "event.repeat_customer_rewards.summary",
  preconditions: [
    { stat: "periodIndex", op: ">=", value: 4 },
    { stat: "customers", op: ">=", value: 25 },
  ],
  baseProbability: 0.12,
  modifiers: [],
  cooldownPeriods: 3,
  maxOccurrences: 2,
  expiresAfter: 2,
  defaultOptionId: "skip",
  options: [
    {
      id: "launch",
      labelKey: "option.repeat_customer_rewards.launch",
      tradeoffs: ["retention_up", "margin_down", "upfront_cost"],
      effects: [
        expense(15_000, "rewards.setup_cost"),
        mul("ingredientCost", 1.03, "rewards.discount_cost"),
        add("loyalty", between(14, 22), "rewards.retention", 2),
      ],
    },
    {
      id: "pilot_small",
      labelKey: "option.repeat_customer_rewards.pilot_small",
      tradeoffs: ["retention_up_small", "margin_down_small", "low_risk"],
      effects: [
        expense(5_000, "rewards.pilot_cost"),
        mul("ingredientCost", 1.015, "rewards.pilot_discount_cost"),
        add("loyalty", between(6, 10), "rewards.pilot_retention", 2),
      ],
    },
    {
      id: "skip",
      labelKey: "option.repeat_customer_rewards.skip",
      tradeoffs: ["margin_kept", "no_retention_boost"],
      effects: [],
    },
  ],
};
