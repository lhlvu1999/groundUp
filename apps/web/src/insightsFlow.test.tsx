import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { InitialConditions } from "@groundup/engine";
import { App } from "./App";
import { clearLog, readLog } from "./lib/analytics";
import { createRun, deriveView, finishWeek } from "./lib/game";
import type { SavedRun } from "./lib/game";
import { RUN_KEY } from "./lib/storage";
import { foreignWord } from "./testers/words";
import { currentHeading } from "./test/helpers";

/** The Insights screen, for both businesses: overview, trends and findings. */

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

function open(initial: InitialConditions, weeks: number, seed = "ins-a") {
  let run: SavedRun = createRun({ initial, seed });
  for (let i = 0; i < weeks && deriveView(run).status === "running"; i++) run = finishWeek(run);
  window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
  window.location.hash = "#/insights";
  return render(<App />);
}

beforeEach(() => {
  window.localStorage.clear();
  clearLog();
});

describe.each([
  ["the coffee shop", COFFEE, "coffee_shop", "Customers"],
  ["the online store", STORE, "online_store", "Orders"],
] as const)("Insights for %s", (_name, initial, business, customersWord) => {
  it("has the overview, the six trends and the findings, in that order, under one main heading", async () => {
    open(initial, 9);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const main = screen.getByRole("main");
    const h2 = within(main)
      .getAllByRole("heading", { level: 2 })
      .map((h) => h.textContent);
    expect(h2).toEqual(["Overview", "Trends", "Findings"]);
    for (const title of [
      "Business health",
      "What changed last week",
      "Biggest risks",
      "Biggest opportunities",
    ]) {
      expect(within(main).getByRole("heading", { name: title })).toBeTruthy();
    }
    const charts = within(main).getAllByRole("group", { name: /by week/ });
    expect(
      charts.map((c) => /^(.*) by week/.exec(c.getAttribute("aria-label") ?? "")?.[1]),
    ).toEqual(["Revenue", "Profit", "Cash", customersWord, "Team cost", "Profit margin"]);
  });

  it("is a live destination in the navigation, and the current page", async () => {
    open(initial, 3);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const link = within(screen.getByRole("navigation", { name: "Primary" })).getByRole("link", {
      name: "Insights",
    });
    expect(link.getAttribute("aria-current")).toBe("page");
    expect(link.getAttribute("href")).toBe("#/insights");
  });

  it("gives every chart a sentence and a table with one row per week", async () => {
    open(initial, 5);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const main = screen.getByRole("main");
    const tables = within(main).getAllByRole("table", { hidden: true });
    // Six charts; the margin one has no figures until week 4, and has one row at five weeks.
    expect(tables).toHaveLength(6);
    expect(within(tables[0]!).getAllByRole("row", { hidden: true })).toHaveLength(1 + 5);
    expect(within(tables[5]!).getAllByRole("row", { hidden: true })).toHaveLength(1 + 2);
    expect(within(main).getAllByText(/between week 1 and week 5/).length).toBeGreaterThanOrEqual(5);
  });

  it("uses this business's own words and none from the other", async () => {
    open(initial, 9);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect(foreignWord(business, screen.getByRole("main").textContent ?? "")).toBeNull();
  });

  it("has no accessibility violations", async () => {
    const { container } = open(initial, 9);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });
});

describe("what the screen says as the run goes", () => {
  it("explains itself before the first week, and has no charts to show", async () => {
    open(COFFEE, 0);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect(
      screen.getByRole("heading", { name: "Insights start after your first week" }),
    ).toBeTruthy();
    expect(screen.queryAllByRole("group", { name: /by week/ })).toHaveLength(0);
  });

  it("says which checks are still waiting, and for how long", async () => {
    open(COFFEE, 3);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const note = screen
      .getByText("Checks waiting for more weeks")
      .closest("[role=note]") as HTMLElement;
    expect(
      within(note).getByText(
        "Sales growth against profit needs 4 weeks of figures. There are 3 so far.",
      ),
    ).toBeTruthy();
    expect(
      within(note).getByText(
        "Team cost against sales needs 6 weeks of figures. There are 3 so far.",
      ),
    ).toBeTruthy();
  });

  it("says the cash check needs three weeks, and stops saying it once it has them", async () => {
    const { unmount } = open(COFFEE, 2);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect(
      screen.getByText("Cash on hand needs 3 weeks of figures. There are 2 so far."),
    ).toBeTruthy();
    unmount();
    window.localStorage.clear();
    open(COFFEE, 3);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect(screen.queryByText(/Cash on hand needs/)).toBeNull();
  });

  it("shows a finding in full when a rule fires: what was seen, causes, what to look at, how sure", async () => {
    open(COFFEE, 5); // a thin-cash start: the loss would use up the cash in under a month
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const card = screen
      .getByRole("heading", { name: "Cash could run short" })
      .closest("section") as HTMLElement;
    expect(within(card).getByText("Priority: high")).toBeTruthy();
    for (const label of ["What we saw", "Likely causes", "Things worth looking at"]) {
      expect(within(card).getByRole("heading", { name: label })).toBeTruthy();
    }
    expect(
      within(card).getByRole("heading", { name: /How sure we are: (Low|Medium|High)/ }),
    ).toBeTruthy();
    expect(
      within(card).getByText(/Runway: over the last 3 weeks the business lost about/),
    ).toBeTruthy();
    // It looks ahead and says it is not a forecast.
    expect(within(card).getByText(/It is not a forecast/)).toBeTruthy();
    // It says what it saw and what might be worth a look; it never says what to decide.
    expect(card.textContent).not.toMatch(/you should|you must|best option|the right choice/i);
    // The overview points at the same finding.
    const risks = screen
      .getByRole("heading", { name: "Biggest risks" })
      .closest("section") as HTMLElement;
    expect(within(risks).getByText(/Cash could run short\./)).toBeTruthy();
  });

  it("says plainly when nothing is flagged, and which check ran", async () => {
    open({ ...COFFEE, startingCash: 5_000_000 }, 3, "a");
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const empty = screen.getByRole("heading", { name: "No finding to report" }).parentElement!;
    expect(empty.textContent).toContain("We checked Cash on hand, Cash against profit and");
    expect(empty.textContent).toContain("none of them is raising a flag.");
    expect(
      screen.getByRole("heading", { name: "Biggest risks" }).closest("section")!.textContent,
    ).toContain("Nothing is raising a flag right now.");
  });

  it.each([
    [
      "coffee_shop",
      { ...COFFEE, startingCash: 5_000_000 },
      /Customers are leaving without being served/,
    ],
    ["online_store", { ...STORE, startingCash: 1_000_000 }, /Orders are being lost/],
  ] as const)(
    "shows an opportunity as its own kind of finding (%s)",
    async (_b, initial, title) => {
      open(initial, 12, "a");
      await waitFor(() => expect(currentHeading()).toBe("Insights"));
      const card = screen.getByRole("heading", { name: title }).closest("section") as HTMLElement;
      expect(within(card).getByText("An opportunity")).toBeTruthy();
      expect(within(card).getByRole("heading", { name: "Estimated impact" })).toBeTruthy();
      expect(within(card).getByText(/This is an estimate\./)).toBeTruthy();
      const opportunities = screen
        .getByRole("heading", { name: "Biggest opportunities" })
        .closest("section") as HTMLElement;
      expect(opportunities.textContent).not.toContain("Nothing stands out yet.");
      // It is listed with the risks as a finding, but is not called one.
      const risks = screen
        .getByRole("heading", { name: "Biggest risks" })
        .closest("section") as HTMLElement;
      expect(risks.textContent).not.toMatch(title);
    },
  );

  it("sends someone with no business back to the start, like every screen that needs one", async () => {
    window.location.hash = "#/insights";
    render(<App />);
    await waitFor(() => expect(window.location.hash).toBe("#/welcome"));
  });

  it("works for a run that has ended", async () => {
    open(COFFEE, 14);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect(screen.getAllByRole("group", { name: /by week/ }).length).toBe(6);
  });
});

describe("reading a chart", () => {
  it("moves with the arrow keys and shows the figure for that week", async () => {
    const user = userEvent.setup();
    open(COFFEE, 6);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const revenue = screen.getAllByRole("group", { name: /Revenue by week/ })[0]!;
    const card = revenue.closest("figure") as HTMLElement;
    expect(within(card).getByText(/\(latest\)/)).toBeTruthy();
    revenue.focus();
    await user.keyboard("{ArrowLeft}{ArrowLeft}");
    // The figure above the chart (the spoken copy of it, in the status region, starts with the figure).
    expect(within(card).getByText(/^in week 4$/)).toBeTruthy();
    expect(within(card).queryByText(/\(latest\)/)).toBeNull();
  });

  it("says each week aloud as the arrow keys move, for a screen reader", async () => {
    const user = userEvent.setup();
    open(COFFEE, 6);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const revenue = screen.getAllByRole("group", { name: /Revenue by week/ })[0]!;
    const card = revenue.closest("figure") as HTMLElement;
    const spoken = () => within(card).getByRole("status").textContent;

    // Nothing is announced when the page loads, or when the chart is first focused.
    expect(spoken()).toBe("");
    revenue.focus();
    expect(spoken()).toBe("");

    // The words match what is shown above the chart, week by week.
    await user.keyboard("{ArrowLeft}");
    expect(spoken()).toMatch(/^\$[\d,]+ in week 5$/);
    await user.keyboard("{Home}");
    expect(spoken()).toMatch(/^\$[\d,]+ in week 1$/);
    await user.keyboard("{End}");
    expect(spoken()).toMatch(/^\$[\d,]+ in week 6 \(latest\)$/);
    // At the end, another press says where you are rather than nothing.
    await user.keyboard("{ArrowRight}");
    expect(spoken()).toMatch(/in week 6 \(latest\)$/);
    // The headline and the spoken words agree.
    await user.keyboard("{ArrowLeft}");
    const headline = card.querySelector(".gu-chart__latest")?.textContent?.replace(/\s+/g, " ");
    expect(headline?.trim()).toBe(spoken());

    // Leaving the chart clears it, so nothing stale is read when it is focused again.
    revenue.blur();
    await waitFor(() => expect(spoken()).toBe(""));
  });
});

describe("what the playtest log records about Insights", () => {
  const entries = (name: string) => readLog().filter((e) => e.name === name);

  it("records that Insights was opened, with the week count and the findings on the page", async () => {
    open(COFFEE, 5);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const viewed = entries("insights_viewed");
    expect(viewed).toHaveLength(1);
    expect(viewed[0]?.data).toEqual({
      weeks: 5,
      findings: [{ id: "cash_runway", severity: "high" }],
    });
  });

  it("records ids and priorities only: nothing the page says, and nothing the player typed", async () => {
    open({ ...COFFEE, businessName: "Zorblax Roasters" }, 5);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    const text = JSON.stringify(readLog());
    expect(text).not.toMatch(/Zorblax|could run short|Priority/);
  });

  it("records an empty list when nothing is flagged, and none before the first week", async () => {
    open({ ...COFFEE, startingCash: 5_000_000 }, 3, "a");
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect(entries("insights_viewed")[0]?.data).toEqual({ weeks: 3, findings: [] });
  });

  it("records one entry per visit, also in development mode, which runs effects twice", async () => {
    let run: SavedRun = createRun({ initial: COFFEE, seed: "ins-a" });
    for (let i = 0; i < 5; i++) run = finishWeek(run);
    window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
    window.location.hash = "#/insights";
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect(entries("insights_viewed")).toHaveLength(1);
  });

  it("records a visit each time Insights is opened again", async () => {
    const user = userEvent.setup();
    open(COFFEE, 5);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    await user.click(screen.getByRole("link", { name: "Home" }));
    await waitFor(() => expect(currentHeading()).toBe("Home"));
    await user.click(screen.getByRole("link", { name: "Insights" }));
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect(entries("insights_viewed")).toHaveLength(2);
  });

  it("records which chart's table was opened, when it opens and not when it closes", async () => {
    const user = userEvent.setup();
    open(COFFEE, 5);
    await waitFor(() => expect(currentHeading()).toBe("Insights"));
    expect(entries("chart_table_opened")).toHaveLength(0);
    await user.click(screen.getByText("Show revenue as a table"));
    await waitFor(() => expect(entries("chart_table_opened")).toHaveLength(1));
    expect(entries("chart_table_opened")[0]?.data).toEqual({ chart: "revenue" });
    await user.click(screen.getByText("Show revenue as a table")); // closes it
    expect(entries("chart_table_opened")).toHaveLength(1);
    await user.click(screen.getByText("Show profit as a table"));
    await waitFor(() => expect(entries("chart_table_opened")).toHaveLength(2));
    expect(entries("chart_table_opened")[1]?.data).toEqual({ chart: "profit" });
  });
});
