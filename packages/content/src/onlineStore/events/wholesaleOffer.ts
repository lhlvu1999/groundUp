import type { EventDefinition } from "@groundup/engine";
import { add, between, sale } from "../../fx";

/**
 * Online event 7 of 10. Teaches PROFIT VERSUS CASH, as the catering order does for the
 * coffee shop: a boutique wants a big wholesale order at about half the retail price and
 * pays 30 days after delivery, while the materials are bought now. Profit rises at once;
 * cash falls first. Guaranteed early so every player meets it.
 */
export const wholesaleOffer: EventDefinition = {
  id: "wholesale_offer",
  version: 1,
  category: "opportunity",
  severity: "watch",
  titleKey: "event.wholesale_offer.title",
  summaryKey: "event.wholesale_offer.summary",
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
      labelKey: "option.wholesale_offer.accept_full",
      tradeoffs: ["profit_up", "cash_tied_up", "team_strain"],
      effects: [
        sale(between(320_000, 340_000), "wholesale.full_order", {
          cost: between(255_000, 270_000),
          cashDelay: 4,
        }),
        add("morale", between(-2, -1), "wholesale.team_strain"),
      ],
    },
    {
      id: "accept_with_deposit",
      labelKey: "option.wholesale_offer.accept_with_deposit",
      tradeoffs: ["profit_up_smaller", "less_cash_tied_up", "team_strain_small"],
      effects: [
        // A smaller order, half paid up front: a lower total price in exchange for the deposit.
        sale(115_000, "wholesale.deposit", { cost: 92_000 }),
        sale(115_000, "wholesale.balance", { cost: 86_000, cashDelay: 4 }),
        add("morale", -1, "wholesale.team_strain_small"),
      ],
    },
    {
      id: "partial",
      labelKey: "option.wholesale_offer.partial",
      tradeoffs: ["profit_up_small", "cash_tied_up_small"],
      effects: [
        sale(between(165_000, 175_000), "wholesale.partial_order", {
          cost: between(130_000, 138_000),
          cashDelay: 4,
        }),
      ],
    },
    {
      id: "decline",
      labelKey: "option.wholesale_offer.decline",
      tradeoffs: ["no_risk", "opportunity_missed"],
      effects: [],
    },
  ],
};
