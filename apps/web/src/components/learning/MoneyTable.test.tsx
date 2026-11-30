import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { MoneyTableData } from "../../lib/moneyTable";
import { MoneyTable } from "./MoneyTable";

const DATA: MoneyTableData = {
  sales: 500_000,
  profit: -4_000,
  rows: [
    { id: "sales", label: "Sales", amount: 500_000, kind: "in" },
    { id: "product", label: "Ingredients", amount: -160_000, kind: "out" },
    { id: "wages", label: "Wages and payroll costs", amount: -250_000, kind: "out" },
    { id: "rent", label: "Rent", amount: -94_000, kind: "out" },
  ],
};

const open = () => {
  const { container } = render(<MoneyTable data={DATA} />);
  const details = container.querySelector("details");
  if (!details) throw new Error("expected a details element");
  details.open = true;
  fireEvent(details, new Event("toggle"));
  return container;
};

describe("MoneyTable", () => {
  it("is folded away until asked for, behind a plain-words summary", () => {
    const { container } = render(<MoneyTable data={DATA} />);
    expect(container.querySelector("details")?.open).toBe(false);
    expect(screen.getByText(/Show last week.s money, line by line/)).toBeTruthy();
  });

  it("is a real table: a caption, column headers, a header on every row, and a total row", () => {
    open();
    const table = screen.getByRole("table", { name: /line by line/i });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((h) => h.textContent),
    ).toEqual(["Line", "Amount", "Share of sales"]);
    for (const label of ["Sales", "Ingredients", "Wages and payroll costs", "Rent", "Profit"]) {
      expect(within(table).getByRole("rowheader", { name: label })).toBeTruthy();
    }
  });

  it("shows money out as a negative number with a real minus sign, so colour is never the signal", () => {
    open();
    const row = (label: string) => screen.getByRole("rowheader", { name: label }).closest("tr");
    expect(within(row("Sales") as HTMLElement).getByText("$5,000.00")).toBeTruthy();
    expect(within(row("Ingredients") as HTMLElement).getByText("−$1,600.00")).toBeTruthy();
    expect(within(row("Profit") as HTMLElement).getByText("−$40.00")).toBeTruthy();
  });

  it("shows each line as a share of sales, and the profit as a signed share", () => {
    open();
    const row = (label: string) => screen.getByRole("rowheader", { name: label }).closest("tr");
    expect(within(row("Sales") as HTMLElement).getByText("100%")).toBeTruthy();
    expect(within(row("Ingredients") as HTMLElement).getByText("32%")).toBeTruthy();
    expect(within(row("Profit") as HTMLElement).getByText("−1%")).toBeTruthy();
  });

  it("says there is no share when nothing was sold, instead of dividing by zero", () => {
    render(<MoneyTable data={{ ...DATA, sales: 0, profit: 0 }} />);
    expect(screen.getAllByText("n/a").length).toBeGreaterThan(0);
    expect(screen.queryByText(/NaN|Infinity/)).toBeNull();
  });

  it("tells the player that profit is not cash", () => {
    render(<MoneyTable data={DATA} />);
    expect(screen.getByText(/not the same as cash/)).toBeTruthy();
  });

  it("calls onOpen when it is opened, and not when it is closed", () => {
    const onOpen = vi.fn();
    const { container } = render(<MoneyTable data={DATA} onOpen={onOpen} />);
    const details = container.querySelector("details") as HTMLDetailsElement;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    expect(onOpen).toHaveBeenCalledTimes(1);
    details.open = false;
    fireEvent(details, new Event("toggle"));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("has no accessibility violations, folded or open", async () => {
    const folded = render(<MoneyTable data={DATA} />);
    expect(await axe(folded.container)).toHaveNoViolations();
    folded.unmount();
    expect(await axe(open())).toHaveNoViolations();
  });
});
