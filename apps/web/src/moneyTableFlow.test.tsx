import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { InitialConditions } from "@groundup/engine";
import { App } from "./App";
import { clearLog, readLog } from "./lib/analytics";
import { formatMoneyExact } from "./lib/format";
import { createRun, deriveView, finishWeek } from "./lib/game";
import type { SavedRun } from "./lib/game";
import { RUN_KEY } from "./lib/storage";
import { currentHeading } from "./test/helpers";
import { foreignWord } from "./testers/words";

/** "Where the money went" on the result screen, for both businesses. */

const COFFEE: InitialConditions = {
  businessName: "Test Cafe",
  businessType: "coffee_shop",
  locationId: "downtown",
  startingCash: 2_500_000,
  startDate: "2026-01-05",
};
const STORE: InitialConditions = {
  businessName: "Test Store",
  businessType: "online_store",
  locationId: "website",
  startingCash: 650_000,
  startDate: "2026-01-05",
};

function open(initial: InitialConditions, weeks: number, seed = "mt-a") {
  let run: SavedRun = createRun({ initial, seed });
  for (let i = 0; i < weeks && deriveView(run).status === "running"; i++) run = finishWeek(run);
  window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
  window.location.hash = "#/result";
  const utils = render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  return { run, ...utils };
}

beforeEach(() => {
  window.localStorage.clear();
  clearLog();
});

describe.each([
  ["the coffee shop", COFFEE, "coffee_shop"],
  ["the online store", STORE, "online_store"],
] as const)("Where the money went, for %s", (_name, initial, business) => {
  it("sits between how the week went and why it happened, folded away until asked for", async () => {
    open(initial, 4);
    await waitFor(() => expect(currentHeading()).toBe("Here's what happened"));
    const main = screen.getByRole("main");
    const h2 = within(main)
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent)
      .filter((t) =>
        ["How the week went", "Where the money went", "Why it happened"].includes(t ?? ""),
      );
    expect(h2).toEqual(["How the week went", "Where the money went", "Why it happened"]);
    const details = main.querySelector("details.gu-money") as HTMLDetailsElement;
    expect(details.open).toBe(false);
  });

  it("opens on request, ends in the week's profit, and logs the opening exactly once", async () => {
    const user = userEvent.setup();
    const { run } = open(initial, 4);
    await waitFor(() => expect(currentHeading()).toBe("Here's what happened"));
    await user.click(screen.getByText(/Show last week.s money, line by line/));
    const table = await screen.findByRole("table", { name: /line by line/i });
    const profit = deriveView(run).lastResult?.state.last?.profit ?? 0;
    const total = within(table).getByRole("rowheader", { name: "Profit" }).closest("tr");
    expect(
      within(total as HTMLElement).getByText(formatMoneyExact(profit, { signed: true })),
    ).toBeTruthy();
    expect(readLog().filter((e) => e.name === "money_table_opened")).toHaveLength(1);
  });

  it("logs nothing until it is opened, even when the page is drawn twice (StrictMode)", async () => {
    open(initial, 4);
    await waitFor(() => expect(currentHeading()).toBe("Here's what happened"));
    expect(readLog().filter((e) => e.name === "money_table_opened")).toHaveLength(0);
  });

  it("uses only this business's words, and has no accessibility violations once opened", async () => {
    const user = userEvent.setup();
    const { container } = open(initial, 4);
    await waitFor(() => expect(currentHeading()).toBe("Here's what happened"));
    await user.click(screen.getByText(/Show last week.s money, line by line/));
    const section = screen
      .getByRole("heading", { name: "Where the money went" })
      .closest("section");
    expect(foreignWord(business, section?.textContent ?? "")).toBeNull();
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });
});

/** "−$1,234.50" becomes -123450; "+$12.00" and "$12.00" become 1200. */
const centsOf = (text: string): number => {
  const negative = text.startsWith("−") || text.startsWith("-");
  const value = Math.round(Number.parseFloat(text.replace(/[^0-9.]/g, "")) * 100);
  return negative ? -value : value;
};

describe.each([
  ["the coffee shop", COFFEE],
  ["the online store", STORE],
] as const)("The amounts on screen for %s", (_name, initial) => {
  it("add up to the total on screen, to the cent, in every week", async () => {
    for (const weeks of [1, 2, 3, 5, 8, 11]) {
      const { unmount, container } = open(initial, weeks, `sum-${weeks}`);
      await waitFor(() => expect(currentHeading()).toBe("Here's what happened"));
      const details = container.querySelector("details.gu-money") as HTMLDetailsElement;
      details.open = true;
      const cell = (row: Element) => centsOf(row.children[1]?.textContent ?? "");
      const lines = [...details.querySelectorAll("tbody tr")].map(cell);
      const total = cell(details.querySelector("tfoot tr") as Element);
      expect(lines.length).toBeGreaterThan(5);
      expect(
        lines.reduce((acc, c) => acc + c, 0),
        `week ${weeks}`,
      ).toBe(total);
      unmount();
    }
  });
});

describe("Where the money went, with the coffee shop", () => {
  it("names the fixed costs and the card fees a player has never seen as one lump", async () => {
    const user = userEvent.setup();
    open(COFFEE, 3);
    await waitFor(() => expect(currentHeading()).toBe("Here's what happened"));
    await user.click(screen.getByText(/Show last week.s money, line by line/));
    const table = await screen.findByRole("table", { name: /line by line/i });
    for (const label of [
      "Card fees",
      "Utilities (power, water, gas)",
      "Insurance",
      "Till system and internet",
      "Accounting, licences and permits",
      "Repairs and cleaning supplies",
      "Everything else",
    ]) {
      expect(within(table).getByRole("rowheader", { name: label })).toBeTruthy();
    }
    expect(within(table).queryByRole("rowheader", { name: "Other fixed costs" })).toBeNull();
  });
});
