import type { EventDefinition } from "@groundup/engine";
import { add, between, demandMod, expense } from "../fx";

/**
 * Event 7 of 10. Teaches demand variability: part of the swings in a business are outside
 * the owner's control, and the question is whether to spend to soften them.
 */
export const coldSnap: EventDefinition = {
  id: "cold_snap",
  version: 1,
  category: "seasonal",
  severity: "info",
  titleKey: "event.cold_snap.title",
  summaryKey: "event.cold_snap.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 2 }],
  baseProbability: 0.1,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "do_nothing",
  onRaise: [demandMod(between(0.92, 0.98), 3, "weather.fewer_walk_ins")],
  options: [
    {
      id: "promote_hot_drinks",
      labelKey: "option.cold_snap.promote_hot_drinks",
      tradeoffs: ["traffic_recovers", "upfront_cost"],
      effects: [
        expense(20_000, "promo.hot_drinks_cost"),
        demandMod(between(1.04, 1.09), 3, "promo.hot_drinks_demand"),
      ],
    },
    {
      id: "warm_up_the_shop",
      labelKey: "option.cold_snap.warm_up_the_shop",
      tradeoffs: ["reputation_up_later", "upfront_cost"],
      effects: [
        expense(30_000, "comfort.heaters_cost"),
        add("reputation", between(1, 3), "comfort.reputation", 1),
      ],
    },
    {
      id: "do_nothing",
      labelKey: "option.cold_snap.do_nothing",
      tradeoffs: ["traffic_down", "no_cost"],
      effects: [],
    },
  ],
};
