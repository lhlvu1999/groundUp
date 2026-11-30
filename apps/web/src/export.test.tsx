import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { App } from "./App";
import { clearLog, readLog } from "./lib/analytics";
import { parseRoute } from "./lib/routes";
import { seededRun } from "./test/helpers";

function renderExport(weeks: number | null) {
  window.location.hash = "#/export";
  return render(<App initialSave={weeks === null ? null : seededRun(weeks)} />);
}

describe("export route", () => {
  it("is a known route that needs no business", () => {
    expect(parseRoute("/export")).toEqual({ name: "export" });
    expect(parseRoute("/export/x")).toEqual({ name: "notfound" });
  });
});

describe("Export this run", () => {
  let created: Blob[] = [];
  beforeEach(() => {
    clearLog();
    created = [];
    URL.createObjectURL = vi.fn((blob: Blob) => {
      created.push(blob);
      return "blob:test";
    });
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());

  it("says what is in the file, with the run's real numbers", () => {
    renderExport(2);
    expect(screen.getByRole("heading", { level: 1, name: "Export this run" })).toBeTruthy();
    expect(screen.getByText(/2 weeks played, every decision/)).toBeTruthy();
  });

  it("works with no business, and says so", () => {
    renderExport(null);
    expect(screen.getByText(/No business is open on this device/)).toBeTruthy();
  });

  it("will not save until the facilitator gives a label", async () => {
    const user = userEvent.setup();
    renderExport(1);
    const save = screen.getByRole("button", { name: "Save file" });
    expect((save as HTMLButtonElement).disabled).toBe(true);
    await user.type(screen.getByLabelText("Participant label"), "P03");
    expect((save as HTMLButtonElement).disabled).toBe(false);
  });

  it("saves a JSON file named for the participant, and logs that it did", async () => {
    const user = userEvent.setup();
    renderExport(2);
    await user.type(screen.getByLabelText("Participant label"), "P03");
    await user.click(screen.getByRole("button", { name: "Save file" }));

    expect(created).toHaveLength(1);
    const data = JSON.parse(await created[0]!.text());
    expect(data.format).toBe("groundup-run-export");
    expect(data.participant).toBe("P03");
    expect(data.run.weeksPlayed).toBe(2);
    expect(await screen.findByText(/Saved\. Check your downloads/)).toBeTruthy();
    expect(readLog().some((e) => e.name === "run_exported")).toBe(true);
  });

  it("copies the same JSON to the clipboard", async () => {
    const user = userEvent.setup();
    renderExport(1);
    await user.type(screen.getByLabelText("Participant label"), "P09");
    await user.click(screen.getByRole("button", { name: "Copy to clipboard" }));
    const copied = JSON.parse(await navigator.clipboard.readText());
    expect(copied.participant).toBe("P09");
    expect(await screen.findByText(/Copied\./)).toBeTruthy();
  });

  it("tells the facilitator when saving fails, instead of failing silently", async () => {
    const user = userEvent.setup();
    URL.createObjectURL = vi.fn(() => {
      throw new Error("blocked");
    });
    renderExport(1);
    await user.type(screen.getByLabelText("Participant label"), "P01");
    await user.click(screen.getByRole("button", { name: "Save file" }));
    expect(await screen.findByText(/did not work in this browser/)).toBeTruthy();
  });

  it("has no accessibility violations", async () => {
    const { container } = renderExport(1);
    await act(async () => {});
    await waitFor(async () => expect(await axe(container)).toHaveNoViolations());
  });
});

describe("links to export", () => {
  it("is offered on the landing page, for the facilitator", () => {
    window.location.hash = "#/welcome";
    render(<App initialSave={null} />);
    expect(screen.getByRole("link", { name: "Export this session" }).getAttribute("href")).toBe(
      "#/export",
    );
  });
});
