import type { ModelParams, ParamMeta } from "@groundup/engine";

/**
 * Coffee Shop model parameters.
 *
 * M3: the values below were tuned against the balance bands (`pnpm balance`), by random and
 * local search over: awareness ramp, loyalty, capacity per staff hour, wage, fixed costs,
 * market-fit spread, noise, and price sensitivity. They are tuned to hit design targets,
 * not calibrated to real data. See STAGE0_PLAN.md M3.
 *
 * PROVISIONAL (M1). Every number here is a designer estimate until reviewed against real
 * data (ENGINE_SPEC.md §3.6, STAGE0_PLAN.md M2). The `meta` block records the source and
 * confidence of each parameter. Group-level entries cover every parameter beneath them;
 * a more specific path overrides its group.
 */

const estimate = (note: string): ParamMeta => ({
  source: "designer_estimate",
  confidence: "low",
  note,
});

export const coffeeShopParams: ModelParams = {
  version: "coffee-shop-0.1.0",
  runLengthWeeks: 12,
  bankruptcyCashFloor: -200_000,
  reference: { price: 500, openHours: 70 },
  start: {
    price: 500,
    // From the spec's worked example: $5.00 price, $1.62 cost.
    ingredientCost: 162,
    employees: 3,
    hoursPerEmployee: 30,
    wage: 2050,
    openHours: 70,
    marketing: 15_000,
    otherFixed: 75_000,
    awareness: 4,
    reputation: 50,
    loyalty: 20,
    morale: 70,
  },
  demand: {
    // Elastic enough that raising price is a genuine trade-off: a +6% price loses about 9% of
    // customers. Below ~1.5 (the profit-maximizing point at a 68% gross margin) price rises
    // always pay, which makes pricing a free lunch rather than a decision.
    priceSensitivity: 1.5,
    marketingHalfSaturation: 20_000,
    marketingMaxLift: 0.25,
    marketingAwarenessGain: 3.3,
    womRate: 0.39,
    // Hidden per-game luck: how well the concept suits this place (1 +/- spread).
    marketFitSpread: 0.63,
    awarenessDecay: 0.01,
    reputationFloor: 0.7,
    reputationSpan: 0.6,
    loyaltyFloor: 0.7,
    loyaltySpan: 0.36,
    seasonality: [1.04, 1.02, 1.0, 0.98, 0.97, 0.95, 0.94, 0.95, 1.0, 1.03, 1.05, 1.07],
    noiseSpread: 0.085,
  },
  // 14 until the card fee went in; with the fee "always cheap" won 59% of scenarios (limit 55%)
  // and 18% of typical bots reached the goal (30% before). 16 gives back 52% and 30%. Not from a
  // source: it is a design adjustment, and a question for the realism reviewers.
  capacity: { customersPerStaffHour: 16, moraleFloor: 0.69 },
  service: {
    baseWaitMinutes: 2,
    waitKnee: 0.6,
    waitCoefficient: 30,
    maxWaitMinutes: 20,
    waitTolerance: 4,
    waitPenaltyPerMinute: 6,
    lostPenalty: 60,
    complaintRate: 0.02,
    lostComplaintRate: 0.05,
  },
  reputation: {
    rate: 0.15,
    serviceWeight: 0.7,
    valueWeight: 0.3,
    valueBase: 65,
    valuePricePenalty: 100,
  },
  loyalty: { rate: 0.045 },
  morale: { rate: 0.2, neutral: 70, payWeight: 0.5, workloadKnee: 0.9, workloadWeight: 0.5 },
  finance: { payrollTaxRate: 0.1 },
  // What the $750 a week of "other fixed costs" is made of. The simulation uses the total; these
  // lines are for display and review, and `validateModel` checks that they add up to it. Only
  // utilities, insurance and POS/internet have a published range; the rest are estimates.
  otherFixedLines: [
    { id: "utilities", cents: 21_000 },
    { id: "insurance", cents: 8_000 },
    { id: "pos_internet", cents: 6_000 },
    { id: "accounting_licences", cents: 7_000 },
    { id: "repairs_cleaning", cents: 14_000 },
    { id: "everything_else", cents: 19_000 },
  ],
  // Card fees, paid on every sale (a share of the price plus a flat amount).
  cardFees: { rate: 0.026, fixed: 15 },
  events: { maxNewPerPeriod: 2, maxActive: 5 },
  meta: {
    runLengthWeeks: {
      source: "rule_of_thumb",
      confidence: "high",
      note: "Product decision (Stage 0)",
    },
    bankruptcyCashFloor: estimate("Small overdraft allowed before the business fails"),
    reference: estimate("Reference price and opening hours for demand scaling"),
    start: estimate("Starting lever values for a typical small coffee shop"),
    "start.ingredientCost": {
      source: "rule_of_thumb",
      confidence: "medium",
      note: "Matches the spec's worked example ($1.62 on a $5.00 drink, ~32% cost of goods)",
    },
    "start.wage": {
      source: "benchmark",
      confidence: "medium",
      note: "Typical US barista wage; verify against current data",
    },
    "demand.priceSensitivity": {
      source: "rule_of_thumb",
      confidence: "low",
      note: "Tuned in M3: below about 1.5 a price rise always pays at this margin, so pricing stops being a decision",
    },
    demand: estimate("Demand shape: awareness ramp, reputation, seasonality, marketing"),
    capacity: estimate("Throughput per staffed hour"),
    service: estimate("Wait time and complaint response to utilization"),
    reputation: estimate("How service quality and value move reputation"),
    loyalty: estimate("How reputation builds repeat customers"),
    morale: estimate("Pay and workload effects on morale"),
    "finance.payrollTaxRate": {
      source: "rule_of_thumb",
      confidence: "medium",
      note: "Employer payroll costs on top of wages",
    },
    finance: estimate("Payroll cost multiplier"),
    otherFixedLines: estimate(
      "The $750 a week split into named lines. Utilities ($910 a month), insurance ($347) and POS plus internet ($260) sit inside published ranges ($500 to $2,500; $200 to $500; $100 to $500 for technology), all from vendor blogs; the other three lines have no source",
    ),
    "otherFixedLines.everything_else": estimate(
      "The least supported line: it is what is left of the $750 after the named ones. Ask owners what belongs here, or whether the total is too high",
    ),
    cardFees: estimate("Card fees on each sale"),
    "cardFees.rate": {
      source: "benchmark",
      confidence: "medium",
      note: "2.6% of the sale: Square's listed in-person rate in 2026 (Stripe Terminal lists 2.7%, Toast 2.49% to 3.09%). Treats every sale as a card sale",
    },
    "cardFees.fixed": {
      source: "benchmark",
      confidence: "medium",
      note: "15 cents per card sale: Square's listed in-person rate (sources disagree on Stripe: 5 to 10 cents). On a $5 drink the fee is about 28 cents, 5.6% of the price",
    },
    events: estimate("Event pacing limits"),
  },
};

/** Looks up a parameter's source: the most specific matching path wins. */
export function metaFor(params: ModelParams, path: string): ParamMeta | undefined {
  const parts = path.split(".");
  for (let n = parts.length; n >= 1; n--) {
    const found = params.meta[parts.slice(0, n).join(".")];
    if (found) return found;
  }
  return undefined;
}
