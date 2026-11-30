import { describe, expect, it } from "vitest";
import type { InitialConditions } from "@groundup/engine";
import { createRun, deriveView, finishWeek, rewindTo, setReflection, stageDecision } from "./game";
import type { SavedRun } from "./game";
import { isSavedRun } from "./storage";

const NOW = "2026-01-01T00:00:00.000Z";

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

/** Plays `weeks` weeks, answering every event with its option number `pick` (or its last one). */
function play(
  initial: InitialConditions,
  pick: number,
  weeks = 12,
  seed = "rewind-seed",
): SavedRun {
  let run = createRun({ initial, seed, now: NOW });
  for (let i = 0; i < weeks; i++) {
    const view = deriveView(run);
    if (view.status !== "running") break;
    for (const event of view.undecided) {
      const def = view.model.events.find((e) => e.id === event.definitionId)!;
      const option = def.options[Math.min(pick, def.options.length - 1)]!;
      run = stageDecision(run, { eventInstanceId: event.instanceId, optionId: option.id }, NOW);
    }
    run = finishWeek(run, undefined, NOW);
  }
  return run;
}

const cashByWeek = (run: SavedRun): number[] =>
  deriveView(run).snapshots.map((s) => s.metrics.cash ?? 0);

describe.each([
  ["the coffee shop", COFFEE],
  ["the online store", STORE],
])("going back to an earlier week in %s", (_name, initial) => {
  const run = play(initial, 1);
  const original = deriveView(run);

  it("starts again from the start of that week, running, with nothing staged", () => {
    const back = rewindTo(run, 5, NOW);
    const view = deriveView(back);
    expect(view.week).toBe(5);
    expect(view.status).toBe("running");
    expect(view.results).toHaveLength(4);
    expect(back.record.decisions).toHaveLength(4);
    expect(back.staged).toEqual([]);
    expect(back.deferred).toEqual([]);
  });

  it("leaves the weeks before it exactly as they were", () => {
    const back = rewindTo(run, 5, NOW);
    expect(cashByWeek(back)).toEqual(cashByWeek(run).slice(0, 4));
    expect(deriveView(back).results.map((r) => r.trace)).toEqual(
      original.results.slice(0, 4).map((r) => r.trace),
    );
  });

  it("keeps the same luck: choosing the same again ends exactly where the first run did", () => {
    const back = rewindTo(run, 5, NOW);
    let again = back;
    for (let i = 4; i < run.record.decisions.length; i++) {
      for (const d of run.record.decisions[i] ?? []) again = stageDecision(again, d, NOW);
      again = finishWeek(again, undefined, NOW);
    }
    expect(cashByWeek(again)).toEqual(cashByWeek(run));
    expect(deriveView(again).status).toBe(original.status);
  });

  it("lets a different choice change what happens afterwards", () => {
    const back = rewindTo(run, 3, NOW);
    let other = back;
    for (let i = 0; i < 10; i++) {
      const view = deriveView(other);
      if (view.status !== "running") break;
      for (const event of view.undecided) {
        const def = view.model.events.find((e) => e.id === event.definitionId)!;
        other = stageDecision(
          other,
          { eventInstanceId: event.instanceId, optionId: def.defaultOptionId },
          NOW,
        );
      }
      other = finishWeek(other, undefined, NOW);
    }
    expect(cashByWeek(other)).not.toEqual(cashByWeek(run));
  });

  it("drops decisions made but not yet applied this week, and anything put off", () => {
    let midweek = play(initial, 1, 5);
    const view = deriveView(midweek);
    const event = view.undecided[0];
    if (event) {
      const def = view.model.events.find((e) => e.id === event.definitionId)!;
      midweek = stageDecision(
        midweek,
        { eventInstanceId: event.instanceId, optionId: def.options[0]!.id },
        NOW,
      );
      expect(midweek.staged.length).toBeGreaterThan(0);
    }
    midweek = { ...midweek, deferred: ["something"] };
    const back = rewindTo(midweek, 2, NOW);
    expect(back.staged).toEqual([]);
    expect(back.deferred).toEqual([]);
  });

  it("does not change the run it came from", () => {
    const before = JSON.stringify(run);
    rewindTo(run, 4, NOW);
    expect(JSON.stringify(run)).toBe(before);
  });

  it("counts how many times a run was rewound, and does not count a run played straight", () => {
    expect(run.rewinds).toBeUndefined();
    const once = rewindTo(run, 6, NOW);
    expect(once.rewinds).toBe(1);
    expect(rewindTo(once, 2, NOW).rewinds).toBe(2);
  });

  it("can go back to the very beginning", () => {
    const start = rewindTo(run, 1, NOW);
    expect(deriveView(start).week).toBe(1);
    expect(start.record.decisions).toEqual([]);
  });

  it("refuses a week that was never played", () => {
    for (const week of [0, -1, 1.5, Number.NaN, run.record.decisions.length + 1, 99]) {
      expect(() => rewindTo(run, week, NOW), String(week)).toThrow(/Cannot go back/);
    }
  });

  it("produces a run that is still a valid saved run", () => {
    expect(isSavedRun(JSON.parse(JSON.stringify(rewindTo(run, 5, NOW))))).toBe(true);
  });
});

describe("going back from a run that ran out of cash", () => {
  it("makes it a running business again, at the week chosen", () => {
    // The first option every time, on the hardest start, ends in failure for most seeds.
    let broke: SavedRun | null = null;
    for (const seed of ["a", "b", "c", "d", "e", "f", "g", "h"]) {
      const candidate = play({ ...COFFEE, startingCash: 2_500_000 }, 0, 12, seed);
      if (deriveView(candidate).status === "bankrupt") {
        broke = candidate;
        break;
      }
    }
    if (!broke) throw new Error("expected at least one run that ran out of cash");
    const weeks = deriveView(broke).results.length;
    expect(weeks).toBeLessThan(12);
    const back = rewindTo(broke, Math.max(1, weeks - 3), NOW);
    expect(deriveView(back).status).toBe("running");
    expect(deriveView(back).week).toBe(Math.max(1, weeks - 3));
  });
});

describe("reflections on weeks that are undone", () => {
  it("are dropped, and those on weeks that stay are kept", () => {
    const run = play(COFFEE, 1);
    const view = deriveView(run);
    const decided = run.record.decisions.flat();
    const early = decided[0]!;
    const late = decided[decided.length - 1]!;
    // The week each was decided in, so the week to go back to sits between them.
    const weekOf = (id: string) =>
      run.record.decisions.findIndex((w) => w.some((d) => d.eventInstanceId === id)) + 1;
    expect(weekOf(early.eventInstanceId)).toBeLessThan(weekOf(late.eventInstanceId));
    let marked = setReflection(run, early.eventInstanceId, "smaller", NOW);
    marked = setReflection(marked, late.eventInstanceId, "different", NOW);
    const back = rewindTo(marked, weekOf(late.eventInstanceId), NOW);
    expect(back.reflections[early.eventInstanceId]).toBe("smaller");
    expect(back.reflections[late.eventInstanceId]).toBeUndefined();
    expect(view.results.length).toBeGreaterThan(0);
  });
});

describe("saved runs with rewinds", () => {
  it("accept a count, and refuse a damaged one", () => {
    const run = play(COFFEE, 1, 3);
    expect(isSavedRun({ ...run, rewinds: 2 })).toBe(true);
    for (const bad of [-1, 1.5, "2", null, Number.NaN]) {
      expect(isSavedRun({ ...run, rewinds: bad }), String(bad)).toBe(false);
    }
  });
});
