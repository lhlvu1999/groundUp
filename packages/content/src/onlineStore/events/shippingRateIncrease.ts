import type { EventDefinition } from "@groundup/engine";
import { add, between, expense, mul } from "../../fx";

/**
 * Online event 1 of 10. Teaches that every order carries costs besides the product: the
 * carrier's rate rises on every parcel, whatever the player does, so the options are
 * responses to a cost that is already higher.
 */
export const shippingRateIncrease: EventDefinition = {
  id: "shipping_rate_increase",
  version: 1,
  category: "supplier",
  severity: "important",
  titleKey: "event.shipping_rate_increase.title",
  summaryKey: "event.shipping_rate_increase.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 1 }],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 2,
  expiresAfter: 2,
  defaultOptionId: "absorb",
  onRaise: [mul("shippingCost", 1.2, "shipping.rate_up")],
  options: [
    {
      id: "absorb",
      labelKey: "option.shipping_rate_increase.absorb",
      tradeoffs: ["profit_down", "customers_unchanged"],
      effects: [],
    },
    {
      id: "raise_prices",
      labelKey: "option.shipping_rate_increase.raise_prices",
      tradeoffs: ["margin_up", "demand_risk"],
      effects: [mul("price", 1.05, "pricing.raise")],
    },
    {
      id: "switch_carrier",
      labelKey: "option.shipping_rate_increase.switch_carrier",
      tradeoffs: ["cost_down_later", "delivery_risk"],
      effects: [
        expense(10_000, "shipping.switch_cost"),
        mul("shippingCost", between(0.84, 0.94), "shipping.switch_savings", 2),
        add("reputation", between(-7, 0), "shipping.slower_delivery", 3),
      ],
    },
    {
      id: "lighter_packaging",
      labelKey: "option.shipping_rate_increase.lighter_packaging",
      tradeoffs: ["upfront_cost", "cost_down_later"],
      effects: [
        expense(12_000, "shipping.packaging_cost"),
        mul("shippingCost", 0.93, "shipping.lighter_parcels", 1),
      ],
    },
  ],
};
