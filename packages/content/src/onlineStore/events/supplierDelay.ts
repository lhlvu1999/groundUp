import type { EventDefinition } from "@groundup/engine";
import { add, expense, mul } from "../../fx";

/**
 * Online event 8 of 11. Teaches supply risk: the supplier slows down, so every order of
 * materials takes two weeks longer to arrive for three weeks. Nothing breaks at once: the shelf
 * simply empties if you were running lean, and the orders you cannot fill are lost.
 */
export const supplierDelay: EventDefinition = {
  id: "supplier_delay",
  version: 2,
  category: "supplier",
  severity: "important",
  titleKey: "event.supplier_delay.title",
  summaryKey: "event.supplier_delay.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0.07,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "wait_it_out",
  onRaise: [
    add("leadTime", 2, "delay.slower_supplier"),
    add("leadTime", -2, "delay.supplier_recovers", 3),
  ],
  options: [
    {
      id: "rush_freight",
      labelKey: "option.supplier_delay.rush_freight",
      tradeoffs: ["upfront_cost", "stockout_risk_down"],
      effects: [
        expense(15_000, "delay.rush_freight"),
        add("leadTime", -1, "delay.rush_speeds_up"),
        add("leadTime", 1, "delay.rush_ends", 3),
      ],
    },
    {
      id: "backup_supplier",
      labelKey: "option.supplier_delay.backup_supplier",
      tradeoffs: ["cost_up", "stockout_risk_down"],
      effects: [
        mul("ingredientCost", 1.04, "delay.backup_costs"),
        add("leadTime", -1, "delay.backup_is_quicker"),
        add("leadTime", 1, "delay.backup_ends", 3),
      ],
    },
    {
      id: "extra_stock",
      labelKey: "option.supplier_delay.extra_stock",
      tradeoffs: ["stock_cash_tied", "stockout_risk_down"],
      effects: [
        add("stockBuffer", 1.5, "delay.cover_the_gap"),
        add("stockBuffer", -1.5, "delay.back_to_normal", 4),
      ],
    },
    {
      id: "wait_it_out",
      labelKey: "option.supplier_delay.wait_it_out",
      tradeoffs: ["no_cost", "stockout_risk"],
      effects: [],
    },
  ],
};
