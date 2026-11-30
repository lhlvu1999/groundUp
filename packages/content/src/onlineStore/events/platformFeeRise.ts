import type { EventDefinition } from "@groundup/engine";
import { add, between, demandMod, expense } from "../../fx";

/**
 * Online event 5 of 10. Teaches fixed versus ongoing cost and renting your storefront: the
 * platform raises its monthly fee. Pay once to lock a lower rate, move (and lose sales while
 * you do), or accept it.
 */
export const platformFeeRise: EventDefinition = {
  id: "platform_fee_rise",
  version: 1,
  category: "finance",
  severity: "watch",
  titleKey: "event.platform_fee_rise.title",
  summaryKey: "event.platform_fee_rise.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 4 }],
  baseProbability: 0.07,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "accept",
  onRaise: [add("otherFixed", 2_500, "platform.fee_up")],
  options: [
    {
      id: "accept",
      labelKey: "option.platform_fee_rise.accept",
      tradeoffs: ["ongoing_cost", "no_risk"],
      effects: [],
    },
    {
      id: "pay_annual",
      labelKey: "option.platform_fee_rise.pay_annual",
      tradeoffs: ["cost_now", "cost_down_later"],
      effects: [
        expense(30_000, "platform.annual_prepay"),
        add("otherFixed", -2_000, "platform.annual_discount"),
      ],
    },
    {
      id: "switch_platform",
      labelKey: "option.platform_fee_rise.switch_platform",
      tradeoffs: ["upfront_cost", "sales_down", "cost_down_later"],
      effects: [
        expense(35_000, "platform.migration"),
        demandMod(between(0.85, 0.92), 2, "platform.migration_dip"),
        add("otherFixed", -3_000, "platform.cheaper", 1),
      ],
    },
  ],
};
