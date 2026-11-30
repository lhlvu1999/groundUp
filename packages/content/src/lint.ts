import type {
  EffectDefinition,
  EventDefinition,
  ModelParams,
  Range,
  StatTarget,
} from "@groundup/engine";

/**
 * Static dominance lint (ENGINE_SPEC.md §3.5): within one event, no option may be at least
 * as good as another on every dimension and strictly better on one. Such an option makes
 * the decision a puzzle with a single answer, which the product promises not to do.
 *
 * Impacts are estimated from the authored effects (midpoints of ranges) over the length
 * of a run. It is deliberately simple. It catches free lunches and dud options; the Monte
 * Carlo harness (M3) tests real strategic dominance by simulation.
 */

export type ImpactDim =
  "profit" | "cashNow" | "demand" | "capacity" | "reputation" | "loyalty" | "morale" | "awareness";

export type ImpactVector = Record<ImpactDim, number>;

const DIMS: readonly ImpactDim[] = [
  "profit",
  "cashNow",
  "demand",
  "capacity",
  "reputation",
  "loyalty",
  "morale",
  "awareness",
];

/** Differences smaller than this are treated as equal. */
const TOLERANCE: ImpactVector = {
  profit: 1000, // $10
  cashNow: 1000, // $10
  demand: 1, // one point-week of demand
  capacity: 0.5,
  reputation: 0.5,
  loyalty: 0.5,
  morale: 0.5,
  awareness: 0.5,
};

/**
 * Weeks of run-rate profit counted beyond the end of the run. Matches RUN_RATE_WEEKS in the
 * balance harness, so the lint values an option the way the balance score does.
 */
export const VALUATION_TAIL_WEEKS = 12;

/** Used when a model does not say what a typical week looks like (`reference.weeklyVolume`). */
const DEFAULT_CUSTOMERS_PER_WEEK = 1000;

const mid = (r: Range): number => (typeof r === "number" ? r : (r.min + r.max) / 2);

const zero = (): ImpactVector => ({
  profit: 0,
  cashNow: 0,
  demand: 0,
  capacity: 0,
  reputation: 0,
  loyalty: 0,
  morale: 0,
  awareness: 0,
});

export function estimateImpact(effects: EffectDefinition[], params: ModelParams): ImpactVector {
  const v = zero();
  const horizon = params.runLengthWeeks + VALUATION_TAIL_WEEKS;
  const { start } = params;
  const volume = params.reference.weeklyVolume ?? DEFAULT_CUSTOMERS_PER_WEEK;
  const staffHours = start.employees * start.hoursPerEmployee;
  const payroll = 1 + params.finance.payrollTaxRate;

  const startOf: Record<StatTarget, number> = {
    price: start.price,
    ingredientCost: start.ingredientCost,
    employees: start.employees,
    hoursPerEmployee: start.hoursPerEmployee,
    wage: start.wage,
    openHours: start.openHours,
    marketing: start.marketing,
    otherFixed: start.otherFixed,
    rent: 0,
    shippingCost: params.orderCosts?.shippingPerOrder ?? 0,
    stockBuffer: params.inventory?.startBuffer ?? 0,
    leadTime: params.inventory?.leadTimeWeeks ?? 0,
    throughput: 1,
    awareness: 0,
    reputation: 0,
    loyalty: 0,
    morale: 0,
  };

  for (const effect of effects) {
    const delay = effect.delay ?? 0;
    const weeks = Math.max(0, horizon - delay);

    switch (effect.kind) {
      case "stat": {
        const x = mid(effect.value);
        const base = startOf[effect.target];
        const delta = effect.mode === "add" ? x : base * (x - 1);
        const fraction = base > 0 ? delta / base : 0;
        switch (effect.target) {
          case "price":
            v.profit += delta * volume * weeks;
            v.demand += -fraction * 100 * params.demand.priceSensitivity * weeks;
            break;
          case "ingredientCost":
          case "shippingCost":
            v.profit -= delta * volume * weeks;
            break;
          case "wage":
            v.profit -= delta * staffHours * payroll * weeks;
            v.morale += fraction * 100 * params.morale.payWeight;
            break;
          case "employees":
            v.profit -= delta * start.hoursPerEmployee * start.wage * payroll * weeks;
            v.capacity += fraction * 100;
            break;
          case "hoursPerEmployee":
            v.profit -= delta * start.employees * start.wage * payroll * weeks;
            v.capacity += fraction * 100;
            break;
          case "openHours":
            v.demand +=
              (Math.sqrt((params.reference.openHours + delta) / params.reference.openHours) - 1) *
              100 *
              weeks;
            break;
          case "marketing": {
            // Spending less saves money but buys less demand and less awareness. Without this,
            // "cut your ads" would look like a free lunch next to "keep spending".
            v.profit -= delta * weeks;
            const { marketingMaxLift: lift, marketingHalfSaturation: half } = params.demand;
            const before = start.marketing;
            const after = Math.max(0, before + delta);
            const liftAt = (m: number): number => 1 + (lift * m) / (m + half);
            const gainAt = (m: number): number =>
              (params.demand.marketingAwarenessGain * m) / (m + half);
            v.demand += (liftAt(after) / liftAt(before) - 1) * 100 * weeks;
            v.awareness += (gainAt(after) - gainAt(before)) * weeks;
            break;
          }
          case "stockBuffer":
            // More buffer ties cash up on the shelf at once, and protects against empty shelves.
            if (delay === 0) v.cashNow -= delta * volume * start.ingredientCost;
            // Fewer lost orders for as many weeks as the extra buffer lasts (the reversal, later,
            // takes the same amount back off for the weeks after it).
            v.demand += delta * weeks;
            break;
          case "leadTime":
            // A longer wait for stock means more empty shelves, for as long as it lasts.
            v.demand -= delta * weeks;
            break;
          case "otherFixed":
          case "rent":
            v.profit -= delta * weeks;
            break;
          case "throughput":
            v.capacity += (effect.mode === "add" ? x : x - 1) * 100;
            break;
          case "awareness":
          case "reputation":
          case "loyalty":
          case "morale":
            if (effect.mode === "add") v[effect.target] += x;
            break;
        }
        break;
      }
      case "demand_mod": {
        const active = Math.min(effect.duration, weeks);
        v.demand += (mid(effect.factor) - 1) * 100 * active;
        break;
      }
      case "sale": {
        const revenue = mid(effect.revenue);
        const cost = effect.cost === undefined ? 0 : mid(effect.cost);
        v.profit += revenue - cost;
        if (delay === 0) {
          v.cashNow += -cost + ((effect.cashDelay ?? 0) > 0 ? 0 : revenue);
        }
        break;
      }
      case "expense": {
        const amount = mid(effect.amount);
        v.profit -= amount;
        if (delay === 0 && (effect.cashDelay ?? 0) === 0) v.cashNow -= amount;
        break;
      }
      case "cash": {
        if (delay === 0) v.cashNow += mid(effect.amount);
        break;
      }
    }
  }
  return v;
}

/** True if `a` is at least as good as `b` everywhere and clearly better somewhere. */
export function dominates(a: ImpactVector, b: ImpactVector): boolean {
  let strictlyBetter = false;
  for (const dim of DIMS) {
    const diff = a[dim] - b[dim];
    if (diff < -TOLERANCE[dim]) return false;
    if (diff > TOLERANCE[dim]) strictlyBetter = true;
  }
  return strictlyBetter;
}

export interface DominanceFinding {
  dominant: string;
  dominated: string;
}

export function findDominatedOptions(
  event: EventDefinition,
  params: ModelParams,
): DominanceFinding[] {
  const impacts = event.options.map((o) => ({
    id: o.id,
    impact: estimateImpact(o.effects, params),
  }));
  const findings: DominanceFinding[] = [];
  for (const a of impacts) {
    for (const b of impacts) {
      if (a.id !== b.id && dominates(a.impact, b.impact)) {
        findings.push({ dominant: a.id, dominated: b.id });
      }
    }
  }
  return findings;
}
