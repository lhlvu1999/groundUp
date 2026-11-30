import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { App } from "./App";
import { breakEvenCoverage } from "@groundup/metrics";
import { deriveView } from "./lib/game";
import { GOAL_COST_COVERAGE } from "./lib/goal";
import { seededRun } from "./test/helpers";

/** The goal is a first-quarter progress goal: sales as a share of break-even sales. */

describe("the goal", () => {
  it("is a share of break-even sales, not a profit", () => {
    expect(GOAL_COST_COVERAGE).toBe(0.8);
  });

  it("shows on Home as progress toward break-even, with a plain explanation", async () => {
    window.location.hash = "#/";
    const run = seededRun(3);
    const { container } = render(<App initialSave={run} />);
    const card = (await screen.findByRole("heading", { level: 2, name: "Your goal" })).closest(
      ".gu-card",
    ) as HTMLElement;

    expect(within(card).getByText("Bring sales up to 80% of break-even")).toBeTruthy();
    const coverage = breakEvenCoverage(deriveView(run).snapshots) as number;
    expect(
      within(card).getByText(`Sales are at ${Math.round(coverage * 100)}% of break-even`),
    ).toBeTruthy();
    expect(
      within(card).getByText(/Break-even is when sales cover everything the shop costs/),
    ).toBeTruthy();
    expect(within(card).queryByText(/\$10,000|\$2,000|a month in profit/)).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("waits for the first week before saying anything about progress", async () => {
    window.location.hash = "#/";
    render(<App initialSave={seededRun(0)} />);
    const card = (await screen.findByRole("heading", { level: 2, name: "Your goal" })).closest(
      ".gu-card",
    ) as HTMLElement;
    expect(within(card).getByText("After your first week")).toBeTruthy();
  });

  it("is judged on the end screen against the same measure", async () => {
    window.location.hash = "#/end";
    const run = seededRun(12);
    render(<App initialSave={run} />);
    await screen.findByRole("heading", { level: 1 });
    const coverage = breakEvenCoverage(deriveView(run).snapshots) as number;
    const percent = `${Math.round(coverage * 100)}%`;

    expect(screen.getByText("Sales vs break-even")).toBeTruthy();
    const sentence = screen.getByText(
      /Your goal (for this first quarter )?was 80%|your goal was 80%/i,
    );
    expect(sentence.textContent).toContain("of");
    if (coverage < 1) expect(sentence.textContent).toContain(percent);
    expect(document.body.textContent).not.toMatch(/a month in profit|not yet profitable/);
  });
});
