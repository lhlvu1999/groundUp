import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import {
  CASH_CAP,
  DIMENSION_CAP,
  HEALTH_DIMENSIONS,
  HEALTH_WEIGHTS,
  TREND_THRESHOLD,
  statusForScore,
} from "@groundup/metrics";
import type { InitialConditions } from "@groundup/engine";
import { App } from "./App";
import { statusBands } from "./components/HealthSheet";
import { clearLog, readLog } from "./lib/analytics";
import { createRun, finishWeek } from "./lib/game";
import type { SavedRun } from "./lib/game";
import { RUN_KEY } from "./lib/storage";
import { foreignWord } from "./testers/words";
import { currentHeading } from "./test/helpers";

/**
 * "How is this calculated?" on Home. Everything it says with a number is read from the scoring
 * code, and each business reads it in its own words.
 */

const COFFEE: InitialConditions = {
  businessName: "Test Cafe",
  businessType: "coffee_shop",
  locationId: "downtown",
  startingCash: 5_000_000,
  startDate: "2026-01-05",
};
const STORE: InitialConditions = {
  businessName: "Test Store",
  businessType: "online_store",
  locationId: "website",
  startingCash: 1_000_000,
  startDate: "2026-01-05",
};

function openHome(initial: InitialConditions, weeks: number) {
  let run: SavedRun = createRun({ initial, seed: "health-sheet" });
  for (let i = 0; i < weeks; i++) run = finishWeek(run);
  window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
  window.location.hash = "#/";
  return render(<App />);
}

async function openSheet(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "How is this calculated?" }));
  return screen.getByRole("dialog", { name: "How your business health is worked out" });
}

beforeEach(() => {
  window.localStorage.clear();
  clearLog();
});

describe.each([
  ["the coffee shop", COFFEE, "coffee_shop"],
  ["the online store", STORE, "online_store"],
] as const)("the health explanation of %s", (_name, initial, business) => {
  it("opens from Home, names the five areas, and closes again", async () => {
    const user = userEvent.setup();
    openHome(initial, 3);
    await waitFor(() => expect(currentHeading()).toBe("Home"));
    const sheet = await openSheet(user);
    const terms = within(sheet)
      .getAllByRole("term")
      .map((term) => term.textContent ?? "");
    for (const name of ["Sales", "Profitability", "Cash", "Operations", "People"]) {
      expect(terms.filter((term) => term.startsWith(name))).toHaveLength(1);
    }
    await user.click(within(sheet).getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says each area's weight, taken from the scoring code, with the biggest first", async () => {
    const user = userEvent.setup();
    openHome(initial, 3);
    const sheet = await openSheet(user);
    const terms = within(sheet)
      .getAllByRole("term")
      .map((t) => t.textContent ?? "");
    expect(terms).toHaveLength(HEALTH_DIMENSIONS.length);
    for (const id of HEALTH_DIMENSIONS) {
      const pct = `${Math.round(HEALTH_WEIGHTS[id] * 100)}%`;
      const term = terms.find((t) => t.toLowerCase().startsWith(id.slice(0, 4)));
      expect(term, id).toContain(pct);
    }
    const weights = terms.map((t) => Number(/counts for (\d+)%/.exec(t)?.[1]));
    expect([...weights].sort((a, b) => b - a)).toEqual(weights);
    expect(weights.reduce((a, b) => a + b, 0)).toBe(100);
  });

  it("states both safety rules with the real limits", async () => {
    const user = userEvent.setup();
    openHome(initial, 3);
    const text = (await openSheet(user)).textContent ?? "";
    expect(text).toContain(
      `If Cash scores below ${CASH_CAP.below}, the overall score cannot go above ${CASH_CAP.cap}`,
    );
    expect(text).toContain(
      `If any area scores below ${DIMENSION_CAP.below}, the overall score cannot go above ${DIMENSION_CAP.cap}`,
    );
    expect(text).toContain(`A change of ${TREND_THRESHOLD} points or more`);
  });

  it("uses this business's own words and no word from the other", async () => {
    const user = userEvent.setup();
    openHome(initial, 3);
    const text = (await openSheet(user)).textContent ?? "";
    expect(foreignWord(business, text)).toBeNull();
    // No unfilled placeholder and no raw key shows through.
    expect(text).not.toMatch(/\{\w+\}|health\.how/);
  });

  it("has no accessibility violations while open", async () => {
    const user = userEvent.setup();
    const { container } = openHome(initial, 3);
    await openSheet(user);
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });

  it("is also there before the first week, when there is no score yet", async () => {
    const user = userEvent.setup();
    openHome(initial, 0);
    expect(await openSheet(user)).toBeTruthy();
  });
});

describe("the words for each score", () => {
  it("cover every score from 0 to 100 once, in order, and agree with the scoring code", () => {
    const bands = statusBands();
    expect(bands.map((b) => b.status)).toEqual(["strong", "good", "attention", "risk"]);
    for (let score = 0; score <= 100; score++) {
      const band = bands.find((b, i) => score >= b.from && (i === 0 || score < bands[i - 1]!.from));
      expect(band?.status, String(score)).toBe(statusForScore(score));
    }
  });
});

describe("the two businesses explain operations differently", () => {
  it("talks about waits and customers in the shop, days to ship and orders in the store", async () => {
    const user = userEvent.setup();
    const coffee = openHome(COFFEE, 3);
    const a = (await openSheet(user)).textContent ?? "";
    coffee.unmount();
    window.localStorage.clear();
    openHome(STORE, 3);
    const b = (await openSheet(user)).textContent ?? "";
    expect(a).toMatch(/how long customers wait/i);
    expect(b).toMatch(/days orders take to ship/i);
    expect(b).not.toMatch(/customers wait/i);
  });
});

describe("what the playtest log records about the health explanation", () => {
  it("records each time it is opened, with how many weeks had been played, and not when it closes", async () => {
    const user = userEvent.setup();
    openHome(COFFEE, 3);
    await waitFor(() => expect(currentHeading()).toBe("Home"));
    expect(readLog().filter((e) => e.name === "health_sheet_opened")).toHaveLength(0);
    const sheet = await openSheet(user);
    await user.click(within(sheet).getByRole("button", { name: "Got it" }));
    expect(readLog().filter((e) => e.name === "health_sheet_opened")).toHaveLength(1);
    await openSheet(user);
    const opened = readLog().filter((e) => e.name === "health_sheet_opened");
    expect(opened).toHaveLength(2);
    expect(opened[0]?.data).toEqual({ weeks: 3 });
  });
});
