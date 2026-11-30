import { act, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { coffeeShopModel } from "@groundup/content";
import type { InitialConditions } from "@groundup/engine";
import { createRun, deriveView, finishWeek } from "../lib/game";
import type { SavedRun } from "../lib/game";

export const NOW = "2026-01-01T00:00:00.000Z";

export const initial: InitialConditions = {
  businessName: "Test Cafe",
  businessType: "coffee_shop",
  locationId: "downtown",
  startingCash: 5_000_000,
  startDate: "2026-01-05",
};

/** A run with `weeks` weeks already played and nothing decided. */
export function seededRun(weeks: number, seed = "ui-seed"): SavedRun {
  let run = createRun({ initial, seed, now: NOW });
  for (let i = 0; i < weeks; i++) run = finishWeek(run, coffeeShopModel, NOW);
  return run;
}

/** Changes the route the way a click on a link would. */
export function go(hash: string): void {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

export const currentHeading = (): string =>
  screen.getByRole("heading", { level: 1 }).textContent ?? "";

/** Finishes the current week through the real screens: Today, Finish Week, skip the transition. */
export async function finishWeekThroughUi(user: UserEvent): Promise<void> {
  go("#/today");
  await user.click(await screen.findByRole("button", { name: "Finish Week" }));
  await user.click(await screen.findByRole("button", { name: "Skip" }));
  await screen.findByRole("heading", {
    level: 1,
    name: /Here's what happened|You made it|ran out of cash/,
  });
}

/** Plays weeks (deciding nothing) until the run ends or `max` weeks have passed. */
export async function playToEnd(user: UserEvent, max = 14): Promise<void> {
  for (let i = 0; i < max; i++) {
    const heading = screen.queryByRole("heading", { level: 1 })?.textContent ?? "";
    if (/You made it|ran out of cash/.test(heading)) return;
    go("#/today");
    const finish =
      screen.queryByRole("button", { name: "Finish Week" }) ??
      screen.queryByRole("button", { name: /finish the week now/ });
    if (!finish) return;
    await user.click(finish);
    await user.click(await screen.findByRole("button", { name: "Skip" }));
  }
}

/** The week the app is showing, from the top bar. */
export const shownWeek = (): number => {
  const text = document.querySelector(".gu-topbar__period")?.textContent ?? "";
  return Number(/Week (\d+)/.exec(text)?.[1] ?? "0");
};

export const viewOf = (run: SavedRun) => deriveView(run);
