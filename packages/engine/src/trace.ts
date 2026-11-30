import { EPSILON, lmdi } from "./attribution";
import type { FactorRatio } from "./attribution";
import type { EffectContext, LedgerEntry } from "./effects";
import type { WeekComputation } from "./week";
import { HIDDEN_KEYS } from "./types";
import type {
  CausalTrace,
  DemandFactorKey,
  Driver,
  Effect,
  LastWeek,
  Period,
  SimState,
  SourceRef,
  TraceMetric,
} from "./types";

/**
 * Builds the causal trace for one step (ENGINE_SPEC.md §3.4).
 *
 * Every effect's drivers sum to its delta. Multiplicative quantities are split with
 * LMDI; additive ones are split term by term. Any remaining residual (integer rounding,
 * clamping) is reported as an explicit "rounding" driver so the sum is always exact.
 */

const MODEL = (id: string): SourceRef => ({ source: "model", sourceId: id });
const STATE = (id: string): SourceRef => ({ source: "state", sourceId: id });

function addDriver(list: Driver[], source: SourceRef, contribution: number, note: string): void {
  if (Math.abs(contribution) > EPSILON) {
    list.push({ ...source, contribution, note });
  }
}

function finalize(metric: TraceMetric, before: number, after: number, drivers: Driver[]): Effect {
  const delta = after - before;
  const residual = delta - drivers.reduce((acc, d) => acc + d.contribution, 0);
  addDriver(drivers, MODEL("rounding"), residual, `${metric}.rounding`);
  drivers.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
  return { metric, before, after, delta, drivers };
}

/** One-off items: current entries by source, plus the roll-off of last week's total. */
function oneOffDrivers(
  list: Driver[],
  entries: LedgerEntry[],
  prevTotal: number,
  sign: 1 | -1,
  note: string,
): void {
  for (const entry of entries) {
    addDriver(list, entry.source, sign * entry.amount, note);
  }
  addDriver(list, MODEL("one_off_rolloff"), -sign * prevTotal, `${note}_rolloff`);
}

function customersEffect(prev: SimState, cur: SimState): Effect {
  const prevLast = prev.last;
  const curLast = cur.last as LastWeek;
  const before = prevLast?.customers ?? 0;
  const after = curLast.customers;
  const drivers: Driver[] = [];

  const sources: Record<string, { source: SourceRef; note: string }> = {
    potential: { source: MODEL("market_growth"), note: "customers.market_growth" },
    awareness: { source: STATE("awareness"), note: "customers.awareness" },
    reputation: { source: STATE("reputation"), note: "customers.reputation" },
    loyalty: { source: STATE("loyalty"), note: "customers.loyalty" },
    price: { source: cur.provenance.price ?? STATE("price"), note: "customers.price" },
    marketing: {
      source: cur.provenance.marketing ?? STATE("marketing"),
      note: "customers.marketing",
    },
    hours: {
      source: cur.provenance.openHours ?? STATE("open_hours"),
      note: "customers.open_hours",
    },
    season: { source: MODEL("seasonality"), note: "customers.season" },
    noise: { source: { source: "random", sourceId: "weekly_variation" }, note: "customers.noise" },
    capacity: { source: STATE("capacity"), note: "customers.capacity_limit" },
    stock: { source: STATE("stock"), note: "customers.stock_limit" },
  };

  let attribution: ReturnType<typeof lmdi> = null;
  const modSources = new Map<string, SourceRef>();
  if (prevLast) {
    const factorKeys = (Object.keys(curLast.factors) as DemandFactorKey[]).filter(
      (k) => k !== "events",
    );
    const factors: FactorRatio[] = factorKeys.map((key) => ({
      key,
      // A model that has stock has a stock factor every week; a missing one counts as no limit.
      prev: prevLast.factors[key] ?? 1,
      cur: curLast.factors[key] ?? 1,
    }));
    const modIds = new Set([...prevLast.eventMods, ...curLast.eventMods].map((m) => m.id));
    for (const id of modIds) {
      const p = prevLast.eventMods.find((m) => m.id === id);
      const c = curLast.eventMods.find((m) => m.id === id);
      const pf = p?.factor ?? 1;
      const cf = c?.factor ?? 1;
      if (pf === cf) continue;
      factors.push({ key: `mod:${id}`, prev: pf, cur: cf });
      const owner = c ?? p;
      if (owner) modSources.set(`mod:${id}`, owner.source);
    }
    attribution = lmdi(prevLast.customersRaw, curLast.customersRaw, factors);
  }

  if (attribution) {
    for (const part of attribution) {
      const modSource = modSources.get(part.key);
      if (modSource) {
        addDriver(drivers, modSource, part.contribution, "customers.event_demand");
      } else {
        const mapped = sources[part.key];
        if (mapped) addDriver(drivers, mapped.source, part.contribution, mapped.note);
      }
    }
  } else {
    addDriver(drivers, MODEL("opening"), after - before, "customers.opening");
  }
  return finalize("customers", before, after, drivers);
}

function revenueEffect(prev: SimState, cur: SimState, ctx: EffectContext): Effect {
  const prevLast = prev.last;
  const curLast = cur.last as LastWeek;
  const c0 = prevLast?.customers ?? 0;
  const prevPrice = prevLast?.price ?? prev.stats.price;
  const drivers: Driver[] = [];

  addDriver(drivers, MODEL("customers"), (curLast.customers - c0) * prevPrice, "revenue.volume");
  addDriver(
    drivers,
    cur.provenance.price ?? STATE("price"),
    curLast.customers * (curLast.price - prevPrice),
    "revenue.price",
  );
  addDriver(
    drivers,
    STATE("returns"),
    -((curLast.refunds ?? 0) - (prevLast?.refunds ?? 0)),
    "revenue.returns",
  );
  oneOffDrivers(
    drivers,
    ctx.ledger.filter((e) => e.type === "sale_revenue"),
    prevLast?.oneOffRevenue ?? 0,
    1,
    "revenue.one_off",
  );
  return finalize("revenue", prevLast?.revenue ?? 0, curLast.revenue, drivers);
}

function profitEffect(prev: SimState, cur: SimState, ctx: EffectContext): Effect {
  const prevLast = prev.last;
  const curLast = cur.last as LastWeek;
  const c0 = prevLast?.customers ?? 0;
  const c1 = curLast.customers;
  const prevPrice = prevLast?.price ?? prev.stats.price;
  const prevUnit = prevLast?.unitCost ?? prev.stats.ingredientCost;
  const drivers: Driver[] = [];

  // Revenue
  addDriver(drivers, MODEL("customers"), (c1 - c0) * prevPrice, "profit.revenue_volume");
  addDriver(
    drivers,
    cur.provenance.price ?? STATE("price"),
    c1 * (curLast.price - prevPrice),
    "profit.revenue_price",
  );
  addDriver(
    drivers,
    STATE("returns"),
    -((curLast.refunds ?? 0) - (prevLast?.refunds ?? 0)),
    "profit.returns",
  );
  oneOffDrivers(
    drivers,
    ctx.ledger.filter((e) => e.type === "sale_revenue"),
    prevLast?.oneOffRevenue ?? 0,
    1,
    "profit.one_off_revenue",
  );

  // Cost of goods. The cost per order is product cost + shipping + payment fee (the last two
  // are zero for models without per-order costs, which leaves the first driver unchanged).
  const prevShip = prevLast?.shippingUnit ?? 0;
  const prevFee = prevLast?.feeUnit ?? 0;
  const curShip = curLast.shippingUnit ?? 0;
  const curFee = curLast.feeUnit ?? 0;
  const prevProduct = prevUnit - prevShip - prevFee;
  const curProduct = curLast.unitCost - curShip - curFee;
  addDriver(drivers, MODEL("customers"), -(c1 - c0) * prevUnit, "profit.cogs_volume");
  addDriver(
    drivers,
    cur.provenance.ingredientCost ?? STATE("ingredient_cost"),
    -c1 * (curProduct - prevProduct),
    "profit.unit_cost",
  );
  addDriver(
    drivers,
    cur.provenance.shippingCost ?? STATE("shipping"),
    -c1 * (curShip - prevShip),
    "profit.shipping",
  );
  // The payment fee is a share of the price, so a price change moves it. A model with card fees
  // and no shipping (`shippingUnit` unset) is a counter business, and says "card fees".
  addDriver(
    drivers,
    cur.provenance.price ?? STATE("price"),
    -c1 * (curFee - prevFee),
    curLast.shippingUnit === undefined ? "profit.card_fees" : "profit.order_fees",
  );
  oneOffDrivers(
    drivers,
    ctx.ledger.filter((e) => e.type === "sale_cost"),
    prevLast?.saleCost ?? 0,
    -1,
    "profit.one_off_cost",
  );

  // Labor
  const laborParts = prevLast
    ? lmdi(prevLast.laborRaw, curLast.laborRaw, [
        { key: "employees", prev: prevLast.employees, cur: curLast.employees },
        { key: "hours", prev: prevLast.hoursPerEmployee, cur: curLast.hoursPerEmployee },
        { key: "wage", prev: prevLast.wage, cur: curLast.wage },
      ])
    : null;
  if (laborParts) {
    const laborSources: Record<string, { source: SourceRef; note: string }> = {
      employees: {
        source: cur.provenance.employees ?? STATE("headcount"),
        note: "profit.labor_headcount",
      },
      hours: {
        source: cur.provenance.hoursPerEmployee ?? STATE("hours"),
        note: "profit.labor_hours",
      },
      wage: { source: cur.provenance.wage ?? STATE("wage"), note: "profit.labor_wage" },
    };
    for (const part of laborParts) {
      const mapped = laborSources[part.key];
      if (mapped) addDriver(drivers, mapped.source, -part.contribution, mapped.note);
    }
  } else {
    addDriver(
      drivers,
      prevLast ? STATE("labor") : MODEL("opening"),
      -(curLast.labor - (prevLast?.labor ?? 0)),
      "profit.labor",
    );
  }

  // Fixed and discretionary costs
  addDriver(
    drivers,
    cur.provenance.rent ?? MODEL("rent"),
    -(curLast.rent - (prevLast?.rent ?? 0)),
    "profit.rent",
  );
  addDriver(
    drivers,
    cur.provenance.otherFixed ?? MODEL("other_fixed"),
    -(curLast.otherFixed - (prevLast?.otherFixed ?? 0)),
    "profit.other_fixed",
  );
  addDriver(
    drivers,
    cur.provenance.marketing ?? MODEL("marketing"),
    -(curLast.marketing - (prevLast?.marketing ?? 0)),
    "profit.marketing",
  );
  oneOffDrivers(
    drivers,
    ctx.ledger.filter((e) => e.type === "expense"),
    prevLast?.oneOffExpense ?? 0,
    -1,
    "profit.one_off_expense",
  );

  return finalize("profit", prevLast?.profit ?? 0, curLast.profit, drivers);
}

function cashEffect(prev: SimState, cur: SimState, week: WeekComputation): Effect {
  const drivers: Driver[] = [];
  for (const line of week.cashLines) {
    addDriver(drivers, line.source, line.amount, `cash.${line.key}`);
  }
  return finalize("cash", prev.cash, cur.cash, drivers);
}

function hiddenEffects(
  prev: SimState,
  cur: SimState,
  week: WeekComputation,
  ctx: EffectContext,
): Effect[] {
  return HIDDEN_KEYS.map((key) => {
    const drivers: Driver[] = [];
    for (const adjustment of ctx.adjustments) {
      if (adjustment.target === key) {
        addDriver(drivers, adjustment.source, adjustment.delta, adjustment.note);
      }
    }
    for (const term of week.hiddenTerms[key]) {
      addDriver(drivers, term, term.contribution, term.note);
    }
    return finalize(key, prev.stats[key], cur.stats[key], drivers);
  });
}

export function buildTrace(args: {
  period: Period;
  prev: SimState;
  cur: SimState;
  week: WeekComputation;
  ctx: EffectContext;
}): CausalTrace {
  const { period, prev, cur, week, ctx } = args;
  return {
    periodId: period.id,
    effects: [
      customersEffect(prev, cur),
      revenueEffect(prev, cur, ctx),
      profitEffect(prev, cur, ctx),
      cashEffect(prev, cur, week),
      ...hiddenEffects(prev, cur, week, ctx),
    ],
  };
}
