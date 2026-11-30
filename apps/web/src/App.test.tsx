import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { App } from "./App";
import { AppShell, PRIMARY_NAV } from "./components/shell/AppShell";
import { setSystemReducedMotion } from "./test/media";
import { seededRun } from "./test/helpers";

function renderAt(hash: string) {
  window.location.hash = hash;
  return render(<App />);
}

/** Opens a route as a player who already has a business, a week in. */
function renderWithRun(hash: string) {
  window.location.hash = hash;
  return render(<App initialSave={seededRun(1)} />);
}

describe("AppShell", () => {
  it("provides the page landmarks: banner, primary navigation, main", () => {
    render(
      <AppShell businessName="Northstar Coffee" periodLabel="Simulation · Week 4" mode="simulation">
        <h1>Page</h1>
      </AppShell>,
    );
    expect(screen.getByRole("banner")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
    expect(screen.getByRole("main")).toBeTruthy();
    expect(screen.getByText("Northstar Coffee")).toBeTruthy();
    expect(screen.getByText("Simulation · Week 4")).toBeTruthy();
    expect(screen.getByText("Simulation", { selector: ".gu-badge" })).toBeTruthy();
  });

  it("lists the five primary destinations in order, with Home, Decisions and Insights live", () => {
    render(
      <AppShell businessName="x" periodLabel="y" mode="simulation">
        <h1>Page</h1>
      </AppShell>,
    );
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const labels = within(nav)
      .getAllByRole("listitem")
      .map((li) => li.textContent?.replace(" (coming soon)", "").trim());
    expect(labels).toEqual(["Home", "Business", "Decisions", "Insights", "More"]);

    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["Home", "Decisions", "Insights"]);
    expect(PRIMARY_NAV.filter((i) => i.disabled).map((i) => i.id)).toEqual(["business", "more"]);
  });

  it("marks unbuilt destinations as inert and says 'coming soon' to screen readers", () => {
    render(
      <AppShell businessName="x" periodLabel="y" mode="simulation">
        <h1>Page</h1>
      </AppShell>,
    );
    const nav = screen.getByRole("navigation", { name: "Primary" });
    const business = within(nav).getByText("Business").closest("[aria-disabled]");
    expect(business?.getAttribute("aria-disabled")).toBe("true");
    expect(business?.tagName).toBe("SPAN");
    expect(within(nav).getAllByText("(coming soon)", { exact: false })).toHaveLength(2);
  });

  it("marks the current page with aria-current, and only one", () => {
    render(
      <AppShell businessName="x" periodLabel="y" mode="simulation" activeId="decisions">
        <h1>Page</h1>
      </AppShell>,
    );
    const current = document.querySelectorAll('[aria-current="page"]');
    expect(current).toHaveLength(1);
    expect(current[0]?.textContent).toBe("Decisions");
  });

  it("starts with a skip link that moves focus to the main region without changing the route", async () => {
    const user = userEvent.setup();
    render(
      <AppShell businessName="x" periodLabel="y" mode="simulation">
        <h1>Page</h1>
        <button>First thing</button>
      </AppShell>,
    );
    window.location.hash = "#/kit";
    await user.tab();
    const skip = screen.getByRole("link", { name: "Skip to main content" });
    expect(document.activeElement).toBe(skip);

    await user.keyboard("{Enter}");
    expect(document.activeElement).toBe(screen.getByRole("main"));
    expect(window.location.hash).toBe("#/kit");
  });

  it("has exactly one h1 per page", () => {
    renderAt("#/kit");
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });
});

describe("routes", () => {
  it.each([
    ["#/", "Home"],
    ["#/decisions", "Decisions"],
    ["#/kit", "Design kit"],
    ["#/nowhere", "Page not found"],
  ])("%s shows the %s page with one h1", (hash, title) => {
    renderWithRun(hash);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]?.textContent).toBe(title);
  });

  it("highlights the matching navigation item", () => {
    renderWithRun("#/decisions");
    expect(document.querySelector('[aria-current="page"]')?.textContent).toBe("Decisions");
  });

  it("follows hash changes", () => {
    renderWithRun("#/");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Home");
    act(() => {
      window.location.hash = "#/decisions";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Decisions");
  });

  it.each(["#/", "#/decisions", "#/nowhere"])(
    "%s has no accessibility violations",
    async (hash) => {
      const { container } = renderWithRun(hash);
      expect(await axe(container)).toHaveNoViolations();
    },
  );

  it("sends a player with no business to the welcome page", async () => {
    window.location.hash = "#/";
    render(<App initialSave={null} />);
    expect(
      await screen.findByRole("heading", { level: 1, name: "Build it. Run it. Grow it." }),
    ).toBeTruthy();
  });
});

describe("design kit", () => {
  it("shows every component section", () => {
    renderAt("#/kit");
    for (const name of [
      "Foundations",
      "Buttons",
      "Badges",
      "Cards",
      "Decision options",
      "Fields",
      "Sheet and modal",
      "Learning components",
    ]) {
      expect(screen.getByRole("heading", { level: 2, name })).toBeTruthy();
    }
  });

  it("does not skip heading levels (h1, then h2 sections, then h3 and below)", () => {
    renderAt("#/kit");
    const levels = screen.getAllByRole("heading").map((h) => Number(h.tagName.slice(1)));
    expect(levels[0]).toBe(1);
    for (let i = 1; i < levels.length; i++) {
      expect(levels[i] as number).toBeLessThanOrEqual((levels[i - 1] as number) + 1);
    }
  });

  it("explains a real simulated week with real drivers", () => {
    renderAt("#/kit");
    const customers = screen.getByRole("region", { name: "Customers" });
    expect(within(customers).getByText(/^Customers (rose|fell) \d+%\./)).toBeTruthy();
    expect(within(customers).getAllByRole("listitem").length).toBeGreaterThanOrEqual(3);
  });

  it("opens an explanation sheet from a driver and closes it again", async () => {
    const user = userEvent.setup();
    renderAt("#/kit");
    const explain = screen.getAllByRole("button", { name: /^Explain/ })[0] as HTMLElement;
    await user.click(explain);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { level: 2 })).toBeTruthy();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(explain);
  });

  it("plays and skips the narrative transition", async () => {
    const user = userEvent.setup();
    renderAt("#/kit");
    await user.click(screen.getByRole("button", { name: "Play transition" }));
    expect(screen.getByRole("status").textContent).toBe("A week passes...");
    await user.click(screen.getByRole("button", { name: "Skip" }));
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("forces reduced motion on and off", async () => {
    const user = userEvent.setup();
    renderAt("#/kit");
    const toggle = screen.getByRole("checkbox", { name: "Force reduced motion" });
    await user.click(toggle);
    expect(document.documentElement.dataset.motion).toBe("reduce");
    await user.click(toggle);
    expect(document.documentElement.dataset.motion).toBeUndefined();
  });

  it("respects the operating system's reduced-motion setting", async () => {
    const user = userEvent.setup();
    renderAt("#/kit");
    act(() => setSystemReducedMotion(true));
    await user.click(screen.getByRole("button", { name: "Play transition" }));
    // With reduced motion the transition shows only its final line.
    expect(screen.getByRole("status").textContent).toBe("Your team gets to work...");
  });

  it("has no accessibility violations", async () => {
    const { container } = renderAt("#/kit");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("every interactive element has an accessible name", () => {
    renderAt("#/kit");
    const unnamed = [
      ...screen.getAllByRole("button"),
      ...screen.getAllByRole("link"),
      ...screen.getAllByRole("radio"),
      ...screen.getAllByRole("textbox"),
      ...screen.getAllByRole("combobox"),
      ...screen.getAllByRole("checkbox"),
    ].filter(
      (el) =>
        !(
          el.getAttribute("aria-label") ||
          el.textContent?.trim() ||
          el.getAttribute("aria-labelledby")
        ) && !(el as HTMLInputElement).labels?.length,
    );
    expect(unnamed).toEqual([]);
  });
});

describe("page changes are announced", () => {
  it("names the page in the document title, following its heading", async () => {
    renderWithRun("#/decisions");
    await screen.findByRole("heading", { level: 1, name: "Decisions" });
    expect(document.title).toBe("Decisions · groundUp");

    act(() => {
      window.location.hash = "#/";
    });
    await screen.findByRole("heading", { level: 1, name: "Home" });
    expect(document.title).toBe("Home · groundUp");
  });

  it("says which decision it is on the decision screen's title", async () => {
    const run = seededRun(2);
    window.location.hash = "#/today";
    render(<App initialSave={run} />);
    const review = await screen.findAllByRole("button", { name: "Review" });
    await userEvent.click(review[0]!);
    await userEvent.click(await screen.findByRole("link", { name: "Choose a Response" }));
    await screen.findByRole("heading", { level: 1, name: "What do you want to do?" });
    expect(document.title).toMatch(/^Decide: .+ · groundUp$/);
    expect(document.title).not.toContain("What do you want to do");
  });

  it("leaves focus alone on first load, then moves it to the main region on a route change", async () => {
    renderWithRun("#/decisions");
    await screen.findByRole("heading", { level: 1, name: "Decisions" });
    expect(document.activeElement).toBe(document.body);

    act(() => {
      window.location.hash = "#/";
    });
    await screen.findByRole("heading", { level: 1, name: "Home" });
    expect(document.activeElement).toBe(screen.getByRole("main"));
  });
});
