import type { EventDefinition } from "@groundup/engine";
import { add, between, demandMod, expense, mul } from "../../fx";

/**
 * Online event 3 of 10. Teaches that paid reach is rented: the ad platform raises its prices,
 * the same spend finds fewer shoppers, and an audience you own (an email list) is the answer.
 */
export const adCostsRise: EventDefinition = {
  id: "ad_costs_rise",
  version: 1,
  category: "market",
  severity: "watch",
  titleKey: "event.ad_costs_rise.title",
  summaryKey: "event.ad_costs_rise.summary",
  preconditions: [
    { stat: "periodIndex", op: ">=", value: 3 },
    { stat: "marketing", op: ">=", value: 8_000 },
  ],
  baseProbability: 0.08,
  modifiers: [],
  cooldownPeriods: 4,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "keep_spending",
  onRaise: [demandMod(between(0.93, 0.97), 3, "ads.pricier")],
  options: [
    {
      id: "keep_spending",
      labelKey: "option.ad_costs_rise.keep_spending",
      tradeoffs: ["profit_down", "no_change"],
      effects: [],
    },
    {
      id: "cut_ads",
      labelKey: "option.ad_costs_rise.cut_ads",
      tradeoffs: ["cost_down_now", "traffic_down"],
      // Half the ads for three weeks, then back to the old level: the choice is about timing.
      effects: [mul("marketing", 0.5, "ads.cut"), mul("marketing", 2, "ads.resume", 3)],
    },
    {
      id: "build_email_list",
      labelKey: "option.ad_costs_rise.build_email_list",
      tradeoffs: ["retention_up_small", "upfront_cost", "slow"],
      effects: [
        expense(15_000, "email.setup"),
        add("loyalty", between(3, 6), "email.repeat_customers", 2),
      ],
    },
  ],
};
