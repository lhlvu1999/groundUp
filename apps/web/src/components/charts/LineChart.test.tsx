import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { Trend } from "../../lib/insights";
import { LineChart, niceTicks } from "./LineChart";

/** The figure shown above the plot: the latest week, or the one being read. */
const latest = (container: HTMLElement) => container.querySelector(".gu-chart__value")?.textContent;

const trend = (values: number[], over: Partial<Trend> = {}): Trend => ({
  id: "revenue",
  title: "Revenue",
  unit: "money",
  per: "per week",
  points: values.map((value, i) => ({ week: i + 1, value })),
  ...over,
});

describe("niceTicks", () => {
  it("always includes zero and spans the data with clean steps", () => {
    expect(niceTicks(415, 8_279)).toEqual([0, 5_000, 10_000]);
    expect(niceTicks(0, 1_295)).toEqual([0, 500, 1_000, 1_500]);
    expect(niceTicks(-384_900, 1_500)).toEqual([
      -400_000, -300_000, -200_000, -100_000, 0, 100_000,
    ]);
    expect(niceTicks(-300, 500)).toContain(0);
  });

  it("covers every value and is in order, whatever the scale", () => {
    for (const [lo, hi] of [
      [0, 1],
      [0.01, 0.4],
      [-3.6, -0.1],
      [83, 1_295],
      [2_000_000, 21_151_000],
    ] as const) {
      const ticks = niceTicks(lo, hi);
      expect(Math.min(...ticks), `${lo}..${hi}`).toBeLessThanOrEqual(Math.min(0, lo));
      expect(Math.max(...ticks), `${lo}..${hi}`).toBeGreaterThanOrEqual(Math.max(0, hi));
      expect([...ticks].sort((a, b) => a - b)).toEqual(ticks);
      expect(ticks.length).toBeLessThanOrEqual(9);
    }
  });

  it("copes with a figure that never moves", () => {
    expect(niceTicks(0, 0)).toEqual([0, 1]);
    expect(niceTicks(5_000, 5_000).length).toBeGreaterThan(1);
  });
});

describe("a line chart", () => {
  it("has a title, the weeks it covers, its unit, the latest value and a sentence saying what it shows", () => {
    const { container } = render(<LineChart trend={trend([100_000, 300_000, 250_000])} />);
    expect(container.querySelector("figcaption .type-title")?.textContent).toBe("Revenue");
    expect(screen.getByText("Weeks 1 to 3, per week")).toBeTruthy();
    expect(latest(container)).toBe("$2,500");
    expect(screen.getByText(/\(latest\)/)).toBeTruthy();
    expect(
      screen.getByText(/Revenue rose from \$1,000 to \$2,500 between week 1 and week 3/),
    ).toBeTruthy();
  });

  it("is drawn for the eye only: the figures reach everyone else as text and as a table", () => {
    const { container } = render(<LineChart trend={trend([100_000, 300_000, 250_000])} />);
    expect(container.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    const table = screen.getByRole("table", { hidden: true });
    const rows = within(table).getAllByRole("row", { hidden: true }).slice(1);
    expect(rows.map((r) => r.textContent)).toEqual(["1$1,000", "2$3,000", "3$2,500"]);
  });

  it("draws one line for many weeks, and only a dot for one", () => {
    const many = render(<LineChart trend={trend([1, 2, 3].map((n) => n * 100_000))} />);
    expect(many.container.querySelector(".gu-chart__line")).toBeTruthy();
    many.unmount();
    const one = render(<LineChart trend={trend([100_000])} />);
    expect(one.container.querySelector(".gu-chart__line")).toBeNull();
    expect(one.container.querySelector(".gu-chart__dot")).toBeTruthy();
    expect(screen.getByText("Week 1, per week")).toBeTruthy();
  });

  it("marks zero when the figure goes below it, and not otherwise", () => {
    const below = render(<LineChart trend={trend([-300_000, -100_000, 50_000])} />);
    expect(below.container.querySelector(".gu-chart__zero")).toBeTruthy();
    below.unmount();
    const above = render(<LineChart trend={trend([100_000, 200_000])} />);
    expect(above.container.querySelector(".gu-chart__zero")).toBeNull();
  });

  it("says what it is waiting for when it has no figures", () => {
    render(<LineChart trend={trend([], { waiting: "Needs four weeks of figures." })} />);
    expect(screen.getByText("Needs four weeks of figures.")).toBeTruthy();
    expect(screen.queryByRole("table", { hidden: true })).toBeNull();
  });

  it("shows any week by arrow keys, returns to the latest on leaving, and stays inside the weeks", async () => {
    const user = userEvent.setup();
    const { container } = render(<LineChart trend={trend([100_000, 300_000, 250_000, 400_000])} />);
    const plot = screen.getByRole("group", { name: /Revenue by week/ });
    expect(plot.getAttribute("tabindex")).toBe("0");
    expect(latest(container)).toBe("$4,000");

    plot.focus();
    await user.keyboard("{ArrowLeft}");
    expect(latest(container)).toBe("$2,500");
    // The figure above the chart (the status region holds the same words, for a screen reader).
    expect(screen.getByText(/^in week 3$/)).toBeTruthy();
    await user.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}{ArrowLeft}");
    expect(latest(container)).toBe("$1,000"); // stops at week 1
    await user.keyboard("{ArrowRight}");
    expect(latest(container)).toBe("$3,000");
    await user.keyboard("{End}");
    expect(latest(container)).toBe("$4,000");
    await user.keyboard("{Home}");
    expect(latest(container)).toBe("$1,000");
    await user.tab();
    expect(latest(container)).toBe("$4,000"); // back to the latest week
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<LineChart trend={trend([100_000, -300_000, 250_000])} />);
    expect((await axe(container)).violations.map((v) => v.id)).toEqual([]);
  });
});
