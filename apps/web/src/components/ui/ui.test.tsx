import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { ButtonLink } from "./ButtonLink";
import {
  Card,
  DecisionOptionCard,
  DecisionOptionGroup,
  EventCard,
  HealthCard,
  MetricCard,
} from "./Card";
import { SelectField, TextField } from "./Field";
import { Progress } from "./Progress";
import { Sheet } from "./Sheet";

describe("Button", () => {
  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole("button", { name: "Go" })).toHaveProperty("type", "button");
  });

  it("applies the variant and size classes", () => {
    render(
      <Button variant="danger" size="lg" fullWidth>
        Delete
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Delete" });
    expect(button.className).toContain("gu-button--danger");
    expect(button.className).toContain("gu-button--lg");
    expect(button.className).toContain("gu-button--full");
  });

  it("calls onClick, but not when disabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Go</Button>);
    await user.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <Button onClick={onClick} disabled>
        Go
      </Button>,
    );
    await user.click(screen.getByRole("button", { name: "Go" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("is busy and inert while loading, and says so to screen readers", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole("button", { name: /Save/ });
    expect(button).toHaveProperty("disabled", true);
    expect(button.getAttribute("aria-busy")).toBe("true");
    expect(within(button).getByText("Loading")).toBeTruthy();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("is reachable and operable by keyboard", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Go" }));
    await user.keyboard("{Enter}");
    await user.keyboard(" ");
    expect(onClick).toHaveBeenCalledTimes(2);
  });
});

describe("ButtonLink", () => {
  it("is a real link that looks like a button", () => {
    render(<ButtonLink href="#/kit">Open kit</ButtonLink>);
    const link = screen.getByRole("link", { name: "Open kit" });
    expect(link.getAttribute("href")).toBe("#/kit");
    expect(link.className).toContain("gu-button");
  });
});

describe("Badge", () => {
  it("shows its meaning in words by default", () => {
    render(
      <>
        <Badge variant="simulation" />
        <Badge variant="high-impact" />
        <Badge variant="live">Live now</Badge>
      </>,
    );
    expect(screen.getByText("Simulation")).toBeTruthy();
    expect(screen.getByText("High impact")).toBeTruthy();
    expect(screen.getByText("Live now")).toBeTruthy();
  });
});

describe("Progress", () => {
  it("exposes a labelled progressbar with value and text", () => {
    render(<Progress label="Goal" value={64} valueText="$3,200 of $5,000" />);
    const bar = screen.getByRole("progressbar", { name: "Goal" });
    expect(bar.getAttribute("aria-valuenow")).toBe("64");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("100");
    expect(bar.getAttribute("aria-valuetext")).toBe("$3,200 of $5,000");
    expect(screen.getByText("$3,200 of $5,000")).toBeTruthy();
  });

  it("clamps out-of-range values", () => {
    render(<Progress label="Over" value={250} />);
    const bar = screen.getByRole("progressbar", { name: "Over" });
    expect(bar.getAttribute("aria-valuenow")).toBe("100");
    expect(screen.getByText("100%")).toBeTruthy();
  });
});

describe("Fields", () => {
  it("connects label, helper and error to the input", () => {
    render(<TextField label="Starting cash" helper="In US dollars." error="Enter a number." />);
    const input = screen.getByLabelText("Starting cash");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    const describedBy = (input.getAttribute("aria-describedby") ?? "").split(" ");
    const text = describedBy.map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
    expect(text).toContain("In US dollars.");
    expect(text).toContain("Enter a number.");
  });

  it("does not claim an error when there is none", () => {
    render(<TextField label="Name" />);
    const input = screen.getByLabelText("Name");
    expect(input.getAttribute("aria-invalid")).toBeNull();
    expect(input.getAttribute("aria-describedby")).toBeNull();
  });

  it("announces a required field", () => {
    render(<TextField label="Business name" required />);
    expect(screen.getByLabelText(/Business name/)).toHaveProperty("required", true);
    expect(screen.getByText("*").getAttribute("aria-hidden")).toBe("true");
  });

  it("never uses a placeholder as the label", () => {
    render(<TextField label="Email" placeholder="you@example.com" />);
    expect(screen.getByLabelText("Email")).toBeTruthy();
  });

  it("renders a labelled select with its options", async () => {
    const user = userEvent.setup();
    render(
      <SelectField
        label="Location"
        options={[
          { value: "a", label: "Downtown" },
          { value: "b", label: "University" },
        ]}
      />,
    );
    const select = screen.getByLabelText("Location") as HTMLSelectElement;
    await user.selectOptions(select, "b");
    expect(select.value).toBe("b");
  });
});

describe("Cards", () => {
  it("Card is a labelled region with a real heading", () => {
    render(
      <Card title="Monthly goal" headingLevel={2}>
        Body
      </Card>,
    );
    expect(screen.getByRole("heading", { level: 2, name: "Monthly goal" })).toBeTruthy();
    expect(screen.getByRole("region", { name: "Monthly goal" })).toBeTruthy();
  });

  it("MetricCard sizes its figure to its own length, so a long number shrinks instead of spilling out", () => {
    const { container, rerender } = render(<MetricCard label="Cash" value="$89,281" />);
    const figure = () => container.querySelector(".gu-metric__value") as HTMLElement;
    expect(figure().style.getPropertyValue("--chars")).toBe("7");
    rerender(<MetricCard label="Cash" value="248" />);
    expect(figure().style.getPropertyValue("--chars")).toBe("3");
    rerender(<MetricCard label="Cash" value={"\u2212$1,240,000"} />);
    expect(figure().style.getPropertyValue("--chars")).toBe("11");
  });

  it("the stylesheet sizes that figure from its card, with no fixed size per window width", () => {
    const css = readFileSync(resolve(__dirname, "../../styles/ui.css"), "utf8");
    // The card is a size container and the figure is sized from the container and from --chars.
    expect(css).toMatch(/\.gu-metric__list\s*\{[^}]*container-type:\s*inline-size/);
    expect(css).toMatch(
      /\.gu-metric__value\s*\{[^}]*font-size:\s*clamp\([^}]*100cqw[^}]*var\(--chars/,
    );
    // The old rule, a fixed 28px below one window width, is gone: it could not know the sidebar.
    expect(css).not.toMatch(/max-width:\s*767px\)\s*\{\s*\.gu-metric__value/);
  });

  it("MetricCard reads label then value, and gives the change a full spoken phrase", () => {
    render(
      <MetricCard
        label="Revenue"
        value="$22.8k"
        change={{ direction: "up", text: "12%", srText: "up 12% on last week" }}
      />,
    );
    expect(screen.getByText("Revenue").tagName).toBe("DT");
    expect(screen.getByText("$22.8k").tagName).toBe("DD");
    expect(screen.getByText("up 12% on last week")).toBeTruthy();
  });

  it("EventCard shows severity in words and calls its action", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <EventCard
        headingLevel={3}
        category="supplier"
        severity="important"
        title="Coffee costs are increasing"
        summary="Your supplier raised prices."
        impactLabel="Impact if you do nothing"
        impactValue="−$780 a month"
        onAction={onAction}
      />,
    );
    expect(screen.getByRole("article", { name: "Coffee costs are increasing" })).toBeTruthy();
    expect(screen.getByText("High impact")).toBeTruthy();
    expect(screen.getByText("−$780 a month")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Review" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("HealthCard states status and trend in words", () => {
    render(<HealthCard dimension="Operations" status="attention" trend="worsening" score={47} />);
    expect(screen.getByText("Needs attention")).toBeTruthy();
    expect(screen.getByText("Worsening")).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "Operations score" })).toBeTruthy();
  });

  it("HealthCard omits the bar when there is no score", () => {
    render(<HealthCard dimension="Cash" status="risk" reason="Not enough data yet." />);
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByText("Not enough data yet.")).toBeTruthy();
  });
});

describe("DecisionOptionCard", () => {
  function Options({ onPick }: { onPick?: (v: string) => void }) {
    const [value, setValue] = useState("keep");
    return (
      <DecisionOptionGroup legend="What do you want to do?">
        {[
          { id: "keep", title: "Keep your current price" },
          { id: "raise", title: "Raise your price by 6%" },
          { id: "switch", title: "Find another supplier" },
        ].map((o) => (
          <DecisionOptionCard
            key={o.id}
            name="opt"
            value={o.id}
            title={o.title}
            description={o.id === "raise" ? "Earn more on every cup." : undefined}
            tradeoffs={
              o.id === "raise"
                ? [
                    { id: "m", label: "Margin improves", direction: "up" },
                    { id: "d", label: "Some customers may leave", direction: "risk" },
                  ]
                : []
            }
            checked={value === o.id}
            onSelect={(v) => {
              setValue(v);
              onPick?.(v);
            }}
          />
        ))}
      </DecisionOptionGroup>
    );
  }

  it("is a labelled radio group whose options are named by their titles", () => {
    render(<Options />);
    const group = screen.getByRole("group", { name: "What do you want to do?" });
    expect(within(group).getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByRole("radio", { name: "Raise your price by 6%" })).toBeTruthy();
  });

  it("describes an option with its text and trade-offs, not by stuffing them into the name", () => {
    render(<Options />);
    const radio = screen.getByRole("radio", { name: "Raise your price by 6%" });
    const description = (radio.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ");
    expect(description).toContain("Earn more on every cup.");
    expect(description).toContain("Margin improves");
    expect(description).toContain("Some customers may leave");
  });

  it("selects by click and by keyboard arrows, calling onSelect", async () => {
    const user = userEvent.setup();
    const onPick = vi.fn();
    render(<Options onPick={onPick} />);

    await user.click(screen.getByText("Raise your price by 6%"));
    expect(
      (screen.getByRole("radio", { name: "Raise your price by 6%" }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(onPick).toHaveBeenLastCalledWith("raise");

    screen.getByRole("radio", { name: "Raise your price by 6%" }).focus();
    await user.keyboard("{ArrowDown}");
    expect(
      (screen.getByRole("radio", { name: "Find another supplier" }) as HTMLInputElement).checked,
    ).toBe(true);
    expect(onPick).toHaveBeenLastCalledWith("switch");
  });

  it("marks the selected option with a check as well as colour", () => {
    render(<Options />);
    const selected = screen
      .getByRole("radio", { name: "Keep your current price" })
      .closest("label");
    expect(selected?.className).toContain("is-selected");
    expect(selected?.querySelector("svg")).toBeTruthy();
    const other = screen.getByRole("radio", { name: "Raise your price by 6%" }).closest("label");
    expect(other?.querySelector(".gu-option__mark svg")).toBeNull();
  });

  it("never labels an option best, correct or recommended", () => {
    const { container } = render(<Options />);
    expect(container.textContent).not.toMatch(/best|correct|recommended|wrong/i);
  });
});

describe("Sheet", () => {
  function Harness({ onClose }: { onClose?: () => void }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <main>
          <button onClick={() => setOpen(true)}>Open it</button>
        </main>
        <Sheet
          open={open}
          onClose={() => {
            setOpen(false);
            onClose?.();
          }}
          title="Explain this"
          footer={<button>Got it</button>}
        >
          <a href="#x">A link</a>
          <input aria-label="A field" />
        </Sheet>
      </>
    );
  }

  it("renders nothing while closed", () => {
    render(<Harness />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens as a labelled modal dialog and moves focus into it", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Open it" }));
    const dialog = screen.getByRole("dialog", { name: "Explain this" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it("makes the page behind it inert and locks scrolling, then restores both", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const container = document.body.firstElementChild as HTMLElement;
    await user.click(screen.getByRole("button", { name: "Open it" }));
    expect(container.hasAttribute("inert")).toBe(true);
    expect(document.body.classList.contains("has-open-sheet")).toBe(true);

    await user.keyboard("{Escape}");
    expect(container.hasAttribute("inert")).toBe(false);
    expect(document.body.classList.contains("has-open-sheet")).toBe(false);
  });

  it("closes on Escape, the close button, and the backdrop, and returns focus to the opener", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const opener = screen.getByRole("button", { name: "Open it" });

    await user.click(opener);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);

    await user.click(opener);
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(opener);

    await user.click(opener);
    await user.click(document.querySelector(".gu-sheet-backdrop") as HTMLElement);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it("keeps Tab and Shift+Tab inside the dialog", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Open it" }));
    const dialog = screen.getByRole("dialog");
    const inside = () => dialog.contains(document.activeElement);

    // Close, link, field, "Got it": five tabs go all the way round.
    for (let i = 0; i < 6; i++) {
      await user.tab();
      expect(inside()).toBe(true);
    }
    for (let i = 0; i < 6; i++) {
      await user.tab({ shift: true });
      expect(inside()).toBe(true);
    }
  });

  it("cleans up if it is removed while open", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Open it" }));
    unmount();
    expect(document.body.classList.contains("has-open-sheet")).toBe(false);
    expect(document.querySelector("[inert]")).toBeNull();
  });
});

describe("accessibility (axe)", () => {
  it("has no violations across the primitives", async () => {
    const { container } = render(
      <main>
        <h1>Kit</h1>
        <Button>Primary</Button>
        <Button variant="secondary">Secondary</Button>
        <Button loading>Saving</Button>
        <Badge variant="simulation" />
        <Progress label="Goal" value={50} />
        <TextField label="Name" helper="Shown on your dashboard." />
        <TextField label="Cash" required error="Enter a number." />
        <SelectField label="Location" options={[{ value: "a", label: "Downtown" }]} />
        <MetricCard
          label="Cash"
          value="$38,420"
          change={{ direction: "down", text: "3%", srText: "down 3%" }}
        />
        <EventCard
          category="supplier"
          severity="watch"
          title="Rush"
          summary="Lines are forming."
          impactValue="−$780"
          headingLevel={2}
        />
        <HealthCard dimension="Sales" status="strong" trend="improving" score={80} />
        <DecisionOptionGroup legend="Choose">
          <DecisionOptionCard name="a" value="1" title="One" checked onSelect={() => {}} />
          <DecisionOptionCard name="a" value="2" title="Two" checked={false} onSelect={() => {}} />
        </DecisionOptionGroup>
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });

  it("has no violations while a sheet is open", async () => {
    const user = userEvent.setup();
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <main>
            <h1>Page</h1>
            <button onClick={() => setOpen(true)}>Open</button>
          </main>
          <Sheet open={open} onClose={() => setOpen(false)} title="Title">
            <p>Body</p>
          </Sheet>
        </>
      );
    }
    render(<Harness />);
    await user.click(screen.getByRole("button", { name: "Open" }));
    expect(await axe(document.body)).toHaveNoViolations();
  });
});
