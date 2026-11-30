import type { EventCategory } from "@groundup/engine";
import { formatMoney, formatMoneyPrecise, formatPercent } from "./format";
import type { GameView } from "./game";

/**
 * "Evidence": the relevant numbers for an event (PRODUCT_SPEC.md §9 step 2). Only figures a
 * business owner could really see are used; hidden state (morale, reputation, awareness)
 * is never shown directly.
 */

export interface EvidenceRow {
  label: string;
  value: string;
}

export function evidenceRows(category: EventCategory, view: GameView): EvidenceRow[] {
  const stats = view.state.stats;
  const m = view.lastResult?.snapshot.metrics;
  const none = "After your first week";

  const { words } = view.profile;
  const customers: EvidenceRow = {
    label: words.customersLastWeek,
    value: m?.customers !== undefined ? m.customers.toLocaleString("en-US") : none,
  };
  const revenue: EvidenceRow = {
    label: "Sales last week",
    value: m?.revenue !== undefined ? formatMoney(m.revenue) : none,
  };
  const profit: EvidenceRow = {
    label: "Profit last week",
    value: m?.profit !== undefined ? formatMoney(m.profit, { signed: true }) : none,
  };
  const cash: EvidenceRow = { label: "Cash", value: formatMoney(view.state.cash) };
  const price: EvidenceRow = { label: "Your price", value: formatMoneyPrecise(stats.price) };
  const cost: EvidenceRow = {
    label: words.unitCost,
    value: formatMoneyPrecise(stats.ingredientCost),
  };
  const perCup: EvidenceRow = {
    label: words.unitMargin,
    value: formatMoneyPrecise(view.profile.marginPerSale(view.state, view.model)),
  };
  const wait: EvidenceRow = {
    label: words.waitLabel,
    value: m?.waitMinutes !== undefined ? words.waitValue(m.waitMinutes) : none,
  };
  const busy: EvidenceRow = {
    label: words.busyLabel,
    value: m?.utilization !== undefined ? formatPercent(m.utilization) : none,
  };
  const lost: EvidenceRow = {
    label: words.lostLabel,
    value: m?.lostCustomers !== undefined ? String(m.lostCustomers) : none,
  };
  const team: EvidenceRow = { label: "Team size", value: String(stats.employees) };
  const wage: EvidenceRow = { label: "Hourly pay", value: formatMoneyPrecise(stats.wage) };
  const labor: EvidenceRow = {
    label: "Payroll last week",
    value: m?.labor !== undefined ? formatMoney(m.labor) : none,
  };
  const fixed: EvidenceRow = {
    label: words.fixedLabel,
    value: formatMoney(stats.rent + stats.otherFixed),
  };

  // A business with stock: what is on the shelf, what is on its way, and what an empty shelf cost.
  const shelf = view.state.stock;
  const onShelf: EvidenceRow = {
    label: "Stock on hand",
    value: shelf ? `${shelf.units} items, worth ${formatMoney(shelf.value)}` : "None",
  };
  const onTheWay: EvidenceRow = {
    label: "Stock on the way",
    value: shelf
      ? `${shelf.pipeline.reduce((acc, order) => acc + order.units, 0)} items, already paid for`
      : "None",
  };
  const emptyShelf: EvidenceRow = {
    label: "Orders lost to an empty shelf last week",
    value:
      view.lastResult?.state.last?.stockouts !== undefined
        ? String(view.lastResult.state.last.stockouts)
        : none,
  };
  const stocked = view.profile.hasStock;

  switch (category) {
    case "supplier":
      return stocked ? [cost, onShelf, onTheWay, price] : [price, cost, perCup, customers];
    case "operations":
      return stocked ? [customers, wait, busy, emptyShelf] : [customers, wait, busy, lost];
    case "employee":
      return [team, wage, labor, busy];
    case "finance":
      return [cash, fixed, labor, profit];
    case "market":
    case "customer":
    case "opportunity":
    case "seasonal":
      return [customers, revenue, price, profit];
    default:
      return [cash, revenue, profit, customers];
  }
}
