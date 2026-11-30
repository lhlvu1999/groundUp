import type { EventDefinition } from "@groundup/engine";
import { add, between, expense, mul } from "../fx";

/**
 * Event 10 of 10. Teaches retention versus margin: rewards cost money on every sale but
 * build repeat customers. Only offered once there is a customer base to retain.
 */
export const loyaltyProgram: EventDefinition = {
  id: "loyalty_program",
  version: 1,
  category: "opportunity",
  severity: "info",
  titleKey: "event.loyalty_program.title",
  summaryKey: "event.loyalty_program.summary",
  preconditions: [
    { stat: "periodIndex", op: ">=", value: 4 },
    { stat: "customers", op: ">=", value: 300 },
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
      labelKey: "option.loyalty_program.launch",
      tradeoffs: ["retention_up", "margin_down", "upfront_cost"],
      effects: [
        expense(41_000, "loyalty.setup_cost"),
        mul("ingredientCost", 1.025, "loyalty.reward_cost"),
        add("loyalty", between(9, 14), "loyalty.retention", 2),
      ],
    },
    {
      id: "pilot_small",
      labelKey: "option.loyalty_program.pilot_small",
      tradeoffs: ["retention_up_small", "margin_down_small", "low_risk"],
      effects: [
        expense(11_000, "loyalty.pilot_cost"),
        mul("ingredientCost", 1.01, "loyalty.pilot_reward_cost"),
        add("loyalty", between(4, 7), "loyalty.pilot_retention", 2),
      ],
    },
    {
      id: "skip",
      labelKey: "option.loyalty_program.skip",
      tradeoffs: ["margin_kept", "no_retention_boost"],
      effects: [],
    },
  ],
};
