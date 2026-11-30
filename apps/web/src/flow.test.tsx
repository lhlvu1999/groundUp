import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { App } from "./App";
import { RUN_KEY, loadRun } from "./lib/storage";
import { readLog } from "./lib/analytics";
import {
  currentHeading,
  finishWeekThroughUi,
  go,
  playToEnd,
  seededRun,
  shownWeek,
  viewOf,
} from "./test/helpers";

/** Opens the app at a route, with a saved run in the browser (as if the player had played before). */
function renderWithRun(weeks: number, hash: string, seed?: string) {
  const run = seededRun(weeks, seed);
  window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
  window.location.hash = hash;
  return { run, ...render(<App />) };
}

/** The value shown on a metric card, by its label. */
function metricValue(label: string): string | undefined {
  return (
    screen.getByText(label, { selector: "dt" }).closest("dl")?.querySelector("dd")?.textContent ??
    undefined
  );
}

async function setUpBusiness(user: ReturnType<typeof userEvent.setup>) {
  window.location.hash = "#/welcome";
  render(<App />);
  await user.click(screen.getByRole("link", { name: "Start Simulation" }));
  await user.click(await screen.findByRole("button", { name: "Next" }));
  await user.click(screen.getByRole("radio", { name: "Downtown" }));
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.click(screen.getByRole("radio", { name: /Normal/ }));
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.type(screen.getByLabelText("Business name"), "Northstar Coffee");
  await user.click(screen.getByRole("button", { name: "See your business" }));
}

describe("first run: landing to an open business", () => {
  it("walks from the landing page through setup to Home, and saves the business", async () => {
    const user = userEvent.setup();
    await setUpBusiness(user);

    expect(await screen.findByRole("heading", { level: 1, name: "Northstar Coffee" })).toBeTruthy();
    expect(screen.getAllByText("$50,000", { selector: "dd" })).toHaveLength(2);
    expect(
      screen.getByText(/bring your sales up to 80% of what the shop needs to cover its costs/),
    ).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Open the Doors" }));
    await waitFor(() => expect(currentHeading()).toBe("Home"));
    expect(screen.getByText("Northstar Coffee")).toBeTruthy();
    expect(shownWeek()).toBe(1);

    const saved = loadRun().run;
    expect(saved?.record.initial.businessName).toBe("Northstar Coffee");
    expect(saved?.record.initial.locationId).toBe("downtown");
    expect(saved?.record.initial.startingCash).toBe(5_000_000);
    expect(readLog().map((e) => e.name)).toContain("run_started");
  });

  it("lets the Coffee Shop and the Online Store be chosen; the others are coming soon and cannot be selected", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/new";
    render(<App />);
    expect(screen.getByRole("radio", { name: "Coffee Shop" })).toHaveProperty("checked", true);
    expect(screen.getByRole("radio", { name: /Online Store/ })).toHaveProperty("disabled", false);
    for (const name of ["Restaurant", "Salon", "Cleaning Service", "SaaS Startup"]) {
      const radio = screen.getByRole("radio", { name });
      expect(radio).toHaveProperty("disabled", true);
      expect(within(radio.closest("label") as HTMLElement).getByText("Coming soon")).toBeTruthy();
    }
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      screen.getByRole("heading", { level: 1, name: "Where do you want to start?" }),
    ).toBeTruthy();
  });

  it("will not go on without a location or budget, and checks the business name", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/new";
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("button", { name: "Next" })).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("radio", { name: "University" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("button", { name: "Next" })).toHaveProperty("disabled", true);
    await user.click(screen.getByRole("radio", { name: /Hard/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    // Empty name: an error, announced with the field.
    await user.click(screen.getByRole("button", { name: "See your business" }));
    const input = screen.getByLabelText("Business name");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByText("Give your business a name.")).toBeTruthy();

    // A suggestion fills the field and clears the error.
    await user.click(screen.getByRole("button", { name: "Study Break Coffee" }));
    expect((screen.getByLabelText("Business name") as HTMLInputElement).value).toBe(
      "Study Break Coffee",
    );
    expect(screen.queryByText("Give your business a name.")).toBeNull();
  });

  it("can step back through setup without losing choices", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/new";
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("radio", { name: "Residential" }));
    await user.click(screen.getByRole("button", { name: "Back" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("radio", { name: "Residential" })).toHaveProperty("checked", true);
  });

  it("sends someone who skipped setup back to finish it", () => {
    window.location.hash = "#/meet";
    render(<App />);
    expect(currentHeading()).toBe("Let's finish setting up");
  });

  it("notes interest in Live Business Mode on this device only", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/welcome";
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Notify me" }));
    expect(screen.getByRole("button", { name: "Interest noted" })).toHaveProperty("disabled", true);
    expect(screen.getByText(/nothing was sent/)).toBeTruthy();
    expect(readLog().map((e) => e.name)).toContain("live_interest");
  });
});

describe("a week of play", () => {
  it("shows what needs attention at week 3, with the engine's own estimate", () => {
    renderWithRun(2, "#/");
    expect(shownWeek()).toBe(3);
    expect(screen.getByText("1 thing needs your attention.")).toBeTruthy();
    const card = screen.getByRole("article", { name: "Coffee costs are increasing" });
    expect(within(card).getByText(/profit over the next 8 weeks/)).toBeTruthy();
    expect(within(card).getByText("Estimate if you do nothing")).toBeTruthy();
  });

  it("goes from Today to a decision with a prediction, and applies it when the week finishes", async () => {
    const user = userEvent.setup();
    renderWithRun(2, "#/today");
    expect(currentHeading()).toBe("Today");
    expect(screen.getByText("Item 1 of 1")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Review" }));
    expect(currentHeading()).toBe("Coffee costs are increasing");
    expect(screen.getAllByText("Cost per cup").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/\$1\.62 → \$1\.80/)).toBeTruthy();

    await user.click(screen.getByRole("link", { name: "Choose a Response" }));
    expect(currentHeading()).toBe("What do you want to do?");
    expect(screen.queryByText("What do you expect to happen?")).toBeNull();

    await user.click(screen.getByRole("radio", { name: "Raise your price by 6%" }));
    expect(screen.getByText("What do you expect to happen?")).toBeTruthy();
    await user.click(
      within(screen.getByRole("group", { name: "Profit" })).getByRole("radio", { name: "Higher" }),
    );
    await user.click(
      within(screen.getByRole("group", { name: "Customers" })).getByRole("radio", {
        name: "Fewer",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Confirm decision" }));

    // Back on Today: the decision is staged and can be changed or taken back; nothing has happened yet.
    expect(currentHeading()).toBe("Today");
    expect(screen.getByRole("heading", { level: 2, name: "Decided this week" })).toBeTruthy();
    expect(screen.getByText("Raise your price by 6%")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Done for today" })).toBeTruthy();
    expect(loadRun().run?.record.decisions).toHaveLength(2);
    expect(loadRun().run?.staged).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Finish Week" }));
    expect(screen.getByRole("status").textContent).toBe("A week passes...");
    await user.click(screen.getByRole("button", { name: "Skip" }));

    // The result: what the decision did, what was expected, and a moment to reflect.
    await waitFor(() => expect(currentHeading()).toBe("Here's what happened"));
    expect(shownWeek()).toBe(4);
    expect(screen.getByText("Raise your price by 6%")).toBeTruthy();
    expect(screen.getByText(/What this decision did this week: profit/)).toBeTruthy();
    expect(screen.getByText("You expected:", { exact: false })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Why it happened" })).toBeTruthy();
    for (const title of ["Customers", "Profit", "Cash"]) {
      expect(screen.getByRole("region", { name: title })).toBeTruthy();
    }

    const saved = loadRun().run;
    expect(saved?.record.decisions).toHaveLength(3);
    expect(saved?.record.decisions[2]?.[0]?.prediction).toEqual({
      profit: "up",
      customers: "down",
    });
    expect(saved?.staged).toEqual([]);
  });

  it("changes the state the way the choice says it will", async () => {
    const user = userEvent.setup();
    renderWithRun(2, "#/today");
    await user.click(screen.getByRole("button", { name: "Review" }));
    await user.click(screen.getByRole("link", { name: "Choose a Response" }));
    await user.click(screen.getByRole("radio", { name: "Raise your price by 6%" }));
    await user.click(screen.getByRole("button", { name: "Skip prediction" }));
    await user.click(screen.getByRole("button", { name: "Confirm decision" }));
    await user.click(screen.getByRole("button", { name: "Finish Week" }));
    await user.click(screen.getByRole("button", { name: "Skip" }));
    const state = viewOf(loadRun().run as NonNullable<ReturnType<typeof loadRun>["run"]>).state;
    expect(state.stats.price).toBe(530);
    expect(state.stats.ingredientCost).toBe(180);
  });

  it("lets a decision be changed or taken back before the week ends", async () => {
    const user = userEvent.setup();
    renderWithRun(2, "#/today");
    await user.click(screen.getByRole("button", { name: "Review" }));
    await user.click(screen.getByRole("link", { name: "Choose a Response" }));
    await user.click(screen.getByRole("radio", { name: "Find another supplier" }));
    await user.click(screen.getByRole("button", { name: "Confirm decision" }));

    // Change it.
    await user.click(screen.getByRole("link", { name: /Change your decision on Coffee costs/ }));
    expect(screen.getByRole("radio", { name: "Find another supplier" })).toHaveProperty(
      "checked",
      true,
    );
    await user.click(screen.getByRole("radio", { name: "Keep your current price" }));
    await user.click(screen.getByRole("button", { name: "Confirm decision" }));
    expect(screen.getByText("Keep your current price")).toBeTruthy();
    expect(loadRun().run?.staged).toHaveLength(1);

    // Take it back: the event is waiting again.
    await user.click(screen.getByRole("button", { name: /Take back your decision/ }));
    expect(loadRun().run?.staged).toHaveLength(0);
    expect(screen.getByRole("heading", { level: 2, name: "Up next" })).toBeTruthy();
  });

  it("lets an event be put off, shows the cost of waiting, and brings it back next week", async () => {
    const user = userEvent.setup();
    renderWithRun(2, "#/today");
    await user.click(screen.getByRole("button", { name: "Review" }));
    await user.click(screen.getByRole("button", { name: "Decide later" }));

    expect(currentHeading()).toBe("Today");
    expect(screen.getByRole("heading", { level: 2, name: "Decide later" })).toBeTruthy();
    expect(screen.getByText(/Estimate if you wait:/)).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "Done for today" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Finish Week" }));
    await user.click(screen.getByRole("button", { name: "Skip" }));
    await waitFor(() => expect(currentHeading()).toBe("Here's what happened"));

    // Still waiting a week later, and no longer marked as put off.
    go("#/today");
    expect(shownWeek()).toBe(4);
    expect(screen.getByRole("heading", { level: 2, name: "Up next" })).toBeTruthy();
    expect(screen.getByRole("article", { name: "Coffee costs are increasing" })).toBeTruthy();
    expect(screen.queryByRole("heading", { level: 2, name: "Decide later" })).toBeNull();
  });

  it("says so when an event can wait no longer, and what will happen instead", async () => {
    const user = userEvent.setup();
    // The supplier event can be put off for two weeks; at week 5 it has none left.
    renderWithRun(4, "#/today");
    await user.click(screen.getByRole("button", { name: "Review" }));
    expect(screen.getByText(/This cannot wait\./)).toBeTruthy();
    expect(screen.getByText(/\u201cKeep your current price\u201d will go ahead/)).toBeTruthy();
  });

  it("shows a quiet week with nothing to decide, and a way to finish it", () => {
    renderWithRun(1, "#/today");
    expect(screen.getByText("Nothing needs your attention this week.")).toBeTruthy();
    expect(screen.getByRole("heading", { level: 3, name: "A quiet week" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Finish Week" })).toBeTruthy();
  });

  it("records reflections, and keeps them after the page is reloaded", async () => {
    const user = userEvent.setup();
    renderWithRun(2, "#/today");
    await user.click(screen.getByRole("button", { name: "Review" }));
    await user.click(screen.getByRole("link", { name: "Choose a Response" }));
    await user.click(screen.getByRole("radio", { name: "Raise your price by 6%" }));
    await user.click(screen.getByRole("button", { name: "Confirm decision" }));
    await user.click(screen.getByRole("button", { name: "Finish Week" }));
    await user.click(screen.getByRole("button", { name: "Skip" }));

    await user.click(await screen.findByRole("radio", { name: "A smaller change" }));
    expect(Object.values(loadRun().run?.reflections ?? {})).toEqual(["smaller"]);

    go("#/decisions");
    expect(screen.getByText(/Looking back: a smaller change/)).toBeTruthy();
    expect(readLog().map((e) => e.name)).toContain("reflect_chosen");
  });

  it("opens a plain-language explanation from a driver", async () => {
    const user = userEvent.setup();
    renderWithRun(2, "#/today");
    await user.click(screen.getByRole("button", { name: "Review" }));
    await user.click(screen.getByRole("link", { name: "Choose a Response" }));
    await user.click(screen.getByRole("radio", { name: "Raise your price by 6%" }));
    await user.click(screen.getByRole("button", { name: "Confirm decision" }));
    await user.click(screen.getByRole("button", { name: "Finish Week" }));
    await user.click(screen.getByRole("button", { name: "Skip" }));

    const explain = (await screen.findAllByRole("button", { name: /^Explain/ }))[0] as HTMLElement;
    await user.click(explain);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { level: 2 })).toBeTruthy();
    expect(dialog.textContent).toMatch(/price|margin|cash|cost/i);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(readLog().map((e) => e.name)).toContain("explain_opened");
  });
});

describe("save and resume", () => {
  it("resumes the same business after the page is closed and reopened", async () => {
    const user = userEvent.setup();
    const first = renderWithRun(2, "#/today");
    await user.click(screen.getByRole("button", { name: "Review" }));
    await user.click(screen.getByRole("link", { name: "Choose a Response" }));
    await user.click(screen.getByRole("radio", { name: "Raise your price by 6%" }));
    await user.click(screen.getByRole("button", { name: "Confirm decision" }));
    const before = loadRun().run;
    first.unmount();

    // A new page load: nothing in memory, only what was saved.
    window.location.hash = "#/today";
    render(<App />);
    expect(shownWeek()).toBe(3);
    expect(screen.getByRole("heading", { level: 2, name: "Decided this week" })).toBeTruthy();
    expect(screen.getByText("Raise your price by 6%")).toBeTruthy();
    expect(JSON.stringify(loadRun().run?.record)).toBe(JSON.stringify(before?.record));
  });

  it("resumes exactly: the same cash and customers as before", async () => {
    const user = userEvent.setup();
    const first = renderWithRun(0, "#/");
    await finishWeekThroughUi(user);
    await finishWeekThroughUi(user);
    go("#/");
    const cash = metricValue("Cash");
    expect(cash).toMatch(/^-?\$[\d,]+$/);
    first.unmount();

    window.location.hash = "#/";
    render(<App />);
    expect(shownWeek()).toBe(3);
    expect(metricValue("Cash")).toBe(cash);
  });

  it("offers to continue from the landing page, and to start over only after confirming", async () => {
    const user = userEvent.setup();
    renderWithRun(3, "#/welcome");
    expect(screen.getByRole("heading", { level: 2, name: "Continue Test Cafe" })).toBeTruthy();
    expect(screen.getByText(/You are in week 4 of 12/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Continue" }).getAttribute("href")).toBe("#/");

    await user.click(screen.getByRole("button", { name: "Start over" }));
    const dialog = screen.getByRole("dialog", { name: "Delete this business?" });
    await user.click(within(dialog).getByRole("button", { name: "Keep it" }));
    expect(loadRun().run).not.toBeNull();

    await user.click(screen.getByRole("button", { name: "Start over" }));
    await user.click(screen.getByRole("button", { name: "Delete and start over" }));
    expect(loadRun().run).toBeNull();
    expect(currentHeading()).toBe("What kind of business do you want to run?");
  });

  it("warns before a new business replaces a saved one", async () => {
    const user = userEvent.setup();
    renderWithRun(1, "#/new");
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("radio", { name: "Downtown" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("radio", { name: /Easy/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.type(screen.getByLabelText("Business name"), "Second Try");
    await user.click(screen.getByRole("button", { name: "See your business" }));
    expect(screen.getByText(/Opening the doors here will replace it/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Open the Doors" }));
    expect(loadRun().run?.record.initial.businessName).toBe("Second Try");
    expect(loadRun().run?.record.decisions).toEqual([]);
  });

  it("explains a damaged save and starts clean instead of crashing", () => {
    window.localStorage.setItem(RUN_KEY, "{definitely not json");
    window.location.hash = "#/welcome";
    render(<App />);
    expect(screen.getByText(/couldn't read your saved business/)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: /Continue/ })).toBeNull();
  });

  it("explains a save from an older version of the game", () => {
    const old = seededRun(1);
    old.record.engineVersion = "0.0.1";
    window.localStorage.setItem(RUN_KEY, JSON.stringify(old));
    window.location.hash = "#/welcome";
    render(<App />);
    expect(screen.getByText(/older version of the game and can't be opened/)).toBeTruthy();
  });

  it("discards a save that passes the shape check but cannot be replayed", () => {
    const run = seededRun(1);
    run.record.decisions[0] = [{ eventInstanceId: "nope#1", optionId: "x" }];
    window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
    window.location.hash = "#/welcome";
    render(<App />);
    expect(screen.getByText(/couldn't read your saved business/)).toBeTruthy();
    expect(window.localStorage.getItem(RUN_KEY)).toBeNull();
  });
});

describe("guards", () => {
  it.each(["#/", "#/today", "#/decisions", "#/result", "#/end", "#/event/x%231", "#/decide/x%231"])(
    "%s sends someone with no business to the start",
    async (hash) => {
      window.location.hash = hash;
      render(<App />);
      await waitFor(() => expect(currentHeading()).toBe("Build it. Run it. Grow it."));
    },
  );

  it("says so when an event is no longer open, instead of showing a broken page", () => {
    renderWithRun(2, "#/event/old_event%237");
    expect(currentHeading()).toBe("This decision is no longer open");
    go("#/decide/old_event%237");
    expect(currentHeading()).toBe("This decision is no longer open");
  });

  it("shows an empty result screen before the first week", () => {
    renderWithRun(0, "#/result");
    expect(
      screen.getByRole("heading", { level: 2, name: "Nothing has happened yet" }),
    ).toBeTruthy();
  });

  it("sends someone from the end of a run away from the in-progress screens", async () => {
    const user = userEvent.setup();
    renderWithRun(0, "#/");
    await playToEnd(user);
    expect(currentHeading()).toMatch(/You made it|ran out of cash/);
    go("#/today");
    await waitFor(() => expect(currentHeading()).toMatch(/You made it|ran out of cash/));
  });

  it("returns to Home if the results are opened before a run has ended", async () => {
    renderWithRun(2, "#/end");
    await waitFor(() => expect(currentHeading()).toBe("Home"));
  });
});

describe("a whole run", () => {
  it("plays 12 weeks through the real screens and ends with a summary of what shaped the result", async () => {
    const user = userEvent.setup();
    renderWithRun(0, "#/");
    await playToEnd(user);

    const heading = currentHeading();
    expect(heading).toMatch(/You made it through \d+ weeks|Your business ran out of cash/);
    expect(screen.getByRole("heading", { level: 2, name: "Where you ended" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "What shaped your run" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Play again" }).getAttribute("href")).toBe("#/new");

    const view = viewOf(loadRun().run as NonNullable<ReturnType<typeof loadRun>["run"]>);
    expect(["complete", "bankrupt"]).toContain(view.status);
    expect(readLog().map((e) => e.name)).toContain("run_ended");
  });

  it("lists everything that was decided in the history, newest first, with prediction verdicts", async () => {
    const user = userEvent.setup();
    renderWithRun(2, "#/today");
    await user.click(screen.getByRole("button", { name: "Review" }));
    await user.click(screen.getByRole("link", { name: "Choose a Response" }));
    await user.click(screen.getByRole("radio", { name: "Raise your price by 6%" }));
    await user.click(
      within(screen.getByRole("group", { name: "Profit" })).getByRole("radio", { name: "Higher" }),
    );
    await user.click(screen.getByRole("button", { name: "Confirm decision" }));
    await user.click(screen.getByRole("button", { name: "Finish Week" }));
    await user.click(screen.getByRole("button", { name: "Skip" }));
    await playToEnd(user);

    go("#/decisions");
    const history = screen
      .getByRole("heading", { level: 2, name: "History" })
      .closest("section") as HTMLElement;
    expect(within(history).getByText(/You chose:/)).toBeTruthy();
    expect(within(history).getAllByText(/Week \d+/).length).toBeGreaterThanOrEqual(2);
    expect(within(history).getAllByText("Went ahead on its own").length).toBeGreaterThan(0);
  });

  it("shows the empty history as a prompt to act", () => {
    renderWithRun(0, "#/decisions");
    expect(screen.getByRole("heading", { level: 3, name: "No decisions yet" })).toBeTruthy();
    expect(
      screen.getByText("Decisions will appear here after you respond to business events."),
    ).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "View Today" }).length).toBeGreaterThan(0);
  });
});

describe("accessibility of every screen", () => {
  const OUTLINE = (hash: string) => {
    window.location.hash = hash;
  };

  /** Heading levels must not skip, and there is exactly one h1. */
  function expectGoodOutline() {
    const levels = screen.getAllByRole("heading").map((h) => Number(h.tagName.slice(1)));
    expect(levels.filter((l) => l === 1)).toHaveLength(1);
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i] as number).toBeLessThanOrEqual((levels[i - 1] as number) + 1);
    }
  }

  const screens: [string, number, string][] = [
    ["welcome", 0, "#/welcome"],
    ["setup", 0, "#/new"],
    ["home, week 1", 0, "#/"],
    ["home, week 3 with an event", 2, "#/"],
    ["today", 2, "#/today"],
    ["event", 2, "#/event/supplier_price_increase%232"],
    ["decision", 2, "#/decide/supplier_price_increase%232"],
    ["decisions", 3, "#/decisions"],
    ["result", 3, "#/result"],
  ];

  it.each(screens)(
    "%s: no axe violations and a sound heading outline",
    async (_name, weeks, hash) => {
      OUTLINE(hash);
      const { container } =
        weeks === 0 && hash === "#/welcome" ? render(<App />) : renderWithRun(weeks, hash);
      expectGoodOutline();
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it("setup steps, the meet screen and the end screen have no axe violations", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/new";
    const { container } = render(<App />);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expectGoodOutline();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("radio", { name: "Downtown" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("radio", { name: /Normal/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.type(screen.getByLabelText("Business name"), "A Cafe");
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "See your business" }));
    expectGoodOutline();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("the end screen has no axe violations", async () => {
    const user = userEvent.setup();
    const { container } = renderWithRun(0, "#/");
    await playToEnd(user);
    expectGoodOutline();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("the deferred and decided lists on Today have no axe violations", async () => {
    const user = userEvent.setup();
    const { container } = renderWithRun(2, "#/today");
    await user.click(screen.getByRole("button", { name: "Review" }));
    await user.click(screen.getByRole("button", { name: "Decide later" }));
    expectGoodOutline();
    expect(await axe(container)).toHaveNoViolations();
    await act(async () => {});
  });
});
