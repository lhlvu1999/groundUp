/**
 * Test-only model. Deliberately separate from @groundup/content so that tuning the real
 * game never breaks the engine's golden tests. Not exported from the package index.
 */
import type {
  EventDefinition,
  InitialConditions,
  LocationDefinition,
  ModelDefinition,
  ModelParams,
} from "../types";

export const testParams: ModelParams = {
  version: "test-1",
  runLengthWeeks: 12,
  bankruptcyCashFloor: -200_000,
  reference: { price: 500, openHours: 70 },
  start: {
    price: 500,
    ingredientCost: 162,
    employees: 3,
    hoursPerEmployee: 30,
    wage: 1600,
    openHours: 70,
    marketing: 15_000,
    otherFixed: 35_000,
    awareness: 10,
    reputation: 50,
    loyalty: 20,
    morale: 70,
  },
  demand: {
    priceSensitivity: 0.65,
    marketingHalfSaturation: 20_000,
    marketingMaxLift: 0.25,
    marketingAwarenessGain: 3,
    womRate: 0.35,
    marketFitSpread: 0,
    awarenessDecay: 0.01,
    reputationFloor: 0.7,
    reputationSpan: 0.6,
    loyaltyFloor: 0.9,
    loyaltySpan: 0.2,
    seasonality: [1.04, 1.02, 1.0, 0.98, 0.97, 0.95, 0.94, 0.95, 1.0, 1.03, 1.05, 1.07],
    noiseSpread: 0.05,
  },
  capacity: { customersPerStaffHour: 22, moraleFloor: 0.85 },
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
  loyalty: { rate: 0.04 },
  morale: { rate: 0.2, neutral: 70, payWeight: 0.5, workloadKnee: 0.9, workloadWeight: 0.5 },
  finance: { payrollTaxRate: 0.1 },
  events: { maxNewPerPeriod: 2, maxActive: 5 },
  meta: {},
};

export const testLocation: LocationDefinition = {
  id: "test_loc",
  name: "Test Location",
  basePotentialCustomers: 2400,
  monthlyRent: 520_000,
  growthPerWeek: 0.004,
  priceSensitivity: 1,
  ratings: { traffic: 5, rent: 5, competition: 4, growth: 5 },
};

const supplierPriceIncrease: EventDefinition = {
  id: "supplier_price_increase",
  version: 1,
  category: "supplier",
  severity: "important",
  titleKey: "event.supplier_price_increase.title",
  summaryKey: "event.supplier_price_increase.summary",
  preconditions: [],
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
    { id: "keep_price", labelKey: "option.keep_price", tradeoffs: ["profit_down"], effects: [] },
    {
      id: "raise_price",
      labelKey: "option.raise_price",
      tradeoffs: ["margin_up", "demand_risk"],
      effects: [
        { kind: "stat", target: "price", mode: "multiply", value: 1.06, note: "pricing.raise" },
      ],
    },
    {
      id: "switch_supplier",
      labelKey: "option.switch_supplier",
      tradeoffs: ["cost_down_later", "quality_risk"],
      effects: [
        {
          kind: "stat",
          target: "ingredientCost",
          mode: "multiply",
          value: { min: 0.88, max: 0.97 },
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
  ],
};

const cateringOrder: EventDefinition = {
  id: "catering_order",
  version: 1,
  category: "opportunity",
  severity: "watch",
  titleKey: "event.catering_order.title",
  summaryKey: "event.catering_order.summary",
  preconditions: [],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 4,
  expiresAfter: 1,
  defaultOptionId: "decline",
  options: [
    {
      id: "accept",
      labelKey: "option.accept_order",
      tradeoffs: ["profit_up", "cash_tied_up"],
      effects: [
        {
          kind: "sale",
          revenue: 300_000,
          cost: 180_000,
          cashDelay: 3,
          note: "catering.order",
        },
      ],
    },
    { id: "decline", labelKey: "option.decline_order", tradeoffs: [], effects: [] },
  ],
};

const saturdayRush: EventDefinition = {
  id: "saturday_rush",
  version: 1,
  category: "operations",
  severity: "watch",
  titleKey: "event.saturday_rush.title",
  summaryKey: "event.saturday_rush.summary",
  preconditions: [{ stat: "periodIndex", op: ">=", value: 3 }],
  baseProbability: 0.15,
  modifiers: [{ when: { stat: "utilization", op: ">=", value: 0.8 }, multiplier: 2 }],
  cooldownPeriods: 3,
  maxOccurrences: 3,
  expiresAfter: 1,
  defaultOptionId: "do_nothing",
  onRaise: [
    { kind: "demand_mod", factor: { min: 1.12, max: 1.22 }, duration: 3, note: "rush.demand" },
  ],
  options: [
    {
      id: "add_staff",
      labelKey: "option.add_staff",
      tradeoffs: ["capacity_up", "labor_cost_up"],
      effects: [
        { kind: "stat", target: "employees", mode: "add", value: 1, note: "staffing.hire" },
      ],
    },
    { id: "do_nothing", labelKey: "option.do_nothing", tradeoffs: [], effects: [] },
  ],
};

/** Covers expense, payable and cash-only effects. Kept out of testModel so golden runs stay stable. */
const equipmentBreakdown: EventDefinition = {
  id: "equipment_breakdown",
  version: 1,
  category: "operations",
  severity: "important",
  titleKey: "event.equipment_breakdown.title",
  summaryKey: "event.equipment_breakdown.summary",
  preconditions: [],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 1,
  expiresAfter: 1,
  defaultOptionId: "repair_now",
  options: [
    {
      id: "repair_now",
      labelKey: "option.repair_now",
      tradeoffs: ["cash_down_now"],
      effects: [{ kind: "expense", amount: 120_000, note: "repair.paid" }],
    },
    {
      id: "repair_on_credit",
      labelKey: "option.repair_on_credit",
      tradeoffs: ["cash_later"],
      effects: [{ kind: "expense", amount: 120_000, cashDelay: 2, note: "repair.on_credit" }],
    },
    {
      id: "borrow",
      labelKey: "option.borrow",
      tradeoffs: ["cash_up", "debt"],
      effects: [{ kind: "cash", amount: 500_000, note: "loan.proceeds" }],
    },
  ],
};

export const testModel: ModelDefinition = {
  params: testParams,
  locations: { [testLocation.id]: testLocation },
  events: [supplierPriceIncrease, cateringOrder, saturdayRush],
};

export const testInitial: InitialConditions = {
  businessName: "Test Cafe",
  businessType: "coffee_shop",
  locationId: testLocation.id,
  startingCash: 5_000_000,
  startDate: "2026-01-05",
};

/** testModel plus the equipment breakdown event. */
export const financeModel: ModelDefinition = {
  ...testModel,
  events: [...testModel.events, equipmentBreakdown],
};

// ─── Online store (per-order costs and returns) ────────────────────────────

/** testParams plus shipping, payment fees and returns, at online-store prices. Test-only numbers. */
export const onlineParams: ModelParams = {
  ...testParams,
  version: "test-online-1",
  reference: { price: 4500, openHours: 70 },
  start: { ...testParams.start, price: 4500, ingredientCost: 1575 },
  orderCosts: { paymentFeeRate: 0.029, paymentFeeFixed: 30, shippingPerOrder: 800 },
  returns: { baseRate: 0.1, reputationSlope: 0.2, maxRate: 0.4 },
};

/** A carrier raises its rates; the seller may pass part of it on in the price. */
const shippingRateRise: EventDefinition = {
  id: "shipping_rate_rise",
  version: 1,
  category: "supplier",
  severity: "important",
  titleKey: "event.shipping_rate_rise.title",
  summaryKey: "event.shipping_rate_rise.summary",
  preconditions: [],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  guaranteedAt: 2,
  expiresAfter: 2,
  defaultOptionId: "absorb",
  onRaise: [
    {
      kind: "stat",
      target: "shippingCost",
      mode: "multiply",
      value: 1.25,
      note: "shipping.rate_up",
    },
  ],
  options: [
    { id: "absorb", labelKey: "option.absorb", tradeoffs: ["profit_down"], effects: [] },
    {
      id: "raise_price",
      labelKey: "option.raise_price",
      tradeoffs: ["margin_up", "demand_risk"],
      effects: [
        { kind: "stat", target: "price", mode: "multiply", value: 1.06, note: "pricing.raise" },
      ],
    },
  ],
};

export const onlineModel: ModelDefinition = {
  params: onlineParams,
  locations: { [testLocation.id]: testLocation },
  events: [shippingRateRise, supplierPriceIncrease, cateringOrder],
};

export const onlineInitial: InitialConditions = {
  businessName: "Test Candles",
  businessType: "online_store",
  locationId: testLocation.id,
  startingCash: 50_000_000,
  startDate: "2026-01-05",
};

// ─── Online store with stock ───────────────────────────────────────────────

/** onlineParams plus a shelf. Test-only numbers. */
export const stockParams: ModelParams = {
  ...onlineParams,
  version: "test-stock-1",
  inventory: { startUnits: 30, startBuffer: 1, leadTimeWeeks: 1 },
};

const baseEvent = {
  version: 1,
  category: "market" as const,
  severity: "important" as const,
  preconditions: [],
  baseProbability: 0,
  modifiers: [],
  cooldownPeriods: 0,
  maxOccurrences: 1,
  expiresAfter: 1,
  defaultOptionId: "nothing",
};

/** Demand jumps for one week: more than a normal shelf can supply. */
const demandSpike: EventDefinition = {
  ...baseEvent,
  id: "demand_spike",
  titleKey: "event.demand_spike.title",
  summaryKey: "event.demand_spike.summary",
  guaranteedAt: 3,
  onRaise: [{ kind: "demand_mod", factor: 3, duration: 1, note: "spike.demand" }],
  options: [
    { id: "nothing", labelKey: "option.nothing", tradeoffs: [], effects: [] },
    {
      id: "hold_more",
      labelKey: "option.hold_more",
      tradeoffs: ["cash_down_now"],
      effects: [{ kind: "stat", target: "stockBuffer", mode: "add", value: 2, note: "stock.more" }],
    },
  ],
};

/** The supplier slows down for three weeks. */
const slowSupplier: EventDefinition = {
  ...baseEvent,
  id: "slow_supplier",
  titleKey: "event.slow_supplier.title",
  summaryKey: "event.slow_supplier.summary",
  guaranteedAt: 2,
  onRaise: [
    { kind: "stat", target: "leadTime", mode: "add", value: 2, note: "supplier.slower" },
    {
      kind: "stat",
      target: "leadTime",
      mode: "add",
      value: -2,
      delay: 3,
      note: "supplier.recovers",
    },
  ],
  options: [
    { id: "nothing", labelKey: "option.nothing", tradeoffs: [], effects: [] },
    {
      id: "pay_rush",
      labelKey: "option.pay_rush",
      tradeoffs: ["cost_now"],
      effects: [{ kind: "expense", amount: 5_000, note: "supplier.rush" }],
    },
  ],
};

/** The supplier raises its price 30%. */
const materialsRise: EventDefinition = {
  ...baseEvent,
  id: "materials_rise",
  titleKey: "event.materials_rise.title",
  summaryKey: "event.materials_rise.summary",
  guaranteedAt: 2,
  onRaise: [
    {
      kind: "stat",
      target: "ingredientCost",
      mode: "multiply",
      value: 1.3,
      note: "supplier.cost_up",
    },
  ],
  options: [
    { id: "nothing", labelKey: "option.nothing", tradeoffs: [], effects: [] },
    {
      id: "pay_rush",
      labelKey: "option.pay_rush",
      tradeoffs: ["cost_now"],
      effects: [{ kind: "expense", amount: 5_000, note: "supplier.rush" }],
    },
  ],
};

export const stockModel: ModelDefinition = {
  params: stockParams,
  locations: { [testLocation.id]: testLocation },
  events: [demandSpike, slowSupplier],
};

/** stockModel with the price rise instead (for the average-cost tests). */
export const stockPriceModel: ModelDefinition = { ...stockModel, events: [materialsRise] };

export const stockInitial: InitialConditions = { ...onlineInitial, businessName: "Test Shelf" };
