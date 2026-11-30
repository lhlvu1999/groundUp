import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { App } from "./App";
import { ShareCard } from "./components/ShareCard";
import { createRun, finishWeek } from "./lib/game";
import { buildSubmission } from "./lib/share";
import { loadRun } from "./lib/storage";
import { RUN_KEY } from "./lib/storage";
import { currentHeading, go, seededRun } from "./test/helpers";

/**
 * The online store played through the real screens (ONLINE_STORE_PLAN.md O4): the setup asks
 * store questions, every screen uses store words, and no coffee-shop word reaches a store player.
 */

/** The words on screen, with a space between elements (textContent glues them together). */
function screenText(): string {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const parts: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const tag = node.parentElement?.tagName;
    if (tag === "SCRIPT" || tag === "STYLE") continue;
    const text = node.nodeValue?.trim();
    if (text) parts.push(text);
  }
  return parts.join(" ");
}

/** Words that belong to the coffee shop. "shop" is allowed only as the channel's name or a boutique ("gift shop"). */
const COFFEE_WORDS =
  /\b(coffee|cups?|baristas?|espresso|latte|drinks?|brew\w*|beans?|caf[eé]s?|menu|counter|walk-?ins?|neighbou?rhood|ingredients?|portions?|minutes|opening hours)\b/i;
const SHOP_WORD = /\bshops?\b/i;

function expectStoreWords(where: string): void {
  const text = screenText().replace(/Social media shop|gift shop/g, "");
  expect(text.match(COFFEE_WORDS)?.[0], `${where}: coffee word`).toBeUndefined();
  expect(text.match(SHOP_WORD)?.[0], `${where}: "shop"`).toBeUndefined();
}

async function setUpStore(user: ReturnType<typeof userEvent.setup>, channel = "Your own website") {
  window.location.hash = "#/welcome";
  render(<App />);
  await user.click(screen.getByRole("link", { name: "Start Simulation" }));
  await user.click(await screen.findByRole("radio", { name: /Online Store/ }));
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.click(screen.getByRole("radio", { name: channel }));
  await user.click(screen.getByRole("button", { name: "Next" }));
  await user.click(screen.getByRole("radio", { name: /Normal/ }));
  await user.click(screen.getByRole("button", { name: "Next" }));
}

describe("online store: setup", () => {
  it("asks where you will sell, shows channels with their fees, and offers store names", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/new";
    render(<App />);
    await user.click(screen.getByRole("radio", { name: /Online Store/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    expect(screen.getByRole("heading", { level: 1, name: "Where will you sell?" })).toBeTruthy();
    for (const name of ["Craft marketplace", "Your own website", "Social media shop"]) {
      expect(screen.getByRole("radio", { name })).toBeTruthy();
    }
    const card = screen.getByRole("radio", { name: "Craft marketplace" }).closest("label");
    expect(within(card as HTMLElement).getByText(/Fees/)).toBeTruthy();
    expect(within(card as HTMLElement).getByText(/Shoppers/)).toBeTruthy();
    expect(screen.queryByText(/Rent/)).toBeNull();
    expectStoreWords("channel step");

    await user.click(screen.getByRole("radio", { name: "Craft marketplace" }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    // Budgets are the store's own, much smaller than a coffee shop's.
    expect(screen.getByRole("radio", { name: /Normal: \$10,000/ })).toBeTruthy();
    expect(screen.getByRole("radio", { name: /Hard: \$6,500/ })).toBeTruthy();
    await user.click(screen.getByRole("radio", { name: /Normal/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));

    const ideas = within(screen.getByRole("group", { name: "Name ideas" })).getAllByRole("button");
    expect(ideas.length).toBeGreaterThan(0);
    expect(ideas.map((b) => b.textContent).join(" ")).not.toMatch(/coffee|bean|cup|espresso/i);
  });

  it("lets a player with a saved coffee shop start a store", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(RUN_KEY, JSON.stringify(seededRun(2)));
    window.location.hash = "#/new";
    render(<App />);
    await user.click(screen.getByRole("radio", { name: /Online Store/ }));
    expect(screen.getByRole("radio", { name: /Online Store/ })).toHaveProperty("checked", true);
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { level: 1, name: "Where will you sell?" })).toBeTruthy();
    expect(screen.getByRole("radio", { name: "Your own website" })).toBeTruthy();
  });

  it("starts over the choices when the business is changed, so a coffee place is never used for a store", async () => {
    const user = userEvent.setup();
    window.location.hash = "#/new";
    render(<App />);
    await user.click(screen.getByRole("button", { name: "Next" }));
    await user.click(screen.getByRole("radio", { name: "Downtown" }));
    await user.click(screen.getByRole("button", { name: "Back" }));
    await user.click(screen.getByRole("radio", { name: /Online Store/ }));
    await user.click(screen.getByRole("button", { name: "Next" }));
    // Downtown does not exist for a store, and nothing is preselected.
    expect(screen.queryByRole("radio", { name: "Downtown" })).toBeNull();
    expect(screen.getByRole("button", { name: "Next" })).toHaveProperty("disabled", true);
  });

  it("shows the store's own starting picture and goal on the meet screen", async () => {
    const user = userEvent.setup();
    await setUpStore(user);
    await user.type(screen.getByLabelText("Business name"), "Hearth & Hand");
    await user.click(screen.getByRole("button", { name: "See your business" }));

    expect(await screen.findByRole("heading", { level: 1, name: "Hearth & Hand" })).toBeTruthy();
    expect(screen.getByText("Sales channel", { selector: "dt" })).toBeTruthy();
    expect(screen.getByText("Monthly channel fee", { selector: "dt" })).toBeTruthy();
    expect(screen.getByText("People making and packing", { selector: "dt" })).toBeTruthy();
    expect(screen.getByText("Orders", { selector: "dt" })).toBeTruthy();
    expect(screen.getByText(/of what the store needs to cover its costs/)).toBeTruthy();
    expect(screen.getByText(/New stores usually lose money at first/)).toBeTruthy();
    expect(screen.queryByText("Monthly rent")).toBeNull();
    expectStoreWords("meet screen");

    await user.click(screen.getByRole("button", { name: "Open the Doors" }));
    await waitFor(() => expect(currentHeading()).toBe("Home"));
    const saved = loadRun().run;
    expect(saved?.record.initial.businessType).toBe("online_store");
    expect(saved?.record.initial.locationId).toBe("website");
    expect(saved?.record.initial.startingCash).toBe(1_000_000);
  });
});

describe("online store: a whole run", () => {
  it("plays twelve weeks through the real screens with store words everywhere", async () => {
    const user = userEvent.setup();
    await setUpStore(user, "Craft marketplace");
    await user.type(screen.getByLabelText("Business name"), "Hearth & Hand");
    await user.click(screen.getByRole("button", { name: "See your business" }));
    await user.click(await screen.findByRole("button", { name: "Open the Doors" }));
    await waitFor(() => expect(currentHeading()).toBe("Home"));

    expect(screen.getByText("Orders", { selector: "dt" })).toBeTruthy();
    expect(screen.queryByText("Customers", { selector: "dt" })).toBeNull();
    expectStoreWords("home, week 1");

    const seen = new Set<string>();
    for (let week = 1; week <= 12; week++) {
      go("#/today");
      expectStoreWords(`today, week ${week}`);
      // Open the first event of the week, read it, and answer it with its second option.
      const review = screen.queryAllByRole("button", { name: "Review" })[0];
      if (review) {
        await user.click(review);
        expectStoreWords(`event, week ${week}`);
        seen.add("event");
        if (/Orders last week|Left from each order/.test(screenText())) seen.add("evidence");
        await user.click(await screen.findByRole("link", { name: /Choose a Response/ }));
        expectStoreWords(`decision, week ${week}`);
        const options = screen.getAllByRole("radio");
        await user.click((options[1] ?? options[0]) as HTMLElement);
        await user.click(screen.getByRole("button", { name: "Confirm decision" }));
        seen.add("decided");
      }
      go("#/today");
      const finish =
        screen.queryByRole("button", { name: "Finish Week" }) ??
        screen.getByRole("button", { name: /finish the week now/ });
      await user.click(finish);
      await user.click(await screen.findByRole("button", { name: "Skip" }));
      await screen.findByRole("heading", {
        level: 1,
        name: /Here's what happened|You made it|ran out of cash/,
      });
      const heading = currentHeading();
      if (/You made it|ran out of cash/.test(heading)) break;
      expectStoreWords(`result, week ${week}`);
      await user.click(await screen.findByRole("link", { name: /Continue/ }));
    }
    expect(seen.has("event")).toBe(true);
    expect(seen.has("decided")).toBe(true);
    // The evidence on an event page uses the store's labels.
    expect(seen.has("evidence")).toBe(true);
    expect(loadRun().run?.record.decisions.length).toBe(12);

    go("#/decisions");
    expectStoreWords("decisions");
    go("#/home");
    expectStoreWords("home, at the end");

    go("#/end");
    expectStoreWords("end");
    const found = await axe(document.body);
    expect(found.violations.map((v) => v.id)).toEqual([]);
  }, 120_000);
});

describe("online store: sharing", () => {
  const finishedStoreRun = () => {
    let run = createRun({
      initial: {
        businessName: "Hearth & Hand",
        businessType: "online_store",
        locationId: "website",
        startingCash: 1_000_000,
        startDate: "2026-01-05",
      },
      seed: "store-share",
    });
    for (let i = 0; i < 12; i++) run = finishWeek(run);
    return run;
  };

  it("is offered at the end of a store run, with the store's own words about what is shared", () => {
    vi.stubEnv("VITE_API_URL", "http://api.test");
    render(<ShareCard save={finishedStoreRun()} />);
    expect(screen.getByRole("button", { name: /Share/ })).toBeTruthy();
    expect(screen.getByText(/Each week.s cash, orders,/)).toBeTruthy();
    vi.unstubAllEnvs();
  });

  it("sends the store's record and weeks, and not the business name", () => {
    const save = finishedStoreRun();
    const sub = buildSubmission({
      save,
      log: [],
      clientRunId: "c1",
      now: "2026-02-01T11:00:00.000Z",
    });
    const record = sub.export.record as unknown as { initial: { businessType: string } };
    expect(record.initial.businessType).toBe("online_store");
    expect(sub.export.weeks).toHaveLength(12);
    expect(sub.export.run?.location).toBe("website");
    expect(JSON.stringify(sub)).not.toContain("Hearth & Hand");
  });
});

describe("online store: stock", () => {
  const storeRunAt = (weeks: number) => {
    let run = createRun({
      initial: {
        businessName: "Hearth & Hand",
        businessType: "online_store",
        locationId: "website",
        startingCash: 1_000_000,
        startDate: "2026-01-05",
      },
      seed: "store-stock",
    });
    for (let i = 0; i < weeks; i++) run = finishWeek(run);
    return run;
  };

  it("shows the shelf on Home: items on hand and the cash tied up in them", () => {
    window.localStorage.setItem(RUN_KEY, JSON.stringify(storeRunAt(2)));
    window.location.hash = "#/";
    render(<App />);
    expect(screen.getByText("Stock", { selector: "dt" })).toBeTruthy();
    expect(screen.getByText(/\d+ items/)).toBeTruthy();
    expect(screen.getByText(/tied up in stock/)).toBeTruthy();
  });

  it("shows no shelf for a coffee shop", () => {
    window.localStorage.setItem(RUN_KEY, JSON.stringify(seededRun(2)));
    window.location.hash = "#/";
    render(<App />);
    expect(screen.queryByText("Stock", { selector: "dt" })).toBeNull();
    expect(screen.queryByText(/tied up in stock/)).toBeNull();
  });

  it("puts the shelf in the evidence of a supply event", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(RUN_KEY, JSON.stringify(storeRunAt(2)));
    window.location.hash = "#/today";
    render(<App />);
    await user.click(await screen.findByRole("button", { name: "Review" }));
    expect(screen.getByText("Stock on hand", { selector: "dt" })).toBeTruthy();
    expect(screen.getByText("Stock on the way", { selector: "dt" })).toBeTruthy();
  });
});
