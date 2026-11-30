import type { EventDefinition } from "@groundup/engine";
import { add, between, sale } from "../fx";

/**
 * Event 5 of 10. Teaches PROFIT VERSUS CASH (the core "aha" moment in the UX spec).
 *
 * A large order is profitable, but the ingredients are bought now and the customer pays in
 * about 30 days (4 weeks). Profit rises immediately; cash falls first. With a small budget
 * this can leave a profitable business unable to cover its bills.
 *
 * Guaranteed early so every player meets it.
 */
export const cateringOrder: EventDefinition = {
  id: "catering_order",
  version: 1,
  category: "opportunity",
  severity: "watch",
  titleKey: "event.catering_order.title",
  summaryKey: "event.catering_order.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 4,
  expiresAfter: 1,
  defaultOptionId: "decline",
  options: [
    {
      id: "accept_full",
      labelKey: "option.catering_order.accept_full",
      tradeoffs: ["profit_up", "cash_tied_up", "team_strain"],
      effects: [
        sale(between(910_000, 1_020_000), "catering.full_order", {
          cost: between(550_000, 600_000),
          cashDelay: 4,
        }),
        add("morale", between(-2, -1), "catering.team_strain"),
      ],
    },
    {
      id: "accept_with_deposit",
      labelKey: "option.catering_order.accept_with_deposit",
      tradeoffs: ["profit_up_smaller", "less_cash_tied_up", "team_strain_small"],
      effects: [
        // A smaller order: half is paid up front, half in 30 days.
        // The customer negotiates a lower total price in exchange for the deposit.
        sale(300_000, "catering.deposit", { cost: 210_000 }),
        sale(300_000, "catering.balance", { cost: 180_000, cashDelay: 4 }),
        add("morale", -1, "catering.team_strain_small"),
      ],
    },
    {
      id: "partial",
      labelKey: "option.catering_order.partial",
      tradeoffs: ["profit_up_small", "cash_tied_up_small"],
      effects: [
        sale(between(455_000, 510_000), "catering.partial_order", {
          cost: between(275_000, 300_000),
          cashDelay: 4,
        }),
      ],
    },
    {
      id: "decline",
      labelKey: "option.catering_order.decline",
      tradeoffs: ["no_risk", "opportunity_missed"],
      effects: [],
    },
  ],
};
