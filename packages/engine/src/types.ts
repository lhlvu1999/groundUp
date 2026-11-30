/**
 * Engine contracts. See ENGINE_SPEC.md §2-3.
 * Everything here must be JSON-serializable so runs can be stored and replayed.
 */

/** Integer minor units (cents). No floating point for money (ENGINE_SPEC.md §2.1). */
export type Cents = number;

// ─── Periods ───────────────────────────────────────────────────────────────

export interface Period {
  /** Simulation periods use "W01", "W02", ... Live periods use ISO ids later. */
  id: string;
  /** Zero-based simulation period index. */
  index: number;
  /** ISO date, inclusive. */
  start: string;
  /** ISO date, inclusive. */
  end: string;
  granularity: "week" | "month";
}

// ─── Metrics ───────────────────────────────────────────────────────────────

export type MetricKey =
  | "cash"
  | "revenue"
  | "cogs"
  | "labor"
  | "rent"
  | "otherFixed"
  | "marketing"
  | "oneOffExpense"
  | "grossProfit"
  | "profit"
  | "customers"
  | "price"
  | "unitCost"
  | "employees"
  | "receivables"
  | "payables"
  | "utilization"
  | "waitMinutes"
  | "lostCustomers"
  | "complaints";

export type MetricUnit = "cents" | "count" | "ratio" | "minutes";

/** Units of every metric value. Money metrics are integer cents. */
export const METRIC_UNITS: Record<MetricKey, MetricUnit> = {
  cash: "cents",
  revenue: "cents",
  cogs: "cents",
  labor: "cents",
  rent: "cents",
  otherFixed: "cents",
  marketing: "cents",
  oneOffExpense: "cents",
  grossProfit: "cents",
  profit: "cents",
  customers: "count",
  price: "cents",
  unitCost: "cents",
  employees: "count",
  receivables: "cents",
  payables: "cents",
  utilization: "ratio",
  waitMinutes: "minutes",
  lostCustomers: "count",
  complaints: "count",
};

export type MetricSource = "simulation" | "live_manual" | "live_csv" | "integration";

export type Completeness = "provided" | "derived" | "missing";

export interface MetricSnapshot {
  businessId: string;
  periodId: string;
  source: MetricSource;
  sourceVersion: string;
  currency: string;
  metrics: Partial<Record<MetricKey, number>>;
  completeness: Record<MetricKey, Completeness>;
}

// ─── Hidden state and causal trace ─────────────────────────────────────────

export type HiddenKey = "awareness" | "reputation" | "loyalty" | "morale";
export const HIDDEN_KEYS: readonly HiddenKey[] = ["awareness", "reputation", "loyalty", "morale"];

export type TraceMetric = MetricKey | HiddenKey;

export type DriverSource = "decision" | "event" | "state" | "random" | "model";

export interface SourceRef {
  source: DriverSource;
  sourceId: string;
}

export interface Driver extends SourceRef {
  /** Signed contribution to the effect's delta, in the metric's own unit. */
  contribution: number;
  /** Template key for the plain-language note, never free text. */
  note: string;
}

export interface Effect {
  metric: TraceMetric;
  before: number;
  after: number;
  /** after - before. Drivers sum to this (ENGINE_SPEC.md §3.4). */
  delta: number;
  drivers: Driver[];
}

export interface CausalTrace {
  periodId: string;
  effects: Effect[];
}

// ─── Model parameters ──────────────────────────────────────────────────────

export interface ParamMeta {
  source: "benchmark" | "rule_of_thumb" | "designer_estimate";
  confidence: "low" | "medium" | "high";
  note?: string;
}

export interface ModelParams {
  version: string;
  runLengthWeeks: number;
  /** Cash below this (negative) ends the run as bankrupt. */
  bankruptcyCashFloor: Cents;
  reference: {
    price: Cents;
    openHours: number;
    /**
     * Typical customers (orders) per week. Not used by the engine: the content lint and the bots
     * use it to size what a price or cost change is worth. Default 1000 (the coffee shop).
     */
    weeklyVolume?: number;
  };
  start: {
    price: Cents;
    /** Variable cost per customer served (ingredients, cup, etc.). */
    ingredientCost: Cents;
    employees: number;
    hoursPerEmployee: number;
    wage: Cents;
    openHours: number;
    marketing: Cents;
    otherFixed: Cents;
    awareness: number;
    reputation: number;
    loyalty: number;
    morale: number;
  };
  demand: {
    /** Fractional loss of demand per +100% price over reference. */
    priceSensitivity: number;
    marketingHalfSaturation: Cents;
    marketingMaxLift: number;
    marketingAwarenessGain: number;
    womRate: number;
    /** Half-width of the per-game market-fit multiplier on word of mouth (0 = every game identical). */
    marketFitSpread: number;
    awarenessDecay: number;
    reputationFloor: number;
    reputationSpan: number;
    loyaltyFloor: number;
    loyaltySpan: number;
    /** 12 monthly multipliers, January first. */
    seasonality: number[];
    noiseSpread: number;
  };
  capacity: {
    customersPerStaffHour: number;
    moraleFloor: number;
  };
  service: {
    baseWaitMinutes: number;
    waitKnee: number;
    waitCoefficient: number;
    maxWaitMinutes: number;
    waitTolerance: number;
    waitPenaltyPerMinute: number;
    lostPenalty: number;
    complaintRate: number;
    lostComplaintRate: number;
  };
  reputation: {
    rate: number;
    serviceWeight: number;
    valueWeight: number;
    valueBase: number;
    valuePricePenalty: number;
  };
  loyalty: { rate: number };
  morale: {
    rate: number;
    neutral: number;
    payWeight: number;
    workloadKnee: number;
    workloadWeight: number;
  };
  finance: { payrollTaxRate: number };
  /**
   * Optional: what `start.otherFixed` is made of (utilities, insurance and so on), for display and
   * for the realism review. It does not change the simulation, which uses `otherFixed` as one
   * number; the lines must add up to `start.otherFixed` (`validateModel` checks). Each line's
   * label is the content text `fixedline.<id>`.
   */
  otherFixedLines?: readonly { id: string; cents: Cents }[];
  /**
   * Optional: costs paid on every order (an online store). Absent for the coffee shop, which has
   * `cardFees` instead (and, in releases before that, nothing). When present, `unitCost` is the
   * product cost plus shipping plus the payment fee, so cost of goods includes them.
   */
  orderCosts?: {
    /** Share of the order price taken by the payment processor, e.g. 0.029. */
    paymentFeeRate: number;
    /** Flat payment fee per order. */
    paymentFeeFixed: Cents;
    /** Starting shipping cost per order paid by the seller (a lever: events can change it). */
    shippingPerOrder: Cents;
  };
  /**
   * Optional: card fees on every sale (a coffee shop). The same arithmetic as the payment fee in
   * `orderCosts` (a share of the price plus a flat amount), but with no shipping and none of the
   * online-store wording, so a counter business shows only what it has. Ignored when the model
   * has `orderCosts`. Absent in models released before it existed, which keeps their output exactly
   * as it was (they stay replayable from the kept releases). When present, `unitCost` includes it.
   */
  cardFees?: {
    /** Share of the sale price taken by the card processor, e.g. 0.026. */
    rate: number;
    /** Flat fee per sale. */
    fixed: Cents;
  };
  /**
   * Optional: some orders come back. The refund comes out of revenue; the product is not
   * resold in this version, and the shipping and payment fee on the order are lost.
   * Rate = baseRate + reputationSlope * (50 - reputation) / 100, kept within 0..maxRate:
   * a poor reputation means more returns.
   */
  returns?: {
    baseRate: number;
    reputationSlope: number;
    maxRate: number;
  };
  /**
   * Optional: the business holds stock (an online store). Absent for the coffee shop, whose
   * output must not change. Each week, after sales, it orders enough to reach a target
   * position of `demand x (lead time + buffer)` weeks, pays for the order at once, and the
   * goods arrive `lead time` weeks later. Sales cannot exceed the stock on hand, so a demand
   * spike or a late delivery means lost orders, and a big buffer means cash sitting on a shelf.
   * Cost of goods is the average cost of the stock, so a price change reaches profit only as
   * the old stock is used up. Returned items are not put back in stock in this version.
   */
  inventory?: {
    /** Items on the shelf on day one (already owned: not bought out of starting cash). */
    startUnits: number;
    /** Starting buffer, in weeks of demand held beyond what is on the way (a lever). */
    startBuffer: number;
    /** Starting weeks between ordering and arrival (a lever: events can slow a supplier). */
    leadTimeWeeks: number;
  };
  events: { maxNewPerPeriod: number; maxActive: number };
  /** Source and confidence for every numeric parameter, keyed by dotted path. */
  meta: Record<string, ParamMeta>;
}

export interface LocationDefinition {
  id: string;
  name: string;
  /** Weekly customers at full awareness, reference price and hours. */
  basePotentialCustomers: number;
  monthlyRent: Cents;
  /** Linear weekly growth of potential customers. */
  growthPerWeek: number;
  /** Multiplier on the global price sensitivity. */
  priceSensitivity: number;
  /** Multiplier on staffed capacity: smaller premises serve fewer customers per staff hour. Default 1. */
  capacityFactor?: number;
  /** Payment fee share for orders sold here; overrides the model's `orderCosts` (a marketplace charges more than your own site). */
  paymentFeeRate?: number;
  /** Flat payment fee per order sold here; overrides the model's `orderCosts`. */
  paymentFeeFixed?: Cents;
  /** Display ratings from 1 to 5 (UX_SPEC.md §6). */
  ratings: { traffic: number; rent: number; competition: number; growth: number };
}

// ─── Effects and events (data-driven; ENGINE_SPEC.md §3.5) ─────────────────

/** A number, or an inclusive range sampled with the seeded PRNG. */
export type Range = number | { min: number; max: number };

export interface Stats {
  // Levers
  price: Cents;
  ingredientCost: Cents;
  employees: number;
  hoursPerEmployee: number;
  wage: Cents;
  openHours: number;
  marketing: Cents;
  otherFixed: Cents;
  rent: Cents;
  /** Shipping cost per order. Present only when the model has `orderCosts`. */
  shippingCost?: Cents;
  /** Weeks of demand held as a buffer. Present only when the model has `inventory`. */
  stockBuffer?: number;
  /** Weeks between ordering stock and its arrival. Present only when the model has `inventory`. */
  leadTime?: number;
  /** Multiplier on customers served per staff hour (workflow improvements). */
  throughput: number;
  // Hidden (0..100)
  awareness: number;
  reputation: number;
  loyalty: number;
  morale: number;
}

export type StatTarget = keyof Stats;

export type EffectDefinition =
  | {
      kind: "stat";
      target: StatTarget;
      mode: "add" | "multiply";
      value: Range;
      delay?: number;
      note: string;
    }
  | { kind: "demand_mod"; factor: Range; duration: number; delay?: number; note: string }
  | {
      kind: "sale";
      revenue: Range;
      cost?: Range;
      /** Periods until the revenue is received in cash. Profit is recognized now. */
      cashDelay?: number;
      delay?: number;
      note: string;
    }
  | {
      kind: "expense";
      amount: Range;
      /** Periods until the expense is paid in cash. Profit impact is now. */
      cashDelay?: number;
      delay?: number;
      note: string;
    }
  | { kind: "cash"; amount: Range; delay?: number; note: string };

export type ComparisonOp = ">" | ">=" | "<" | "<=" | "==";

export type ConditionStat =
  "periodIndex" | "cash" | "utilization" | "waitMinutes" | "customers" | "profit" | StatTarget;

export interface Condition {
  stat: ConditionStat;
  op: ComparisonOp;
  value: number;
}

export type EventCategory =
  | "market"
  | "supplier"
  | "customer"
  | "employee"
  | "operations"
  | "economy"
  | "opportunity"
  | "finance"
  | "regulation"
  | "seasonal";

export type Severity = "info" | "watch" | "important" | "critical";

export interface EventOption {
  id: string;
  labelKey: string;
  /** Qualitative tags shown before the decision, never exact numbers. */
  tradeoffs: string[];
  effects: EffectDefinition[];
}

export interface EventDefinition {
  id: string;
  version: number;
  category: EventCategory;
  severity: Severity;
  titleKey: string;
  summaryKey: string;
  preconditions: Condition[];
  /** Probability per period before modifiers. */
  baseProbability: number;
  modifiers: { when: Condition; multiplier: number }[];
  cooldownPeriods: number;
  maxOccurrences: number;
  /** Always raised at this period index (used to teach core concepts early). */
  guaranteedAt?: number;
  /** Extra periods the user may defer before the default option applies. */
  expiresAfter: number;
  /** Option applied if the event expires undecided ("do nothing"). */
  defaultOptionId: string;
  /** World changes applied once when the event is raised, regardless of the response. */
  onRaise?: EffectDefinition[];
  options: EventOption[];
}

export interface ModelDefinition {
  params: ModelParams;
  locations: Record<string, LocationDefinition>;
  events: EventDefinition[];
}

// ─── Simulation state ──────────────────────────────────────────────────────

export type BusinessType = "coffee_shop" | "online_store";

export interface InitialConditions {
  businessId?: string;
  businessName: string;
  businessType: BusinessType;
  locationId: string;
  startingCash: Cents;
  /** ISO date of the first day of week 1 (a Monday). */
  startDate: string;
  currency?: string;
}

export interface SimEvent {
  instanceId: string;
  definitionId: string;
  definitionVersion: number;
  raisedAt: number;
  expiresAt: number;
  onRaiseApplied: boolean;
}

export interface ScheduledEffect {
  /** Stable id used to derive the effect's random stream. */
  key: string;
  applyAt: number;
  effect: EffectDefinition;
  source: SourceRef;
}

export interface DemandMod {
  id: string;
  factor: number;
  /** Active while periodIndex < expiresAt. */
  expiresAt: number;
  source: SourceRef;
  note: string;
}

export interface PendingCashFlow {
  dueAt: number;
  /** Positive: receivable to collect. Negative: payable to pay. */
  amount: Cents;
  kind: "receivable" | "payable";
  source: SourceRef;
  note: string;
}

export type DemandFactorKey =
  | "potential"
  | "awareness"
  | "reputation"
  | "loyalty"
  | "price"
  | "marketing"
  | "hours"
  | "season"
  | "events"
  | "noise"
  | "capacity"
  | "stock";

export interface LastWeek {
  periodIndex: number;
  customers: number;
  /** Unrounded customers served; used for attribution. */
  customersRaw: number;
  demandRaw: number;
  price: Cents;
  /** Cost per customer served: product cost, plus shipping and payment fee when the model has them. */
  unitCost: Cents;
  /** Shipping part of `unitCost`. Set only when the model has `orderCosts`. */
  shippingUnit?: Cents;
  /** Payment-fee part of `unitCost`. Set only when the model has `orderCosts` or `cardFees`. */
  feeUnit?: Cents;
  /** Items on hand at the end of the week, after sales and before what is on order arrives. Set only with `inventory`. */
  stockUnits?: number;
  /** What the items on hand cost, in cents. Set only with `inventory`. */
  stockValue?: Cents;
  /** Items ordered and not yet arrived. Set only with `inventory`. */
  pipelineUnits?: number;
  /** What the items on order cost, in cents (paid when ordered). Set only with `inventory`. */
  pipelineValue?: Cents;
  /** Money paid this week for stock ordered. Set only with `inventory`. */
  purchases?: Cents;
  /** Orders lost this week because the shelf was empty. Set only with `inventory`. */
  stockouts?: number;
  /** Orders returned this week. Set only when the model has `returns`. */
  returnedOrders?: number;
  /** Money refunded for returned orders (already taken out of `revenue`). Set only when the model has `returns`. */
  refunds?: Cents;
  /** Net of refunds. */
  revenue: Cents;
  oneOffRevenue: Cents;
  cogs: Cents;
  saleCost: Cents;
  labor: Cents;
  laborRaw: number;
  employees: number;
  hoursPerEmployee: number;
  wage: Cents;
  rent: Cents;
  otherFixed: Cents;
  marketing: Cents;
  oneOffExpense: Cents;
  profit: Cents;
  utilization: number;
  waitMinutes: number;
  lostCustomers: number;
  complaints: number;
  /** `stock` is present only when the model has `inventory`. */
  factors: Record<Exclude<DemandFactorKey, "stock">, number> & { stock?: number };
  eventMods: { id: string; factor: number; source: SourceRef }[];
}

export type RunStatus = "running" | "bankrupt" | "complete";

/** Stock on hand and on order. Present only for a model with `inventory`. */
export interface StockState {
  units: number;
  /** What the units on hand cost, in cents. Cost of goods is the average of this. */
  value: Cents;
  /** Orders placed and not yet arrived. */
  pipeline: { arriveAt: number; units: number; value: Cents }[];
}

export interface SimState {
  businessId: string;
  businessName: string;
  currency: string;
  locationId: string;
  startDate: string;
  /** Number of completed weeks. The next step() processes this week. */
  periodIndex: number;
  status: RunStatus;
  cash: Cents;
  stats: Stats;
  /** Most recent source that changed each lever; used to label drivers. */
  /** Hidden per-game multiplier on word of mouth, fixed at creation (how well the concept suits this place). */
  marketFit: number;
  provenance: Partial<Record<StatTarget, SourceRef>>;
  demandMods: DemandMod[];
  scheduled: ScheduledEffect[];
  pending: PendingCashFlow[];
  activeEvents: SimEvent[];
  eventHistory: Record<string, { count: number; lastRaisedAt: number }>;
  /** Only for a model with `inventory`. */
  stock?: StockState;
  last: LastWeek | null;
}

// ─── Inputs and outputs ────────────────────────────────────────────────────

export type Direction = "down" | "flat" | "up";

export interface Prediction {
  profit?: Direction;
  customers?: Direction;
}

export interface DecisionInput {
  eventInstanceId: string;
  optionId: string;
  prediction?: Prediction;
}

export interface AppliedDecision {
  eventInstanceId: string;
  definitionId: string;
  optionId: string;
  /** True when the event expired and its default option applied. */
  automatic: boolean;
  prediction?: Prediction;
}

export interface StepInput {
  state: SimState;
  decisions: DecisionInput[];
  seed: string;
  engineVersion: string;
  model: ModelDefinition;
}

export interface StepResult {
  state: SimState;
  period: Period;
  snapshot: MetricSnapshot;
  trace: CausalTrace;
  applied: AppliedDecision[];
  newEvents: SimEvent[];
}

/** Everything needed to rebuild a run (ENGINE_SPEC.md §3.2). */
export interface RunRecord {
  engineVersion: string;
  /**
   * The fingerprint of the model the run was played on (see `modelFingerprint` in the content
   * package). The engine does not read it; whoever replays the run uses it to pick the same model.
   * Absent on runs saved before runs were stamped.
   */
  modelHash?: string;
  seed: string;
  initial: InitialConditions;
  /** decisions[i] are the decisions supplied to the step that processed week i. */
  decisions: DecisionInput[][];
}
