import type { EventDefinition } from "@groundup/engine";
import { add, between, mul } from "../fx";

/**
 * Event 3 of 10. Teaches the staffing trade-off (cost now versus morale and turnover).
 * More likely when the team is overworked or morale is already low.
 */
export const baristaRaise: EventDefinition = {
  id: "barista_raise",
  version: 1,
  category: "employee",
  severity: "watch",
  titleKey: "event.barista_raise.title",
  summaryKey: "event.barista_raise.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0.1,
  modifiers: [
    { when: { stat: "utilization", op: ">=", value: 0.9 }, multiplier: 2.5 },
    { when: { stat: "morale", op: "<=", value: 55 }, multiplier: 2 },
  ],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 2,
  defaultOptionId: "decline",
  options: [
    {
      id: "grant",
      labelKey: "option.barista_raise.grant",
      tradeoffs: ["labor_cost_up", "morale_up"],
      effects: [
        mul("wage", 1.08, "pay.raise_full"),
        add("morale", between(4, 6), "pay.morale_boost"),
      ],
    },
    {
      id: "partial",
      labelKey: "option.barista_raise.partial",
      tradeoffs: ["labor_cost_up_small", "morale_slightly_up"],
      effects: [
        mul("wage", 1.04, "pay.raise_partial"),
        add("morale", between(1, 2), "pay.morale_small"),
      ],
    },
    {
      id: "decline",
      labelKey: "option.barista_raise.decline",
      tradeoffs: ["labor_cost_flat", "morale_down", "turnover_risk"],
      effects: [
        add("morale", between(-5, -3), "pay.morale_hit"),
        // Uncertain: roughly even odds a barista leaves two weeks later.
        add("employees", between(-1, 0), "pay.turnover", 2),
      ],
    },
    {
      id: "schedule_perks",
      labelKey: "option.barista_raise.schedule_perks",
      tradeoffs: ["morale_up", "flexibility_cost"],
      effects: [
        add("morale", between(2, 3), "pay.morale_perks"),
        mul("throughput", 0.98, "pay.flexible_schedules"),
      ],
    },
  ],
};
