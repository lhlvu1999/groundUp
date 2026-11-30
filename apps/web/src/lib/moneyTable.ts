import type { LastWeek, ModelParams } from "@groundup/engine";
import type { BusinessProfile } from "./business";

/**
 * "Where the money went": one week's profit, line by line, taken from what the engine worked out
 * for that week (UX_SPEC.md §11's rule applies: nothing here is invented, it only names the parts).
 *
 * Money in is positive and money out is negative, so the lines add up to the week's profit
 * exactly. Lines that only exist sometimes (a refund, a one-off sale or cost) appear only when
 * they are not zero; the lines every business has each week always appear.
 */

export type MoneyRowKind = "in" | "out";

export interface MoneyRow {
  id: string;
  label: string;
  /** Cents: money in is positive, money out is negative. */
  amount: number;
  kind: MoneyRowKind;
}

export interface MoneyTableData {
  rows: readonly MoneyRow[];
  /** The sum of the rows, which is the week's profit. */
  profit: number;
  /** Sales before refunds and one-offs: the figure each line is shown as a share of. */
  sales: number;
}

const row = (id: string, label: string, amount: number, kind: MoneyRowKind): MoneyRow => ({
  id,
  label,
  amount,
  kind,
});

export function moneyTable(
  last: LastWeek,
  params: ModelParams,
  profile: BusinessProfile,
): MoneyTableData {
  const names = profile.words.moneyLines;
  const customers = last.customers;
  const refunds = last.refunds ?? 0;
  const shipping = customers * (last.shippingUnit ?? 0);
  const fees = customers * (last.feeUnit ?? 0);
  // The engine reports cost of goods as one number (the product, shipping, fees and any one-off
  // sale's cost together), so the product's own part is what is left.
  const product = last.cogs - shipping - fees - last.saleCost;
  const sales = last.revenue + refunds - last.oneOffRevenue;

  const rows: MoneyRow[] = [row("sales", "Sales", sales, "in")];
  const sometimes = (id: string, label: string, amount: number, kind: MoneyRowKind) => {
    if (amount !== 0) rows.push(row(id, label, amount, kind));
  };

  sometimes("refunds", "Refunds", -refunds, "out");
  sometimes("one_off_sales", "One-off sales", last.oneOffRevenue, "in");
  rows.push(row("product", names.product, -product, "out"));
  if (last.shippingUnit !== undefined) rows.push(row("shipping", "Shipping", -shipping, "out"));
  if (last.feeUnit !== undefined) rows.push(row("fees", names.fees, -fees, "out"));
  sometimes("one_off_cost", "Cost of one-off sales", -last.saleCost, "out");
  rows.push(row("wages", "Wages and payroll costs", -last.labor, "out"));
  rows.push(row("rent", names.rent, -last.rent, "out"));

  // The other fixed costs: the model's named lines when it has them, with whatever events have
  // added or taken away since opening shown on its own, so the lines still add up.
  const lines = params.otherFixedLines;
  if (lines) {
    for (const line of lines) {
      rows.push(row(`fixed_${line.id}`, profile.t(`fixedline.${line.id}`), -line.cents, "out"));
    }
    const named = lines.reduce((acc, line) => acc + line.cents, 0);
    sometimes(
      "fixed_changes",
      "Changes to fixed costs from events",
      -(last.otherFixed - named),
      "out",
    );
  } else {
    rows.push(row("fixed", "Other fixed costs", -last.otherFixed, "out"));
  }

  rows.push(row("marketing", names.marketing, -last.marketing, "out"));
  sometimes("one_off_expense", "One-off expenses", -last.oneOffExpense, "out");

  return { rows, profit: rows.reduce((acc, r) => acc + r.amount, 0), sales };
}
