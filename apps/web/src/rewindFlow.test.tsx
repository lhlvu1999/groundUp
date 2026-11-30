import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import type { InitialConditions } from "@groundup/engine";
import { App } from "./App";
import { clearLog, readLog } from "./lib/analytics";
import { createRun, deriveView, finishWeek, stageDecision } from "./lib/game";
import type { SavedRun } from "./lib/game";
import { shareRun } from "./lib/share";
import { RUN_KEY, loadRun } from "./lib/storage";
import { currentHeading, shownWeek } from "./test/helpers";

/**
 * Going back to an earlier week from the end screen: the same game with the same luck, from the
 * start of a week the player picks. Works for both businesses and for a run that ran out of cash.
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

/** A finished run: every event answered with its option number `pick`. */
function finished(initial: InitialConditions, pick = 1, seed = "rewind-ui"): SavedRun {
  let run = createRun({ initial, seed });
  for (let i = 0; i < 14; i++) {
    const view = deriveView(run);
    if (view.status !== "running") break;
    for (const event of view.undecided) {
      const def = view.model.events.find((e) => e.id === event.definitionId)!;
      const option = def.options[Math.min(pick, def.options.length - 1)]!;
      run = stageDecision(run, { eventInstanceId: event.instanceId, optionId: option.id });
    }
    run = finishWeek(run);
  }
  return run;
}

function openEnd(run: SavedRun) {
  window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
  window.location.hash = "#/end";
  return render(<App />);
}

beforeEach(() => {
  window.localStorage.clear();
  clearLog();
});
afterEach(() => vi.unstubAllEnvs());

describe.each([
  ["the coffee shop", COFFEE],
  ["the online store", STORE],
])("the end screen of %s", (_name, initial) => {
  it("offers to go back, with every week that was played, starting where a choice was first made", () => {
    const run = finished(initial);
    openEnd(run);
    const card = screen
      .getByRole("heading", { name: "Try a different path" })
      .closest("section, article, div")!;
    expect(card).toBeTruthy();
    const select = screen.getByLabelText("Go back to the start of") as HTMLSelectElement;
    const weeks = deriveView(run).results.length;
    expect(select.options).toHaveLength(weeks);
    expect(select.options[0]?.textContent).toBe("Week 1 (the very beginning)");
    const first = deriveView(run).results.findIndex((r) => r.applied.some((a) => !a.automatic)) + 1;
    expect(select.value).toBe(String(first > 0 ? first : 1));
  });

  it("goes back to the week chosen, as a running business, and says so in the log", async () => {
    const user = userEvent.setup();
    const run = finished(initial);
    openEnd(run);
    await user.selectOptions(screen.getByLabelText("Go back to the start of"), "4");
    await user.click(screen.getByRole("button", { name: "Go back and try again" }));

    await waitFor(() => expect(currentHeading()).toBe("Home"));
    expect(shownWeek()).toBe(4);
    const saved = loadRun().run;
    expect(saved?.record.decisions).toHaveLength(3);
    expect(saved?.rewinds).toBe(1);
    expect(saved?.record.seed).toBe(run.record.seed);
    const entry = readLog().find((e) => e.name === "rewound");
    expect(entry?.data).toMatchObject({ to: 4, weeksPlayed: run.record.decisions.length });
  });

  it("lets the player play on from there and reach the end again", async () => {
    const user = userEvent.setup();
    openEnd(finished(initial));
    await user.selectOptions(screen.getByLabelText("Go back to the start of"), "10");
    await user.click(screen.getByRole("button", { name: "Go back and try again" }));
    await waitFor(() => expect(currentHeading()).toBe("Home"));
    for (let i = 0; i < 4; i++) {
      window.location.hash = "#/today";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
      const finish = (
        await screen.findAllByRole("button", { name: /^Finish Week$|finish the week now/ })
      )[0];
      await user.click(finish!);
      await user.click(await screen.findByRole("button", { name: "Skip" }));
      const heading = await screen.findByRole("heading", { level: 1 });
      if (/You made it|ran out of cash/.test(heading.textContent ?? "")) break;
      await user.click(await screen.findByRole("link", { name: /Continue/ }));
    }
    await waitFor(() => expect(currentHeading()).toMatch(/You made it|ran out of cash/));
    // Back at the end screen, and it is still a run that was rewound.
    expect(screen.getByRole("heading", { name: "Try a different path" })).toBeTruthy();
    expect(loadRun().run?.rewinds).toBe(1);
  });

  it("has no accessibility violations", async () => {
    const { container } = openEnd(finished(initial));
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });
});

describe("a run that ran out of cash", () => {
  it("can be taken back to before the money went, and played again", async () => {
    const user = userEvent.setup();
    let broke: SavedRun | null = null;
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const candidate = finished({ ...COFFEE, startingCash: 2_500_000 }, 0, seed);
      if (deriveView(candidate).status === "bankrupt") {
        broke = candidate;
        break;
      }
    }
    if (!broke) throw new Error("expected a run that ran out of cash");
    openEnd(broke);
    expect(currentHeading()).toBe("Your business ran out of cash");
    // The note that said rewinding was "coming in a later version" is gone: it is here.
    expect(screen.queryByText(/coming in a later version/i)).toBeNull();
    const weeks = deriveView(broke).results.length;
    await user.selectOptions(
      screen.getByLabelText("Go back to the start of"),
      String(Math.max(1, weeks - 3)),
    );
    await user.click(screen.getByRole("button", { name: "Go back and try again" }));
    await waitFor(() => expect(currentHeading()).toBe("Home"));
    expect(shownWeek()).toBe(Math.max(1, weeks - 3));
  });
});

describe("sharing a run that was rewound", () => {
  const API = "http://api.test";
  const rewound = (): SavedRun => ({ ...finished(COFFEE), rewinds: 1 });

  it("is not offered on the end screen, and says why", () => {
    vi.stubEnv("VITE_API_URL", API);
    openEnd(rewound());
    expect(screen.queryByRole("button", { name: /Share this run/ })).toBeNull();
    expect(screen.getByText(/we learn most from runs played straight through/)).toBeTruthy();
  });

  it("is still offered for a run played straight through", () => {
    vi.stubEnv("VITE_API_URL", API);
    openEnd(finished(COFFEE));
    expect(screen.getByRole("button", { name: /Share this run/ })).toBeTruthy();
  });

  it("is refused by the sharing code too, so nothing is sent", async () => {
    vi.stubEnv("VITE_API_URL", API);
    const fetchFn = vi.fn();
    const outcome = await shareRun(rewound(), fetchFn as unknown as typeof fetch);
    expect(outcome).toEqual({ ok: false, reason: "rewound" });
    expect(fetchFn).not.toHaveBeenCalled();
  });

  it("keeps the whole end screen's other cards in place", () => {
    openEnd(rewound());
    const main = screen.getByRole("main");
    expect(within(main).getByRole("heading", { name: "What shaped your run" })).toBeTruthy();
    expect(within(main).getByRole("heading", { name: "Try a different path" })).toBeTruthy();
  });
});
