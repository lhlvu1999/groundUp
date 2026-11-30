import type { EventDefinition } from "@groundup/engine";
import { add, between, demandMod, expense, mul } from "../fx";

/**
 * Event 8 of 10. Teaches reputation as a hidden asset: it moves slowly, cannot be seen
 * directly, and affects demand. Far more likely after long waits.
 */
export const viralReview: EventDefinition = {
  id: "viral_review",
  version: 1,
  category: "customer",
  severity: "important",
  titleKey: "event.viral_review.title",
  summaryKey: "event.viral_review.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0.06,
  modifiers: [{ when: { stat: "waitMinutes", op: ">=", value: 5 }, multiplier: 4 }],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "ignore",
  onRaise: [
    add("reputation", between(-8, -4), "review.reputation_hit"),
    demandMod(between(0.93, 0.97), 2, "review.fewer_new_customers"),
  ],
  options: [
    {
      id: "respond_publicly",
      labelKey: "option.viral_review.respond_publicly",
      tradeoffs: ["reputation_recovers", "staff_time", "slow"],
      effects: [
        expense(4_500, "review.reply_staff_time"),
        add("reputation", between(2, 4), "review.public_reply", 1),
        add("loyalty", 1, "review.public_reply_loyalty", 1),
      ],
    },
    {
      id: "offer_promotion",
      labelKey: "option.viral_review.offer_promotion",
      tradeoffs: ["reputation_recovers", "upfront_cost", "traffic_up_briefly"],
      effects: [
        expense(18_000, "review.promotion_cost"),
        add("reputation", between(3, 5), "review.promotion_goodwill", 1),
        demandMod(between(1.03, 1.07), 2, "review.promotion_traffic"),
      ],
    },
    {
      id: "improve_service",
      labelKey: "option.viral_review.improve_service",
      tradeoffs: ["capacity_up_later", "upfront_cost", "reputation_recovers"],
      effects: [
        expense(55_000, "review.training_cost"),
        mul("throughput", 1.05, "review.faster_service", 2),
        add("reputation", between(2, 4), "review.service_reputation", 2),
      ],
    },
    {
      id: "ignore",
      labelKey: "option.viral_review.ignore",
      tradeoffs: ["no_cost", "reputation_stays_low"],
      effects: [],
    },
  ],
};
