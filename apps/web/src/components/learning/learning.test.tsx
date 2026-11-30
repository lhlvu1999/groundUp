import { useState } from "react";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Prediction } from "@groundup/engine";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { MotionProvider } from "../../lib/motion";
import type { DriverRow } from "../../lib/traceAdapter";
import { setSystemReducedMotion } from "../../test/media";
import { CauseBreakdown, formatDriverValue } from "./CauseBreakdown";
import { NarrativeTransition } from "./NarrativeTransition";
import { PredictionInput } from "./PredictionInput";
import { TradeoffTag, TradeoffTags } from "./TradeoffTag";

describe("TradeoffTags", () => {
  it("is a list of labelled items whose text carries the meaning", () => {
    render(
      <TradeoffTags
        items={[
          { id: "a", label: "Margin improves", direction: "up" },
          { id: "b", label: "Some customers may leave", direction: "risk" },
          { id: "c", label: "Cash right now" },
        ]}
      />,
    );
    const list = screen.getByRole("list", { name: "Trade-offs" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(within(list).getByText("Margin improves")).toBeTruthy();
  });

  it("renders nothing for an empty list", () => {
    const { container } = render(<TradeoffTags items={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("hides its arrow from assistive tech and stays neutral in colour", () => {
    render(
      <span role="list">
        <TradeoffTag label="Profit falls" direction="down" />
      </span>,
    );
    const item = screen.getByRole("listitem");
    expect(item.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
    // No variant that implies good or bad: direction only changes the icon.
    expect(item.className).not.toMatch(/success|danger|good|bad/);
  });
});

describe("PredictionInput", () => {
  function Harness({
    onChange,
    onSkip,
    level = 3,
  }: {
    onChange?: (p: Prediction) => void;
    onSkip?: () => void;
    level?: 2 | 3 | 4;
  }) {
    const [value, setValue] = useState<Prediction>({});
    return (
      <PredictionInput
        headingLevel={level}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
        onSkip={() => {
          setValue({});
          onSkip?.();
        }}
      />
    );
  }

  it("is a labelled group with one radio group per metric", () => {
    render(<Harness />);
    expect(screen.getByRole("group", { name: "What do you expect to happen?" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Profit" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Customers" })).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(6);
  });

  it("says it is optional and does not change the outcome", () => {
    render(<Harness />);
    expect(screen.getByText(/Optional/)).toBeTruthy();
    expect(screen.getByText(/does not change what happens/)).toBeTruthy();
  });

  it("reports each choice and keeps earlier ones", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const profit = screen.getByRole("group", { name: "Profit" });
    const customers = screen.getByRole("group", { name: "Customers" });

    await user.click(within(profit).getByRole("radio", { name: "Higher" }));
    expect(onChange).toHaveBeenLastCalledWith({ profit: "up" });

    await user.click(within(customers).getByRole("radio", { name: "Fewer" }));
    expect(onChange).toHaveBeenLastCalledWith({ profit: "up", customers: "down" });

    await user.click(within(profit).getByRole("radio", { name: "Lower" }));
    expect(onChange).toHaveBeenLastCalledWith({ profit: "down", customers: "down" });
  });

  it("moves between options with the arrow keys inside a group", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const profit = screen.getByRole("group", { name: "Profit" });
    within(profit).getByRole("radio", { name: "Lower" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith({ profit: "flat" });
    await user.keyboard("{ArrowRight}");
    expect(onChange).toHaveBeenLastCalledWith({ profit: "up" });
  });

  it("marks the selected option with a check as well as fill", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const profit = screen.getByRole("group", { name: "Profit" });
    await user.click(within(profit).getByRole("radio", { name: "Higher" }));
    const selected = within(profit).getByRole("radio", { name: "Higher" }).closest("label");
    expect(selected?.className).toContain("is-selected");
    expect(selected?.querySelector("svg")).toBeTruthy();
  });

  it("can be skipped in one action", async () => {
    const user = userEvent.setup();
    const onSkip = vi.fn();
    render(<Harness onSkip={onSkip} />);
    await user.click(screen.getByRole("button", { name: "Skip prediction" }));
    expect(onSkip).toHaveBeenCalledTimes(1);
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <main>
        <h1>Page</h1>
        <Harness level={2} />
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("CauseBreakdown", () => {
  const rows: DriverRow[] = [
    {
      id: "1",
      label: "Your prices",
      value: -9.6,
      unit: "pts",
      source: "decision",
      conceptId: "price_vs_demand",
    },
    { id: "2", label: "More people know about you", value: 4.8, unit: "pts", source: "state" },
    { id: "3", label: "Normal week-to-week variation", value: -2.1, unit: "pts", source: "random" },
    { id: "4", label: "Your reputation", value: 0.9, unit: "pts", source: "state" },
    { id: "5", label: "The time of year", value: -0.4, unit: "pts", source: "model" },
  ];

  it("shows the plain-language summary and the top three drivers first", () => {
    render(
      <CauseBreakdown
        headingLevel={3}
        title="Customers"
        summary="Customers fell 9%."
        rows={rows}
      />,
    );
    expect(screen.getByRole("region", { name: "Customers" })).toBeTruthy();
    expect(screen.getByText("Customers fell 9%.")).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByText("The time of year")).toBeNull();
  });

  it("expands to show every driver and collapses again", async () => {
    const user = userEvent.setup();
    render(<CauseBreakdown headingLevel={3} title="Customers" summary="x" rows={rows} />);
    const toggle = screen.getByRole("button", { name: /Show all \(5\)/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");

    await user.click(toggle);
    expect(screen.getAllByRole("listitem")).toHaveLength(5);
    expect(screen.getByRole("button", { name: /Show fewer/ }).getAttribute("aria-expanded")).toBe(
      "true",
    );

    await user.click(screen.getByRole("button", { name: /Show fewer/ }));
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
  });

  it("has no toggle when everything already fits", () => {
    render(
      <CauseBreakdown headingLevel={3} title="Customers" summary="x" rows={rows.slice(0, 2)} />,
    );
    expect(screen.queryByRole("button", { name: /Show/ })).toBeNull();
  });

  it("shows direction in the sign and an arrow, not by colour alone", () => {
    render(
      <CauseBreakdown headingLevel={3} title="Customers" summary="x" rows={rows.slice(0, 2)} />,
    );
    const [first, second] = screen.getAllByRole("listitem");
    expect(within(first as HTMLElement).getByText("−9.6 pts")).toBeTruthy();
    expect(within(second as HTMLElement).getByText("+4.8 pts")).toBeTruthy();
    for (const item of [first, second]) {
      expect(
        (item as HTMLElement).querySelector(".gu-cause__value svg")?.getAttribute("aria-hidden"),
      ).toBe("true");
    }
  });

  it("draws the largest driver at full width and others in proportion", () => {
    render(
      <CauseBreakdown headingLevel={3} title="Customers" summary="x" rows={rows.slice(0, 2)} />,
    );
    const fills = Array.from(document.querySelectorAll<HTMLElement>(".gu-cause__fill"));
    // The bar is half the track either side of the axis, so full scale is 50%.
    expect(fills[0]?.style.width).toBe("50%");
    expect(Number.parseFloat(fills[1]?.style.width ?? "0")).toBeCloseTo(25, 0);
    expect(fills[0]?.className).toContain("neg");
    expect(fills[1]?.className).toContain("pos");
  });

  it("offers 'Explain' only for drivers that map to a concept, when it can be handled", async () => {
    const user = userEvent.setup();
    const onExplain = vi.fn();
    const { rerender } = render(
      <CauseBreakdown
        headingLevel={3}
        title="Customers"
        summary="x"
        rows={rows}
        onExplain={onExplain}
      />,
    );
    const buttons = screen.getAllByRole("button", { name: /Explain/ });
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.getAttribute("aria-label")).toBe("Explain Your prices");
    await user.click(buttons[0] as HTMLElement);
    expect(onExplain).toHaveBeenCalledWith("price_vs_demand");

    rerender(<CauseBreakdown headingLevel={3} title="Customers" summary="x" rows={rows} />);
    expect(screen.queryByRole("button", { name: /Explain/ })).toBeNull();
  });

  it("says so when nothing specific moved the number", () => {
    render(
      <CauseBreakdown headingLevel={3} title="Cash" summary="Cash was unchanged." rows={[]} />,
    );
    expect(screen.getByText(/Nothing specific moved this number/)).toBeTruthy();
  });

  it("formats values per unit", () => {
    expect(formatDriverValue(-9.64, "pts")).toBe("−9.6 pts");
    expect(formatDriverValue(220, "usd")).toBe("+$220");
    expect(formatDriverValue(-71, "usd")).toBe("−$71");
    expect(formatDriverValue(5, "count")).toBe("+5");
  });

  it("has no accessibility violations", async () => {
    const { container } = render(
      <main>
        <h1>Page</h1>
        <CauseBreakdown
          title="Customers"
          headingLevel={2}
          summary="Customers fell 9%."
          rows={rows}
          onExplain={() => {}}
        />
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("NarrativeTransition", () => {
  const lines = ["A week passes...", "Your team gets to work..."];

  it("shows one line at a time, then finishes exactly once", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<NarrativeTransition lines={lines} onDone={onDone} durationMs={1000} />);

    const status = screen.getByRole("status");
    expect(status.textContent).toBe("A week passes...");

    act(() => void vi.advanceTimersByTime(500));
    expect(screen.getByRole("status").textContent).toBe("Your team gets to work...");
    expect(onDone).not.toHaveBeenCalled();

    act(() => void vi.advanceTimersByTime(500));
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(5000));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("can be skipped with the button, and moves focus to it first", async () => {
    const onDone = vi.fn();
    render(<NarrativeTransition lines={lines} onDone={onDone} />);
    const skip = screen.getByRole("button", { name: "Skip" });
    expect(document.activeElement).toBe(skip);
    await userEvent.setup().click(skip);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("can be skipped with Escape, and never finishes twice", async () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(<NarrativeTransition lines={lines} onDone={onDone} durationMs={1000} />);
    act(() => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    act(() => void vi.advanceTimersByTime(5000));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("returns focus to where it was when it ends", async () => {
    function Host() {
      const [playing, setPlaying] = useState(false);
      return (
        <>
          <button onClick={() => setPlaying(true)}>Play</button>
          {playing ? <NarrativeTransition lines={lines} onDone={() => setPlaying(false)} /> : null}
        </>
      );
    }
    const user = userEvent.setup();
    render(<Host />);
    const play = screen.getByRole("button", { name: "Play" });
    await user.click(play);
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(document.activeElement).toBe(play);
  });

  it("with reduced motion shows only the final line and finishes sooner", () => {
    vi.useFakeTimers();
    setSystemReducedMotion(true);
    const onDone = vi.fn();
    render(<NarrativeTransition lines={lines} onDone={onDone} durationMs={3000} />);
    expect(screen.getByRole("status").textContent).toBe("Your team gets to work...");
    act(() => void vi.advanceTimersByTime(799));
    expect(onDone).not.toHaveBeenCalled();
    act(() => void vi.advanceTimersByTime(1));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it("follows the forced reduced-motion override from the provider", () => {
    vi.useFakeTimers();
    const onDone = vi.fn();
    render(
      <MotionProvider override="reduce">
        <NarrativeTransition lines={lines} onDone={onDone} durationMs={3000} />
      </MotionProvider>,
    );
    expect(screen.getByRole("status").textContent).toBe("Your team gets to work...");
    expect(document.documentElement.dataset.motion).toBe("reduce");
  });

  it("announces its text politely to screen readers", () => {
    render(<NarrativeTransition lines={lines} onDone={() => {}} />);
    expect(screen.getByRole("status").getAttribute("aria-live")).toBe("polite");
  });
});
