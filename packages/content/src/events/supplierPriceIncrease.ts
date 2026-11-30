import type { EventDefinition } from "@groundup/engine";

/**
 * Event 1 of 10 (STAGE0_PLAN.md §5). Teaches gross margin.
 *
 * Spec note: PRODUCT_SPEC/UX_SPEC describe an 11% bean price rise but show the new cost as
 * $1.78 (about +9.9%). 11% of $1.62 is $1.80. This definition uses 11%; reconcile the
 * spec copy in M2.
 *
 * The cost rise is a world change (onRaise) that happens whatever the user does. The
 * options are responses to it.
 */
export const supplierPriceIncrease: EventDefinition = {
  id: "supplier_price_increase",
  version: 1,
  category: "supplier",
  severity: "important",
  titleKey: "event.supplier_price_increase.title",
  summaryKey: "event.supplier_price_increase.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 1 }],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 2,
  expiresAfter: 2,
  defaultOptionId: "keep_price",
  onRaise: [
    {
      kind: "stat",
      target: "ingredientCost",
      mode: "multiply",
      value: 1.11,
      note: "supplier.cost_up",
    },
  ],
  options: [
    {
      id: "keep_price",
      labelKey: "option.supplier_price_increase.keep_price",
      tradeoffs: ["profit_down", "customers_unchanged"],
      effects: [],
    },
    {
      id: "raise_price",
      labelKey: "option.supplier_price_increase.raise_price",
      tradeoffs: ["margin_up", "demand_risk"],
      effects: [
        { kind: "stat", target: "price", mode: "multiply", value: 1.06, note: "pricing.raise" },
      ],
    },
    {
      id: "switch_supplier",
      labelKey: "option.supplier_price_increase.switch_supplier",
      tradeoffs: ["cost_down_later", "quality_risk"],
      effects: [
        {
          kind: "stat",
          target: "ingredientCost",
          mode: "multiply",
          value: { min: 0.86, max: 0.96 },
          delay: 2,
          note: "supplier.switch_savings",
        },
        {
          kind: "stat",
          target: "reputation",
          mode: "add",
          value: { min: -4, max: 1 },
          delay: 3,
          note: "supplier.quality_risk",
        },
      ],
    },
    {
      id: "reduce_portion",
      labelKey: "option.supplier_price_increase.reduce_portion",
      tradeoffs: ["cost_down_now", "customer_sentiment_risk"],
      effects: [
        {
          kind: "stat",
          target: "ingredientCost",
          mode: "multiply",
          value: 0.9,
          note: "portion.smaller",
        },
        {
          kind: "stat",
          target: "reputation",
          mode: "add",
          value: { min: -3, max: -1 },
          note: "portion.complaints",
        },
        { kind: "stat", target: "loyalty", mode: "add", value: -1.5, note: "portion.loyalty" },
      ],
    },
  ],
};
