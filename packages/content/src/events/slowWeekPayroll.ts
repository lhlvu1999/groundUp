import type { EventDefinition } from "@groundup/engine";
import { add, between, cash, demandMod, expense, mul } from "../fx";

/**
 * Event 9 of 10. Teaches FIXED versus VARIABLE costs and CASH COVER: when sales dip,
 * rent and payroll do not. Guaranteed late in the run so players have enough history to
 * feel the squeeze, and likelier when cash is already tight.
 */
export const slowWeekPayroll: EventDefinition = {
  id: "slow_week_payroll",
  version: 1,
  category: "finance",
  severity: "important",
  titleKey: "event.slow_week_payroll.title",
  summaryKey: "event.slow_week_payroll.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 5 }],
  baseProbability: 0.1,
  modifiers: [{ when: { stat: "cash", op: "<=", value: 1_500_000 }, multiplier: 2.5 }],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 9,
  expiresAfter: 1,
  defaultOptionId: "wait_it_out",
  onRaise: [demandMod(between(0.8, 0.9), 2, "slow.fewer_customers")],
  options: [
    {
      id: "cut_hours",
      labelKey: "option.slow_week_payroll.cut_hours",
      tradeoffs: ["labor_cost_down", "capacity_down", "morale_down"],
      effects: [
        add("hoursPerEmployee", -4, "hours.cut"),
        add("morale", between(-4, -2), "hours.morale_hit"),
      ],
    },
    {
      id: "delay_supplier_payment",
      labelKey: "option.slow_week_payroll.delay_supplier_payment",
      tradeoffs: ["cash_now", "pay_later", "supplier_goodwill_risk"],
      effects: [
        // Cash only: nothing changes in profit, the bill is simply paid later.
        cash(55_000, "supplier.payment_deferred"),
        cash(-55_000, "supplier.payment_made", 3),
        mul("ingredientCost", 1.02, "supplier.lost_discount"),
      ],
    },
    {
      id: "run_promo",
      labelKey: "option.slow_week_payroll.run_promo",
      tradeoffs: ["traffic_up", "upfront_cost"],
      effects: [expense(27_000, "promo.cost"), demandMod(between(1.1, 1.18), 2, "promo.traffic")],
    },
    {
      id: "wait_it_out",
      labelKey: "option.slow_week_payroll.wait_it_out",
      tradeoffs: ["no_change", "cash_squeezed"],
      effects: [],
    },
  ],
};
