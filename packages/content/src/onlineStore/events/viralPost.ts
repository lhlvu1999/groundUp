import type { EventDefinition } from "@groundup/engine";
import { add, between, demandMod, expense, mul } from "../../fx";

/**
 * Online event 2 of 10. Teaches capacity and word of mouth: a post spreads, orders pour in
 * faster than one maker can pack them, and the people who wait leave unhappy reviews.
 * It also lifts awareness for good, which is the prize for coping.
 */
export const viralPost: EventDefinition = {
  id: "viral_post",
  version: 1,
  category: "market",
  severity: "important",
  titleKey: "event.viral_post.title",
  summaryKey: "event.viral_post.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0.08,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "ride_it_out",
  onRaise: [
    demandMod(between(1.5, 2), 2, "viral.demand"),
    add("awareness", between(3, 6), "viral.awareness"),
  ],
  options: [
    {
      id: "hire_helper",
      labelKey: "option.viral_post.hire_helper",
      tradeoffs: ["capacity_up", "labor_cost_up"],
      // A part-time helper: twelve more hours a week of making and packing.
      effects: [add("hoursPerEmployee", 12, "staffing.part_time_helper")],
    },
    {
      id: "boost_with_ads",
      labelKey: "option.viral_post.boost_with_ads",
      tradeoffs: ["traffic_up", "upfront_cost", "team_strain"],
      effects: [
        expense(25_000, "viral.ads_cost"),
        demandMod(between(1.08, 1.15), 2, "viral.ads_extra"),
        add("morale", -2, "viral.team_strain"),
      ],
    },
    {
      id: "raise_prices",
      labelKey: "option.viral_post.raise_prices",
      tradeoffs: ["margin_up", "demand_risk"],
      // Higher prices while demand is high, back to normal afterwards.
      effects: [
        mul("price", 1.08, "viral.price_up"),
        mul("price", 1 / 1.08, "viral.price_back", 3),
      ],
    },
    {
      id: "ride_it_out",
      labelKey: "option.viral_post.ride_it_out",
      tradeoffs: ["no_cost", "lost_sales_risk"],
      effects: [],
    },
  ],
};
