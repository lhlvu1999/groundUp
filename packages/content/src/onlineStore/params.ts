import type { ModelParams, ParamMeta } from "@groundup/engine";

/**
 * Online Store model parameters: a small shop selling handmade home goods (candles, mugs,
 * prints) through one sales channel. See ONLINE_STORE_PLAN.md and playtest/BENCHMARKS_ONLINE.md.
 *
 * FIRST CUT (O2). Every number is a designer estimate until O3 (balance) and the realism
 * review by people who sell online. The `meta` block records source and confidence; the
 * benchmarks note says which figures have a source and which have none.
 *
 * How the shared engine's words map to a store:
 *   customers           orders
 *   ingredientCost      materials per item
 *   employees           people making and packing (hours and wage as usual)
 *   customersPerStaffHour   orders made and packed per working hour
 *   waitMinutes         DAYS until an order ships (the unit is shown as days)
 *   rent (location)     the sales channel's monthly fee for its tools
 *   marketing           weekly ad spend
 *   openHours           fixed at the reference value: a website never closes
 *   stock               items on the shelf, ordered ahead and paid for when ordered (O7)
 */

const estimate = (note: string): ParamMeta => ({
  source: "designer_estimate",
  confidence: "low",
  note,
});

export const onlineStoreParams: ModelParams = {
  version: "online-store-0.1.0",
  runLengthWeeks: 12,
  bankruptcyCashFloor: -100_000,
  // A website is always open, so opening hours never change demand: reference and start match.
  // weeklyVolume: a typical week is a few dozen orders, so a price or cost change is sized that way.
  reference: { price: 4500, openHours: 168, weeklyVolume: 40 },
  start: {
    price: 4500,
    // About 35% of the price in materials.
    ingredientCost: 1575,
    employees: 1,
    hoursPerEmployee: 30,
    wage: 1650,
    openHours: 168,
    marketing: 10_000,
    // Software, packaging supplies, tools and insurance: about $150 a week.
    otherFixed: 15_000,
    awareness: 2,
    reputation: 50,
    loyalty: 10,
    morale: 70,
  },
  demand: {
    // High enough that a price rise is a real trade-off in every channel (O3): below this a rise
    // simply pays on your own website, where shoppers compare less.
    priceSensitivity: 2.2,
    marketingHalfSaturation: 30_000,
    marketingMaxLift: 1.2,
    marketingAwarenessGain: 0.8,
    womRate: 0.1,
    marketFitSpread: 0.5,
    awarenessDecay: 0.01,
    reputationFloor: 0.7,
    reputationSpan: 0.6,
    loyaltyFloor: 0.8,
    loyaltySpan: 0.4,
    // Home goods: a January slump after the holidays, the gift season at the end of the year.
    seasonality: [0.92, 0.9, 0.93, 0.96, 1.0, 0.96, 0.92, 0.94, 1.0, 1.1, 1.3, 1.4],
    noiseSpread: 0.1,
  },
  // Handmade: the same people make and pack, so capacity is a few orders an hour.
  capacity: { customersPerStaffHour: 1.8, moraleFloor: 0.8 },
  // waitMinutes is days to ship for a store.
  service: {
    baseWaitMinutes: 1,
    waitKnee: 0.7,
    waitCoefficient: 20,
    maxWaitMinutes: 14,
    waitTolerance: 3,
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
  orderCosts: { paymentFeeRate: 0.029, paymentFeeFixed: 30, shippingPerOrder: 800 },
  returns: { baseRate: 0.1, reputationSlope: 0.15, maxRate: 0.35 },
  // A shelf: about three weeks of the opening trade on day one, a week of buffer, a week to restock.
  inventory: { startUnits: 30, startBuffer: 1, leadTimeWeeks: 1 },
  events: { maxNewPerPeriod: 2, maxActive: 5 },
  meta: {
    runLengthWeeks: {
      source: "rule_of_thumb",
      confidence: "high",
      note: "Product decision (a first quarter, as for the coffee shop)",
    },
    bankruptcyCashFloor: estimate("Small overdraft allowed before the business fails"),
    reference: estimate("Reference price for demand scaling; opening hours are fixed"),
    start: estimate("Starting lever values for a small handmade home-goods store"),
    "start.price": estimate("No source for average order value; a first guess"),
    "start.ingredientCost": estimate(
      "No source for materials as a share of price; about 35% chosen so margins land near the range reported for small shops",
    ),
    "start.wage": {
      source: "rule_of_thumb",
      confidence: "low",
      note: "A part-time maker and packer; not checked against data",
    },
    "start.openHours": {
      source: "rule_of_thumb",
      confidence: "high",
      note: "A website is always open: 168 hours, equal to the reference so it never changes demand",
    },
    "demand.priceSensitivity": estimate("Not calibrated; to be set in O3 and checked by sellers"),
    demand: estimate("Demand shape: awareness ramp, reputation, seasonality, ad spend"),
    "demand.seasonality": {
      source: "rule_of_thumb",
      confidence: "low",
      note: "Home goods sell most in the gift season; no data used",
    },
    capacity: estimate("Orders made and packed per working hour"),
    service: estimate("Days to ship and complaints as the team gets busy"),
    reputation: estimate("How service and value move reputation"),
    loyalty: estimate("How reputation builds repeat customers"),
    morale: estimate("Pay and workload effects on morale"),
    "finance.payrollTaxRate": {
      source: "rule_of_thumb",
      confidence: "medium",
      note: "Employer payroll costs on top of wages",
    },
    finance: estimate("Payroll cost multiplier"),
    "orderCosts.paymentFeeRate": {
      source: "benchmark",
      confidence: "high",
      note: "2.9% of the order for online cards (Stripe's published rate); a channel can set its own",
    },
    "orderCosts.paymentFeeFixed": {
      source: "benchmark",
      confidence: "high",
      note: "30 cents per online card payment (Stripe's published rate)",
    },
    "orderCosts.shippingPerOrder": {
      source: "benchmark",
      confidence: "medium",
      note: "About $8 for a 1 to 2 lb parcel, blended across zones (commercial and discounted USPS Ground Advantage rates)",
    },
    orderCosts: estimate("Costs paid on every order"),
    "returns.baseRate": {
      source: "benchmark",
      confidence: "low",
      note: "Home goods quoted between 8% and 23%; the low-middle taken because items are handmade and photographed",
    },
    returns: estimate("Returns rise when reputation is poor; the slope and cap are not sourced"),
    inventory: estimate(
      "Stock policy: order up to demand x (lead time + buffer). No source for how much stock a small handmade seller holds or how long its materials take to arrive",
    ),
    events: estimate("Event pacing limits"),
  },
};
