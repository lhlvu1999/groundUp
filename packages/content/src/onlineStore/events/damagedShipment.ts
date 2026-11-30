import type { EventDefinition } from "@groundup/engine";
import { add, between, expense } from "../../fx";

/**
 * Online event 4 of 10. Teaches returns and reputation: a batch arrives broken, reviews
 * suffer, and more orders come back while reputation is low. More likely when the maker is
 * rushing (high utilization).
 */
export const damagedShipment: EventDefinition = {
  id: "damaged_shipment",
  version: 1,
  category: "operations",
  severity: "important",
  titleKey: "event.damaged_shipment.title",
  summaryKey: "event.damaged_shipment.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0.07,
  modifiers: [{ when: { stat: "utilization", op: ">=", value: 0.9 }, multiplier: 2 }],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "ignore",
  onRaise: [add("reputation", between(-6, -3), "damage.reputation_hit")],
  options: [
    {
      id: "replace_free",
      labelKey: "option.damaged_shipment.replace_free",
      tradeoffs: ["upfront_cost", "reputation_recovers"],
      effects: [
        expense(24_000, "damage.replacements"),
        add("reputation", between(2, 4), "damage.goodwill", 1),
      ],
    },
    {
      id: "refund_only",
      labelKey: "option.damaged_shipment.refund_only",
      tradeoffs: ["cost_now", "reputation_stays_low"],
      effects: [
        expense(12_000, "damage.refunds"),
        add("reputation", between(1, 3), "damage.goodwill", 1),
      ],
    },
    {
      id: "better_packaging",
      labelKey: "option.damaged_shipment.better_packaging",
      tradeoffs: ["upfront_cost", "ongoing_cost", "reputation_up_later"],
      effects: [
        expense(45_000, "damage.packaging_upgrade"),
        add("shippingCost", 40, "damage.extra_padding"),
        add("reputation", between(3, 5), "damage.fewer_breakages", 2),
      ],
    },
    {
      id: "ignore",
      labelKey: "option.damaged_shipment.ignore",
      tradeoffs: ["no_cost", "reputation_stays_low"],
      effects: [],
    },
  ],
};
