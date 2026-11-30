import type { EventDefinition } from "@groundup/engine";
import { add, between, demandMod, expense, mul } from "../../fx";

/**
 * Online event 9 of 10. Teaches competition on price versus on difference: a seller copies
 * your best designs and undercuts you. Matching the price protects sales and thins the margin;
 * standing out costs money now.
 */
export const copycatSeller: EventDefinition = {
  id: "copycat_seller",
  version: 1,
  category: "market",
  severity: "important",
  titleKey: "event.copycat_seller.title",
  summaryKey: "event.copycat_seller.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 4 }],
  baseProbability: 0.08,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "ignore",
  onRaise: [demandMod(between(0.82, 0.9), 5, "copycat.undercut")],
  options: [
    {
      id: "match_price",
      labelKey: "option.copycat_seller.match_price",
      tradeoffs: ["customers_protected", "margin_down"],
      effects: [
        mul("price", 0.97, "pricing.match_copycat"),
        demandMod(between(1.08, 1.14), 4, "copycat.price_recovery"),
      ],
    },
    {
      id: "new_designs",
      labelKey: "option.copycat_seller.new_designs",
      tradeoffs: ["reputation_up_later", "upfront_cost", "slow"],
      effects: [
        expense(30_000, "copycat.new_designs"),
        add("reputation", between(2, 4), "copycat.stand_out", 2),
        demandMod(between(1.08, 1.16), 4, "copycat.fresh_range", 2),
      ],
    },
    {
      id: "ignore",
      labelKey: "option.copycat_seller.ignore",
      tradeoffs: ["margin_kept", "traffic_down"],
      effects: [],
    },
  ],
};
