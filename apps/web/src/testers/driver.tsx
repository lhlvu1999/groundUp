import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { axe } from "vitest-axe";
import type { RunExport } from "@groundup/metrics";
import { App } from "../App";
import { clearLog, readLog } from "../lib/analytics";
import { buildRunExport } from "../lib/exportRun";
import { parseRoute } from "../lib/routes";
import { RUN_KEY, isSavedRun } from "../lib/storage";
import type { Persona } from "./personas";
import { testerRng } from "./rng";
import { foreignWord } from "./words";

export type TesterBusiness = "coffee_shop" | "online_store";

/**
 * Plays the real app, screen by screen, as a person who does not know what is going on.
 * It uses the same screens, buttons and storage as a human would, so what it finds is what a
 * human could hit. It never reads the game's internals to decide: only what is on the screen.
 */

export interface TesterResult {
  business: TesterBusiness;
  persona: string;
  seed: string;
  location: string | null;
  budget: string | null;
  outcome: "complete" | "bankrupt" | "running" | "none";
  weeks: number;
  decisions: number;
  /** Decisions that went ahead on their default because time ran out. */
  automatic: number;
  steps: number;
  problems: string[];
  /** How many times a "How is this calculated?" sheet was opened and read. */
  healthSheetsRead: number;
  /** How many times the Insights screen was opened and read. */
  insightsRead: number;
  export: RunExport | null;
}

const BAD_TEXT: [RegExp, string][] = [
  [/\bNaN\b/, "shows NaN"],
  [/\bundefined\b/, "shows 'undefined'"],
  [/\bnull\b/, "shows 'null'"],
  [/Infinity/, "shows Infinity"],
  [/\[object /, "shows [object ...]"],
  [/\{\{|\}\}/, "shows an unfilled template"],
  [/\$-\d/, "shows a money amount with the sign in the wrong place"],
];

/** The words on screen, with a space between elements (textContent glues them together). */
function screenText(): string {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const parts: string[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const tag = node.parentElement?.tagName;
    if (tag === "SCRIPT" || tag === "STYLE") continue;
    const text = node.nodeValue?.trim();
    if (text) parts.push(text);
  }
  return parts.join(" ");
}

const path = () => window.location.hash.replace(/^#/, "") || "/";

function go(hash: string): void {
  act(() => {
    window.location.hash = hash;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
}

export async function runTester(
  persona: Persona,
  seed: string,
  options: { axe?: boolean; maxSteps?: number; business?: TesterBusiness } = {},
): Promise<TesterResult> {
  const business = options.business ?? "coffee_shop";
  // The business is part of the seed, so a store tester and a coffee tester never share luck.
  const rng = testerRng(`${business}:${persona.id}:${seed}`);
  const problems: string[] = [];
  const result: TesterResult = {
    business,
    persona: persona.id,
    seed,
    location: null,
    budget: null,
    outcome: "none",
    weeks: 0,
    decisions: 0,
    automatic: 0,
    steps: 0,
    problems,
    healthSheetsRead: 0,
    insightsRead: 0,
    export: null,
  };

  // A fixed seed for the game itself, so a tester's whole run can be replayed.
  const gameRng = testerRng(`game:${business}:${persona.id}:${seed}`);
  const randomValues = vi.spyOn(globalThis.crypto, "getRandomValues").mockImplementation(((
    array: Uint32Array,
  ) => {
    for (let i = 0; i < array.length; i++) array[i] = Math.floor(gameRng.next() * 2 ** 32);
    return array;
  }) as never);

  const here = () =>
    `${path()} (${screen.queryByRole("heading", { level: 1 })?.textContent ?? "no heading"})`;
  const note = (message: string) => {
    const line = `${here()}: ${message}`;
    if (!problems.includes(line)) problems.push(line);
  };
  const logged = vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => {
    note(`console.error: ${String(args[0]).slice(0, 140)}`);
  });
  const warned = vi.spyOn(console, "warn").mockImplementation((...args: unknown[]) => {
    note(`console.warn: ${String(args[0]).slice(0, 140)}`);
  });

  window.localStorage.clear();
  clearLog();
  window.location.hash = "#/welcome";
  const user = userEvent.setup({ delay: null });
  render(<App />);

  const button = (name: string | RegExp) => screen.queryByRole("button", { name });
  const link = (name: string | RegExp) => screen.queryByRole("link", { name });
  const press = async (el: HTMLElement | null): Promise<boolean> => {
    if (!el) return false;
    await user.click(el);
    return true;
  };

  let rewindsDone = 0;
  let readDebrief = false;
  let homeVisits = 0;
  const seenScreens = new Set<string>();
  const checkScreen = async () => {
    const text = screenText();
    for (const [pattern, what] of BAD_TEXT) if (pattern.test(text)) note(what);
    // The first setup step shows both businesses side by side; everywhere else only one is on screen.
    const onPicker = /kind of business/.test(
      screen.queryByRole("heading", { level: 1 })?.textContent ?? "",
    );
    const foreign = onPicker ? null : foreignWord(business, text);
    if (foreign) note(`shows "${foreign}", a word from the other business`);
    if (document.querySelector('img[src="x"]')) note("typed markup was turned into a real element");
    const h1s = screen.queryAllByRole("heading", { level: 1 });
    if (h1s.length !== 1) note(`has ${h1s.length} main headings`);
    if (options.axe && persona.curious) {
      const key = h1s[0]?.textContent ?? path();
      if (!seenScreens.has(key) && seenScreens.size < 14) {
        seenScreens.add(key);
        const found = await axe(document.body);
        for (const v of found.violations) note(`accessibility: ${v.id}`);
      }
    }
  };

  const reopen = () => {
    cleanup();
    render(<App />);
  };

  const finishWeek = async (): Promise<boolean> => {
    const finish = button(/^Finish Week$/) ?? button(/finish the week now/i);
    if (!finish) return false;
    await user.click(finish);
    const skip = await screen.findByRole("button", { name: "Skip" }).catch(() => null);
    if (skip) await user.click(skip);
    return true;
  };

  const openExplainers = async () => {
    // "Explain", "Show all", and the "How is this calculated?" on Home, each opened once.
    const openers = screen
      .queryAllByRole("button", { name: /^(Explain|Show all|How is this calculated)/ })
      .slice(0, 8);
    for (const more of openers) {
      await user.click(more);
      if (/^How is this calculated/.test(more.textContent ?? "")) result.healthSheetsRead++;
      // A sheet that opened is read like a page: no raw keys, and no word from the other business.
      const sheet = screen.queryByRole("dialog")?.textContent ?? "";
      for (const [pattern, what] of BAD_TEXT) if (pattern.test(sheet)) note(`${what} (in a sheet)`);
      const foreign = foreignWord(business, sheet);
      if (foreign) note(`a sheet shows "${foreign}", a word from the other business`);
      // Explain opens a sheet: close it like a person would.
      await user.keyboard("{Escape}");
      if (/^Show all/.test(more.textContent ?? "")) break;
    }
  };

  const setUp = async () => {
    for (let i = 0; i < 14 && parseRoute(path()).name === "new"; i++) {
      const heading = screen.queryByRole("heading", { level: 1 })?.textContent ?? "";
      if (/kind of business/.test(heading)) {
        await user.click(
          screen.getByRole("radio", {
            name: business === "online_store" ? /^Online Store/ : "Coffee Shop",
          }),
        );
        await user.click(screen.getByRole("button", { name: "Next" }));
      } else if (
        /Where do you want|Where will you sell/.test(heading) ||
        /How much money/.test(heading)
      ) {
        const radios = screen
          .getAllByRole("radio")
          .filter((r) => !(r as HTMLInputElement).disabled);
        const pickIndex = persona.setup === "first" ? 0 : rng.int(radios.length);
        const choice = radios[pickIndex] as HTMLInputElement;
        const label = choice.closest("label")?.textContent ?? "";
        if (/Where/.test(heading)) {
          result.location = label.split(/Traffic|Shoppers/)[0]?.trim() ?? label;
        } else result.budget = label.split(":")[0]?.trim() ?? label;
        await user.click(choice);
        await user.click(screen.getByRole("button", { name: "Next" }));
      } else if (/call it/.test(heading)) {
        const box = screen.getByRole("textbox");
        const continueButton = () => screen.getByRole("button", { name: "See your business" });
        const takeSuggestion = async () => {
          const suggestions = screen
            .getAllByRole("button")
            .filter((b) => !/^(Back|See your business)$/.test(b.textContent?.trim() ?? ""));
          await user.click(persona.setup === "first" ? suggestions[0]! : rng.pick(suggestions));
        };
        switch (persona.name) {
          case "suggestion":
            await takeSuggestion();
            break;
          case "empty_first":
            await user.click(continueButton());
            if (!screen.queryByText(/Give your business a name/))
              note("empty name was not explained");
            await takeSuggestion();
            break;
          case "blank_spaces":
            await user.click(continueButton());
            await user.type(box, "   ");
            await user.click(continueButton());
            if (parseRoute(path()).name !== "new") note("a name of only spaces was accepted");
            await takeSuggestion();
            break;
          case "odd":
            // Markup in a name must show as plain text, never as an element.
            await user.type(box, `<img src=x onerror=alert(1)>`);
            break;
          case "long":
            await user.type(box, "x".repeat(200));
            await user.click(continueButton());
            if (!screen.queryByText(/Keep it to 40 characters or fewer/)) {
              note("a name over 40 characters was not explained");
            }
            await user.clear(box);
            await takeSuggestion();
            break;
        }
        await user.click(continueButton());
      } else {
        note("setup screen not recognised");
        return;
      }
    }
  };

  let changesThisWeek = 0;
  let lastSignature = "";
  let repeats = 0;

  try {
    const maxSteps = options.maxSteps ?? 500;
    for (; result.steps < maxSteps; result.steps++) {
      await waitFor(() => screen.getByRole("heading", { level: 1 }), { timeout: 2000 }).catch(
        () => {
          note("no heading appeared");
        },
      );
      await checkScreen();

      const route = parseRoute(path());

      // Habits that apply on any screen.
      if (route.name !== "new" && route.name !== "welcome" && rng.chance(persona.reload)) reopen();
      if (route.name !== "end" && route.name !== "new" && rng.chance(persona.wander)) {
        const before = window.location.hash;
        go(rng.pick(["#/decisions", "#/", "#/export", "#/welcome"]));
        await waitFor(() => screen.getByRole("heading", { level: 1 })).catch(() => {});
        await checkScreen();
        go(before || "#/");
        await waitFor(() => screen.getByRole("heading", { level: 1 })).catch(() => {});
      }

      const now = parseRoute(path());
      const signature = `${window.location.hash}|${document.title}|${screenText().length}`;
      repeats = signature === lastSignature ? repeats + 1 : 0;
      lastSignature = signature;
      if (repeats >= 6) {
        note("stuck: nothing changed after six tries");
        break;
      }

      if (now.name === "welcome") {
        const cont = link(/^Continue/);
        if (cont) await user.click(cont);
        else if (!(await press(link(/^Start (a new )?[Ss]imulation/))))
          note("no way to start a simulation");
      } else if (now.name === "new") {
        await setUp();
      } else if (now.name === "meet") {
        // After a reload the choices are gone: the screen offers a way back into setup.
        if (button("Open the Doors")) await user.click(button("Open the Doors")!);
        else if (!(await press(button("Continue setup"))))
          note("no way forward on the setup summary");
      } else if (now.name === "home") {
        if (persona.curious) await openExplainers();
        homeVisits++;
        // The curious look at Insights every few weeks, once there is something to see.
        if (persona.curious && homeVisits >= 2 && homeVisits % 3 === 2) {
          go("#/insights");
          await waitFor(() => screen.getByRole("heading", { level: 1, name: "Insights" })).catch(
            () => note("Insights did not open"),
          );
          await checkScreen();
          // Read a chart the way a keyboard user would: onto the plot, back a week.
          const plot = screen
            .queryAllByRole("group")
            .find((g) => /by week/.test(g.getAttribute("aria-label") ?? ""));
          if (plot) {
            plot.focus();
            await user.keyboard("{ArrowLeft}");
          }
          result.insightsRead++;
          go("#/");
          await waitFor(() => screen.getByRole("heading", { level: 1, name: "Home" })).catch(
            () => {},
          );
        }
        if (!(await press(link(/Finish Your Week|Today/)))) go("#/today");
      } else if (now.name === "today") {
        if (persona.curious) await openExplainers();
        // A person who has second thoughts about what they decided earlier this week.
        const takeBack = screen.queryAllByRole("button", { name: /^Take back/ })[0] ?? null;
        const change = screen.queryAllByRole("link", { name: /^Change/ })[0] ?? null;
        if (changesThisWeek < 2 && (takeBack || change) && rng.chance(persona.changeMind)) {
          changesThisWeek++;
          await press(rng.chance(0.5) && takeBack ? takeBack : (change ?? takeBack));
          continue;
        }
        const review = persona.ignoreEvents
          ? null
          : screen.queryAllByRole("button", { name: /^Review/ })[0];
        if (review) {
          await user.click(review);
        } else if (await finishWeek()) {
          changesThisWeek = 0;
        } else {
          note("nothing to press on Today");
        }
      } else if (now.name === "event") {
        const wants = persona.choose(rng, 3);
        if (wants === "later" && button(/Decide later/)) await user.click(button(/Decide later/)!);
        else if (!(await press(link(/Choose a Response|Change my response/))))
          note("no way to choose a response");
      } else if (now.name === "decide") {
        const radios = screen
          .queryAllByRole("radio")
          .filter((r) => (r as HTMLInputElement).name === "decision") as HTMLInputElement[];
        if (radios.length === 0) {
          // "No longer open": go back, as a person would.
          go("#/today");
          continue;
        }
        const wants = persona.choose(rng, radios.length);
        await user.click(radios[wants === "later" ? 0 : wants]!);
        if (rng.chance(persona.predict)) {
          for (const group of ["Profit", business === "online_store" ? "Orders" : "Customers"]) {
            const box = screen.queryByRole("group", { name: group });
            if (box) await user.click(rng.pick(within(box).getAllByRole("radio")));
            else note(`the Predict step has no "${group}" question`);
          }
        } else {
          await press(button("Skip"));
        }
        if (!(await press(button("Confirm decision")))) note("no Confirm button");
      } else if (now.name === "result") {
        if (persona.curious) await openExplainers();
        if (!(await press(link(/^Continue/)))) note("no Continue on the result screen");
      } else if (now.name === "end") {
        if (persona.curious) await openExplainers();
        // The curious read the debrief, and so does anyone who went back (it compares the attempts).
        if (
          (persona.curious || persona.rewinds > 0) &&
          !readDebrief &&
          rewindsDone >= persona.rewinds
        ) {
          readDebrief = true;
          go("#/debrief");
          await waitFor(() => screen.getByRole("heading", { level: 1, name: "Debrief" })).catch(
            () => note("the debrief did not open from the end screen"),
          );
          await checkScreen();
          go("#/end");
          await waitFor(() => screen.getByRole("heading", { level: 1 })).catch(() => {});
        }
        if (rewindsDone < persona.rewinds) {
          // Go back to a random week, as a person who wants another go would.
          const select = screen.queryByLabelText(
            "Go back to the start of",
          ) as HTMLSelectElement | null;
          const goBack = button("Go back and try again");
          if (!select || !goBack) {
            note("the end screen has no way to go back");
            break;
          }
          await user.selectOptions(select, String(1 + rng.int(select.options.length)));
          await user.click(goBack);
          rewindsDone++;
          continue;
        }
        break;
      } else if (now.name === "decisions" || now.name === "notfound" || now.name === "export") {
        go("#/");
      } else {
        go("#/");
      }
    }
    if (parseRoute(path()).name !== "end") note("did not reach the end screen");
  } catch (error) {
    note(`crashed: ${error instanceof Error ? error.message.split("\n")[0] : "error"}`);
  } finally {
    // What the run looks like afterwards, from storage like any export.
    try {
      const raw = window.localStorage.getItem(RUN_KEY);
      const save: unknown = raw ? JSON.parse(raw) : null;
      if (isSavedRun(save)) {
        const data = buildRunExport({
          save,
          log: readLog(),
          participant: `T-${business === "online_store" ? "store-" : ""}${persona.id}-${seed}`,
          now: new Date().toISOString(),
        });
        result.export = data;
        const saved = (save as { record: { initial: { businessType?: string } } }).record.initial;
        if (saved.businessType !== business) {
          note(`played a ${saved.businessType ?? "run with no type"}, not a ${business}`);
        }
        result.outcome = data.run?.status ?? "none";
        result.weeks = data.run?.weeksPlayed ?? 0;
        result.decisions = data.decisions.filter((d) => !d.automatic).length;
        result.automatic = data.decisions.filter((d) => d.automatic).length;
        if (data.run && data.weeks.length !== data.run.weeksPlayed)
          note("export weeks do not match weeks played");
      }
    } catch {
      note("could not read the finished run back");
    }
    cleanup();
    logged.mockRestore();
    warned.mockRestore();
    randomValues.mockRestore();
  }
  return result;
}
