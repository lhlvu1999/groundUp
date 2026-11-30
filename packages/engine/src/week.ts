import { clamp, quantize } from "./effects";
import type { EffectContext } from "./effects";
import { monthOf } from "./period";
import { createRng } from "./prng";
import type {
  Cents,
  Driver,
  HiddenKey,
  LastWeek,
  ModelDefinition,
  Period,
  SimState,
  SourceRef,
} from "./types";

export interface CashLine {
  key: string;
  amount: Cents;
  source: SourceRef;
  note: string;
}

export interface WeekComputation {
  outcome: LastWeek;
  cashLines: CashLine[];
  cashBefore: Cents;
  cashAfter: Cents;
  /** Model-driven changes to hidden stats this week (adjustments from effects are separate). */
  hiddenTerms: Record<HiddenKey, Driver[]>;
}

const MODEL = (id: string): SourceRef => ({ source: "model", sourceId: id });
const STATE = (id: string): SourceRef => ({ source: "state", sourceId: id });

const round1 = (x: number): number => Math.round(x * 10) / 10;

/**
 * Runs one simulated week on an already-cloned state and mutates it.
 * Effects for this week must have been applied before calling.
 * See STAGE0_PLAN.md §6 for the flow.
 */
export function computeWeek(
  state: SimState,
  model: ModelDefinition,
  period: Period,
  seed: string,
  ctx: EffectContext,
): WeekComputation {
  const p = model.params;
  const loc = model.locations[state.locationId];
  if (!loc) {
    throw new Error(`Unknown location: ${state.locationId}`);
  }
  const t = state.periodIndex;
  const s = state.stats;
  const cashBefore = state.cash;

  // ── Demand ────────────────────────────────────────────────────────────────
  state.demandMods = state.demandMods.filter((m) => m.expiresAt > t);
  const eventMods = state.demandMods.map((m) => ({ id: m.id, factor: m.factor, source: m.source }));
  const eventFactor = eventMods.reduce((acc, m) => acc * m.factor, 1);

  const noiseRng = createRng(seed, period.id, "demand_noise");
  const noiseSum = noiseRng.next() + noiseRng.next() + noiseRng.next();

  const potential = loc.basePotentialCustomers * (1 + loc.growthPerWeek * t);
  const awarenessF = s.awareness / 100;
  const reputationF = p.demand.reputationFloor + (p.demand.reputationSpan * s.reputation) / 100;
  const loyaltyF = p.demand.loyaltyFloor + (p.demand.loyaltySpan * s.loyalty) / 100;
  const priceF = Math.max(
    0.05,
    1 - p.demand.priceSensitivity * loc.priceSensitivity * (s.price / p.reference.price - 1),
  );
  const marketingF =
    1 +
    (p.demand.marketingMaxLift * s.marketing) / (s.marketing + p.demand.marketingHalfSaturation);
  const hoursF = Math.sqrt(s.openHours / p.reference.openHours);
  const seasonF = p.demand.seasonality[monthOf(period.start)] ?? 1;
  const noiseF = 1 + p.demand.noiseSpread * (noiseSum - 1.5) * 2;

  const demandRaw =
    potential *
    awarenessF *
    reputationF *
    loyaltyF *
    priceF *
    marketingF *
    hoursF *
    seasonF *
    eventFactor *
    noiseF;

  // ── Stock arriving ────────────────────────────────────────────────────────
  // Orders placed `lead time` weeks ago arrive now, before anything is sold. Only a model with
  // `inventory` has stock; for the coffee shop none of this runs.
  const inv = p.inventory ? (state.stock ?? null) : null;
  if (inv) {
    const arrived = inv.pipeline.filter((order) => order.arriveAt <= t);
    inv.pipeline = inv.pipeline.filter((order) => order.arriveAt > t);
    for (const order of arrived) {
      inv.units += order.units;
      inv.value += order.value;
    }
  }

  // ── Capacity and service ──────────────────────────────────────────────────
  const staffHours = s.employees * s.hoursPerEmployee;
  const moraleF = p.capacity.moraleFloor + ((1 - p.capacity.moraleFloor) * s.morale) / 100;
  const capacity =
    staffHours *
    p.capacity.customersPerStaffHour *
    s.throughput *
    moraleF *
    (loc.capacityFactor ?? 1);
  const utilization =
    capacity > 0 ? Math.min(demandRaw / capacity, 9.99) : demandRaw > 0 ? 9.99 : 0;
  const capacityFactor = demandRaw > 0 ? Math.min(1, capacity / demandRaw) : 1;
  // Demand the team could serve, and then what the shelf can supply of it.
  const servable = demandRaw * capacityFactor;
  const stockFactor = inv ? (servable > 0 ? Math.min(1, inv.units / servable) : 1) : 1;
  const customersRaw = servable * stockFactor;
  const customers = inv ? Math.min(Math.round(customersRaw), inv.units) : Math.round(customersRaw);
  const stockouts = inv ? Math.max(0, Math.round(servable) - customers) : 0;
  const demandRounded = Math.round(demandRaw);
  const lostCustomers = Math.max(0, demandRounded - customers);
  const lostShare = demandRounded > 0 ? lostCustomers / demandRounded : 0;
  const overKnee = Math.max(0, utilization - p.service.waitKnee);
  const waitMinutes = round1(
    clamp(
      p.service.baseWaitMinutes + p.service.waitCoefficient * overKnee * overKnee,
      0,
      p.service.maxWaitMinutes,
    ),
  );
  const complaints = Math.round(
    customers * Math.max(0, waitMinutes - p.service.waitTolerance) * p.service.complaintRate +
      lostCustomers * p.service.lostComplaintRate,
  );

  // ── Profit and loss ───────────────────────────────────────────────────────
  let oneOffRevenue = 0;
  let saleCost = 0;
  let oneOffExpense = 0;
  for (const entry of ctx.ledger) {
    if (entry.type === "sale_revenue") oneOffRevenue += entry.amount;
    else if (entry.type === "sale_cost") saleCost += entry.amount;
    else if (entry.type === "expense") oneOffExpense += entry.amount;
  }
  // Per-order costs (online store): shipping and the payment fee are paid on every order.
  // Without `orderCosts` (the coffee shop) both are zero and unitCost is the product cost.
  const shippingUnit = p.orderCosts ? (s.shippingCost ?? p.orderCosts.shippingPerOrder) : 0;
  // A channel can charge its own fees (a marketplace takes more than your own website does).
  const feeUnit = p.orderCosts
    ? Math.round(
        (loc.paymentFeeRate ?? p.orderCosts.paymentFeeRate) * s.price +
          (loc.paymentFeeFixed ?? p.orderCosts.paymentFeeFixed),
      )
    : p.cardFees
      ? Math.round(p.cardFees.rate * s.price + p.cardFees.fixed)
      : 0;
  // What the items sold cost. With stock it is the average cost of what is on the shelf, so a
  // supplier's new price reaches profit only as the old stock is used up.
  const productCogs = inv
    ? inv.units > 0
      ? Math.round((inv.value * customers) / inv.units)
      : 0
    : customers * s.ingredientCost;
  const productUnit = inv
    ? customers > 0
      ? productCogs / customers
      : inv.units > 0
        ? inv.value / inv.units
        : s.ingredientCost
    : s.ingredientCost;
  const unitCost = productUnit + shippingUnit + feeUnit;
  // Returns: a poor reputation means more orders come back. Expected value, no random draw, so
  // adding returns to a model never shifts any other random stream.
  const returnRate = p.returns
    ? clamp(
        p.returns.baseRate + (p.returns.reputationSlope * (50 - s.reputation)) / 100,
        0,
        p.returns.maxRate,
      )
    : 0;
  const returnedOrders = Math.round(customers * returnRate);
  const refunds = returnedOrders * s.price;
  const baseRevenue = customers * s.price;
  const revenue = baseRevenue - refunds + oneOffRevenue;
  const cogs = productCogs + customers * (shippingUnit + feeUnit) + saleCost;
  const laborRaw = staffHours * s.wage * (1 + p.finance.payrollTaxRate);
  const labor = Math.round(laborRaw);
  const profit = revenue - cogs - labor - s.rent - s.otherFixed - s.marketing - oneOffExpense;

  // ── Cash ──────────────────────────────────────────────────────────────────
  const cashLines: CashLine[] = [];
  const addLine = (key: string, amount: Cents, source: SourceRef, note: string = key): void => {
    if (amount !== 0) cashLines.push({ key, amount, source, note });
  };

  addLine("sales", baseRevenue, MODEL("sales"));
  addLine("returns", -refunds, STATE("returns"));
  const due = state.pending.filter((f) => f.dueAt <= t);
  state.pending = state.pending.filter((f) => f.dueAt > t);
  for (const flow of due) {
    addLine(
      flow.kind === "receivable" ? "receivable_collected" : "payable_paid",
      flow.amount,
      flow.source,
      flow.note,
    );
  }
  for (const entry of ctx.ledger) {
    if (entry.type === "sale_revenue" && entry.cashNow) {
      addLine("one_off_sale", entry.amount, entry.source, entry.note);
    } else if (entry.type === "sale_cost") {
      addLine("one_off_cost", -entry.amount, entry.source, entry.note);
    } else if (entry.type === "expense" && entry.cashNow) {
      addLine("one_off_expense", -entry.amount, entry.source, entry.note);
    } else if (entry.type === "cash") {
      addLine("other_cash", entry.amount, entry.source, entry.note);
    }
  }
  // With stock, materials are paid for when they are ordered, not when they are sold.
  addLine("ingredients", inv ? 0 : -customers * s.ingredientCost, MODEL("ingredients"));
  let purchases = 0;
  let pipelineUnits = 0;
  let pipelineValue = 0;
  if (inv) {
    inv.units -= customers;
    inv.value -= productCogs;
    // Order up to `demand x (lead time + buffer)`, counting what is already on its way.
    const lead = Math.max(1, Math.round(s.leadTime ?? p.inventory?.leadTimeWeeks ?? 1));
    const buffer = s.stockBuffer ?? p.inventory?.startBuffer ?? 0;
    const onTheWay = inv.pipeline.reduce((acc, order) => acc + order.units, 0);
    const orderUnits = Math.max(0, Math.ceil(servable * (lead + buffer) - (inv.units + onTheWay)));
    purchases = orderUnits * s.ingredientCost;
    if (orderUnits > 0)
      inv.pipeline.push({ arriveAt: t + lead, units: orderUnits, value: purchases });
    pipelineUnits = inv.pipeline.reduce((acc, order) => acc + order.units, 0);
    pipelineValue = inv.pipeline.reduce((acc, order) => acc + order.value, 0);
  }
  addLine(
    "stock_purchases",
    -purchases,
    state.provenance.ingredientCost ?? MODEL("stock_purchases"),
  );
  addLine(
    "shipping",
    -customers * shippingUnit,
    state.provenance.shippingCost ?? MODEL("shipping"),
  );
  // The line is "card_fees" for a counter business and "order_fees" for an online one, so each
  // shows its own words.
  const feeLine = p.orderCosts ? "order_fees" : "card_fees";
  addLine(feeLine, -customers * feeUnit, state.provenance.price ?? MODEL(feeLine));
  addLine("labor", -labor, state.provenance.employees ?? MODEL("labor"));
  addLine("rent", -s.rent, MODEL("rent"));
  addLine("other_fixed", -s.otherFixed, MODEL("other_fixed"));
  addLine("marketing", -s.marketing, state.provenance.marketing ?? MODEL("marketing"));

  const cashAfter = cashBefore + cashLines.reduce((acc, line) => acc + line.amount, 0);

  // ── Hidden state ──────────────────────────────────────────────────────────
  const rep0 = s.reputation;
  const aw0 = s.awareness;
  const loy0 = s.loyalty;
  const mor0 = s.morale;

  const satisfaction = clamp(
    100 -
      p.service.waitPenaltyPerMinute * Math.max(0, waitMinutes - p.service.waitTolerance) -
      p.service.lostPenalty * lostShare,
    0,
    100,
  );
  const valueScore = clamp(
    p.reputation.valueBase -
      p.reputation.valuePricePenalty * Math.max(0, s.price / p.reference.price - 1),
    0,
    100,
  );

  const marketingGain =
    (p.demand.marketingAwarenessGain * state.marketFit * s.marketing) /
    (s.marketing + p.demand.marketingHalfSaturation);
  const wordOfMouth =
    p.demand.womRate * state.marketFit * (rep0 / 100) * (aw0 / 100) * (1 - aw0 / 100) * 100;

  const hiddenTerms: Record<HiddenKey, Driver[]> = {
    awareness: [
      {
        ...(state.provenance.marketing ?? STATE("marketing")),
        contribution: marketingGain,
        note: "awareness.marketing",
      },
      { ...STATE("word_of_mouth"), contribution: wordOfMouth, note: "awareness.word_of_mouth" },
      {
        ...MODEL("awareness_decay"),
        contribution: -p.demand.awarenessDecay * aw0,
        note: "awareness.decay",
      },
    ],
    reputation: [
      {
        ...STATE("service"),
        contribution: p.reputation.rate * p.reputation.serviceWeight * (satisfaction - rep0),
        note: "reputation.service",
      },
      {
        ...(state.provenance.price ?? STATE("price")),
        contribution: p.reputation.rate * p.reputation.valueWeight * (valueScore - rep0),
        note: "reputation.value",
      },
    ],
    loyalty: [
      {
        ...STATE("reputation"),
        contribution: p.loyalty.rate * (rep0 - loy0),
        note: "loyalty.reputation",
      },
    ],
    morale: [
      {
        ...MODEL("morale_reversion"),
        contribution: p.morale.rate * (p.morale.neutral - mor0),
        note: "morale.reversion",
      },
      {
        ...(state.provenance.wage ?? STATE("wage")),
        contribution: p.morale.rate * p.morale.payWeight * (s.wage / p.start.wage - 1) * 100,
        note: "morale.pay",
      },
      {
        ...STATE("utilization"),
        contribution:
          -p.morale.rate *
          p.morale.workloadWeight *
          Math.max(0, utilization - p.morale.workloadKnee) *
          100,
        note: "morale.workload",
      },
    ],
  };

  const olds: Record<HiddenKey, number> = {
    awareness: aw0,
    reputation: rep0,
    loyalty: loy0,
    morale: mor0,
  };
  for (const key of Object.keys(hiddenTerms) as HiddenKey[]) {
    const total = hiddenTerms[key].reduce((acc, d) => acc + d.contribution, 0);
    s[key] = quantize(clamp(olds[key] + total, 0, 100));
  }

  const factors: LastWeek["factors"] = {
    potential,
    awareness: awarenessF,
    reputation: reputationF,
    loyalty: loyaltyF,
    price: priceF,
    marketing: marketingF,
    hours: hoursF,
    season: seasonF,
    events: eventFactor,
    noise: noiseF,
    capacity: capacityFactor,
    ...(inv ? { stock: stockFactor } : {}),
  };

  const outcome: LastWeek = {
    periodIndex: t,
    customers,
    customersRaw,
    demandRaw,
    price: s.price,
    unitCost,
    // These keys exist only for models that use them, so other models' output is unchanged.
    ...(p.orderCosts ? { shippingUnit, feeUnit } : p.cardFees ? { feeUnit } : {}),
    ...(p.returns ? { returnedOrders, refunds } : {}),
    ...(inv
      ? {
          stockUnits: inv.units,
          stockValue: inv.value,
          pipelineUnits,
          pipelineValue,
          purchases,
          stockouts,
        }
      : {}),
    revenue,
    oneOffRevenue,
    cogs,
    saleCost,
    labor,
    laborRaw,
    employees: s.employees,
    hoursPerEmployee: s.hoursPerEmployee,
    wage: s.wage,
    rent: s.rent,
    otherFixed: s.otherFixed,
    marketing: s.marketing,
    oneOffExpense,
    profit,
    utilization: Math.round(utilization * 1000) / 1000,
    waitMinutes,
    lostCustomers,
    complaints,
    factors,
    eventMods,
  };

  state.cash = cashAfter;
  state.last = outcome;

  return { outcome, cashLines, cashBefore, cashAfter, hiddenTerms };
}
