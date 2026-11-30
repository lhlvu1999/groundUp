import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { App } from "./App";
import { createRun } from "./lib/game";
import { RUN_KEY } from "./lib/storage";

/** What the player sees when a saved business was played on rules that are no longer kept. */

beforeEach(() => window.localStorage.clear());

describe("opening the app with a saved business whose rules are gone", () => {
  it("says why it cannot be opened, in its own words, and offers a new start", async () => {
    const run = createRun({
      initial: {
        businessName: "Old Cafe",
        businessType: "coffee_shop",
        locationId: "downtown",
        startingCash: 5_000_000,
        startDate: "2026-01-05",
      },
      seed: "gone",
    });
    window.localStorage.setItem(
      RUN_KEY,
      JSON.stringify({ ...run, record: { ...run.record, modelHash: "m-00000000000000" } }),
    );
    window.location.hash = "#/welcome";
    render(<App />);
    await waitFor(() =>
      expect(screen.getByText(/played under rules that have since changed/)).toBeTruthy(),
    );
    // Not the engine-version message: this is a different reason.
    expect(screen.queryByText(/older version of the game/)).toBeNull();
    expect(screen.getByRole("link", { name: /Start (a new )?[Ss]imulation/ })).toBeTruthy();
  });
});
