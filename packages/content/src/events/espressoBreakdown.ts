import type { EventDefinition } from "@groundup/engine";
import { add, between, demandMod, expense, mul } from "../fx";

/**
 * Event 6 of 10. Teaches one-off versus ongoing cost, and the cost of risk.
 * More likely later in the run as equipment ages.
 */
export const espressoBreakdown: EventDefinition = {
  id: "espresso_breakdown",
  version: 1,
  category: "operations",
  severity: "important",
  titleKey: "event.espresso_breakdown.title",
  summaryKey: "event.espresso_breakdown.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0.06,
  modifiers: [{ when: { stat: "periodIndex", op: ">=", value: 8 }, multiplier: 2 }],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "limited_menu",
  options: [
    {
      id: "repair_now",
      labelKey: "option.espresso_breakdown.repair_now",
      tradeoffs: ["cost_now", "short_disruption"],
      effects: [
        expense(between(120_000, 185_000), "repair.paid"),
        demandMod(between(0.92, 0.97), 1, "repair.downtime"),
      ],
    },
    {
      id: "rent_machine",
      labelKey: "option.espresso_breakdown.rent_machine",
      tradeoffs: ["low_upfront", "ongoing_cost"],
      effects: [
        expense(33_000, "rental.setup"),
        add("otherFixed", 10_000, "rental.weekly"),
        demandMod(between(0.95, 0.99), 1, "rental.downtime"),
      ],
    },
    {
      id: "buy_new_financed",
      labelKey: "option.espresso_breakdown.buy_new_financed",
      tradeoffs: ["better_equipment", "ongoing_cost", "debt"],
      effects: [
        expense(53_000, "machine.down_payment"),
        add("otherFixed", 12_000, "machine.loan_payments"),
        mul("throughput", 1.04, "machine.faster", 1),
        demandMod(between(0.92, 0.97), 1, "machine.downtime"),
      ],
    },
    {
      id: "limited_menu",
      labelKey: "option.espresso_breakdown.limited_menu",
      tradeoffs: ["sales_down", "cheaper_repair_later"],
      effects: [
        demandMod(between(0.86, 0.93), 3, "limited.sales_drop"),
        expense(between(95_000, 130_000), "limited.repair_later", { delay: 3 }),
      ],
    },
  ],
};
