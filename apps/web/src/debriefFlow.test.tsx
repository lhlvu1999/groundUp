import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { InitialConditions } from "@groundup/engine";
import { App } from "./App";
import { clearLog, readLog } from "./lib/analytics";
import { createRun, deriveView, finishWeek, rewindTo, stageDecision } from "./lib/game";
import type { SavedRun } from "./lib/game";
import { RUN_KEY } from "./lib/storage";
import { foreignWord } from "./testers/words";
import { currentHeading } from "./test/helpers";

/**
 * The debrief screen: what shaped the run and what else could have happened, with every "what
 * if" the engine's own replay. Both businesses; a failed run; a run that was rewound.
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

function finished(
  initial: InitialConditions,
  pick = 1,
  options: { seed?: string; predict?: boolean; answer?: boolean } = {},
): SavedRun {
  let run = createRun({ initial, seed: options.seed ?? "debrief-ui" });
  for (let i = 0; i < 14; i++) {
    const view = deriveView(run);
    if (view.status !== "running") break;
    if (options.answer !== false) {
      for (const event of view.undecided) {
        const def = view.model.events.find((e) => e.id === event.definitionId)!;
        const option = def.options[Math.min(pick, def.options.length - 1)]!;
        run = stageDecision(run, {
          eventInstanceId: event.instanceId,
          optionId: option.id,
          ...(options.predict ? { prediction: { profit: "up", customers: "up" } } : {}),
        });
      }
    }
    run = finishWeek(run);
  }
  return run;
}

function openDebrief(run: SavedRun) {
  window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
  window.location.hash = "#/debrief";
  return render(<App />);
}

beforeEach(() => {
  window.localStorage.clear();
  clearLog();
});

describe.each([
  ["the coffee shop", COFFEE, "coffee_shop"],
  ["the online store", STORE, "online_store"],
] as const)("the debrief of %s", (_name, initial, business) => {
  it("is reached from the end screen and has the sections the spec asks for", async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(RUN_KEY, JSON.stringify(finished(initial)));
    window.location.hash = "#/end";
    render(<App />);
    await user.click(screen.getByRole("link", { name: "See your debrief" }));
    await waitFor(() => expect(currentHeading()).toBe("Debrief"));
    for (const heading of ["Where you ended", "Turning points", "What you learned", "What next"]) {
      expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
    }
  });

  it("shows where every option of a pivotal choice would have led, with the player's own marked", () => {
    openDebrief(finished(initial));
    const tables = screen.getAllByRole("table");
    expect(tables.length).toBeGreaterThan(0);
    const table = tables[0]!;
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.length).toBeGreaterThanOrEqual(3);
    expect(within(table).getAllByText(/\(your choice\)/)).toHaveLength(1);
    // Every other row says how its cash compares with the player's own, as a signed amount.
    const others = rows.filter((r) => !/\(your choice\)/.test(r.textContent ?? ""));
    for (const row of others) {
      const cells = within(row).getAllByRole("cell");
      expect(cells[cells.length - 1]?.textContent).toMatch(/^[+−-]\$[\d,]+$|^\$0$/);
    }
    // It never says which option is best.
    expect(screen.queryByText(/best|correct|right choice|should have/i)).toBeNull();
  });

  it("explains how a what-if is made, in plain words", () => {
    openDebrief(finished(initial));
    expect(screen.getByText(/everything else the same, including the luck/)).toBeTruthy();
  });

  it("uses this business's own words and no word from the other", () => {
    openDebrief(finished(initial));
    expect(foreignWord(business, screen.getByRole("main").textContent ?? "")).toBeNull();
  });

  it("has no accessibility violations", async () => {
    const { container } = openDebrief(finished(initial, 1, { predict: true }));
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });

  it("offers to play again and to go back to an earlier week", () => {
    openDebrief(finished(initial));
    const next = screen.getByRole("heading", { name: "What next" }).closest("section")!;
    expect(within(next).getByRole("link", { name: "Play again" })).toBeTruthy();
    expect(within(next).getByRole("link", { name: "Go back to an earlier week" })).toBeTruthy();
  });
});

describe("what the debrief says about the run", () => {
  it("says so when the player made no choices, instead of showing an empty table", () => {
    openDebrief(finished(COFFEE, 0, { answer: false }));
    expect(screen.getByText(/did not make any choices this run/)).toBeTruthy();
    expect(screen.queryAllByRole("table")).toHaveLength(0);
  });

  it("reports a run that ran out of cash, with the week", () => {
    let broke: SavedRun | null = null;
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const candidate = finished({ ...COFFEE, startingCash: 2_500_000 }, 0, { seed });
      if (deriveView(candidate).status === "bankrupt") {
        broke = candidate;
        break;
      }
    }
    if (!broke) throw new Error("expected a run that ran out of cash");
    openDebrief(broke);
    const card = screen.getByRole("heading", { name: "Where you ended" }).closest("section, div")!;
    expect(card.parentElement?.textContent).toMatch(/Ran out of cash in week \d+/);
  });

  it("counts the predictions the player made, and says when there were none", () => {
    openDebrief(finished(COFFEE, 1, { predict: true }));
    expect(screen.getByText(/You said what you expected on \d+ decisions?/)).toBeTruthy();
    expect(
      screen.getByText(/we could check turned out as you expected|played out far enough/),
    ).toBeTruthy();
  });

  it("invites the player to try the Predict step when they never did", () => {
    openDebrief(finished(COFFEE, 1));
    expect(screen.getByText(/You did not use the Predict step/)).toBeTruthy();
  });

  it("sends a business that is still running back home", async () => {
    window.localStorage.setItem(RUN_KEY, JSON.stringify(createRun({ initial: COFFEE, seed: "x" })));
    window.location.hash = "#/debrief";
    render(<App />);
    await waitFor(() => expect(currentHeading()).toBe("Home"));
  });

  it("sends someone with no business to the start", async () => {
    window.location.hash = "#/debrief";
    render(<App />);
    await waitFor(() => expect(window.location.hash).toBe("#/welcome"));
  });
});

describe("a run that was rewound", () => {
  it("shows the attempts side by side, and nothing about attempts for a run played straight", () => {
    const first = finished(COFFEE);
    let second = rewindTo(first, 4);
    for (let i = 0; i < 12; i++) {
      if (deriveView(second).status !== "running") break;
      second = finishWeek(second);
    }
    openDebrief(second);
    expect(screen.getByRole("heading", { name: "Your attempts" })).toBeTruthy();
    const table = screen.getAllByRole("table")[0]!;
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]?.textContent).toMatch(/Attempt 1, then went back to week 4/);
    expect(rows[1]?.textContent).toMatch(/Attempt 2 \(this one\)/);
  });

  it("does not show attempts for a run played straight through", () => {
    openDebrief(finished(COFFEE));
    expect(screen.queryByRole("heading", { name: "Your attempts" })).toBeNull();
  });
});

describe("what the playtest log records about the debrief", () => {
  const opened = () => readLog().filter((e) => e.name === "debrief_viewed");

  it("records that it was opened, with how the run ended and for how many weeks", async () => {
    const run = finished(COFFEE);
    const view = deriveView(run);
    openDebrief(run);
    await waitFor(() => expect(currentHeading()).toBe("Debrief"));
    expect(opened()).toHaveLength(1);
    expect(opened()[0]?.data).toEqual({ status: view.status, weeks: view.results.length });
  });

  it("records it once, also when development mode runs effects twice", async () => {
    window.localStorage.setItem(RUN_KEY, JSON.stringify(finished(COFFEE)));
    window.location.hash = "#/debrief";
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await waitFor(() => expect(currentHeading()).toBe("Debrief"));
    expect(opened()).toHaveLength(1);
  });

  it("records nothing for a run that has not ended, which is sent back to Home", async () => {
    let run = createRun({ initial: COFFEE, seed: "debrief-ui" });
    run = finishWeek(run);
    openDebrief(run);
    await waitFor(() => expect(currentHeading()).toBe("Home"));
    expect(opened()).toHaveLength(0);
  });
});
