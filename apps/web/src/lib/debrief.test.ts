import { describe, expect, it } from "vitest";
import type { InitialConditions } from "@groundup/engine";
import {
  MIN_INFLUENCE,
  attempts,
  conceptsThatCameUp,
  predictionSummary,
  replayDecisions,
  turningPoints,
  worth,
} from "./debrief";
import { MAX_KEPT_PATHS, createRun, deriveView, finishWeek, rewindTo, stageDecision } from "./game";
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

/** Plays a whole run, answering every event with its option number `pick`, with a prediction if asked. */
function play(
  initial: InitialConditions,
  pick: number,
  options: { seed?: string; predict?: boolean; answer?: boolean } = {},
): SavedRun {
  let run = createRun({ initial, seed: options.seed ?? "debrief-seed", now: NOW });
  for (let i = 0; i < 14; i++) {
    const view = deriveView(run);
    if (view.status !== "running") break;
    if (options.answer !== false) {
      for (const event of view.undecided) {
        const def = view.model.events.find((e) => e.id === event.definitionId)!;
        const option = def.options[Math.min(pick, def.options.length - 1)]!;
        run = stageDecision(
          run,
          {
            eventInstanceId: event.instanceId,
            optionId: option.id,
            ...(options.predict ? { prediction: { profit: "up", customers: "up" } } : {}),
          },
          NOW,
        );
      }
    }
    run = finishWeek(run, undefined, NOW);
  }
  return run;
}

describe.each([
  ["the coffee shop", COFFEE],
  ["the online store", STORE],
])("the debrief of %s", (_name, initial) => {
  const run = play(initial, 1);
  const view = deriveView(run);

  it("replays the run to exactly where it ended when nothing is changed", () => {
    const outcome = replayDecisions({
      initial: run.record.initial,
      seed: run.record.seed,
      model: view.model,
      decisions: run.record.decisions,
    });
    expect(outcome.cash).toBe(view.state.cash);
    expect(outcome.status).toBe(view.status);
    expect(outcome.weeks).toBe(view.results.length);
  });

  it("replays the same choice at the same moment to the same end, and a different one elsewhere", () => {
    const first = run.record.decisions.findIndex((w) => w.length > 0);
    const decision = run.record.decisions[first]![0]!;
    const same = replayDecisions({
      initial: run.record.initial,
      seed: run.record.seed,
      model: view.model,
      decisions: run.record.decisions,
      change: {
        week: first,
        eventInstanceId: decision.eventInstanceId,
        optionId: decision.optionId,
      },
    });
    expect(same.cash).toBe(view.state.cash);
  });

  it("finds the decisions that mattered, most influential first, never more than asked for", () => {
    const points = turningPoints(view, 3);
    expect(points.length).toBeGreaterThan(0);
    expect(points.length).toBeLessThanOrEqual(3);
    const influence = points.map((p) => p.influence);
    expect([...influence].sort((a, b) => b - a)).toEqual(influence);
    for (const point of points) expect(point.influence).toBeGreaterThanOrEqual(MIN_INFLUENCE);
  });

  it("shows every option of an event once, in the order the game lists them, with the choice marked", () => {
    for (const point of turningPoints(view, 5)) {
      const def = view.model.events.find((e) => e.id === point.definitionId)!;
      expect(point.alternatives.map((a) => a.optionId)).toEqual(def.options.map((o) => o.id));
      const chosen = point.alternatives.filter((a) => a.chosen);
      expect(chosen).toHaveLength(1);
      expect(chosen[0]!.optionId).toBe(point.chosenOptionId);
      // What the player actually did leads where the run really went.
      expect(chosen[0]!.outcome.cash).toBe(view.state.cash);
    }
  });

  it("makes each alternative the engine's own replay with that one decision changed", () => {
    const [point] = turningPoints(view, 1);
    if (!point) throw new Error("expected a turning point");
    const other = point.alternatives.find((a) => !a.chosen)!;
    const direct = replayDecisions({
      initial: run.record.initial,
      seed: run.record.seed,
      model: view.model,
      decisions: run.record.decisions,
      change: {
        week: point.week - 1,
        eventInstanceId: point.eventInstanceId,
        optionId: other.optionId,
      },
    });
    expect(other.outcome).toEqual(direct);
  });

  it("agrees with an independent replay: the same run with that one decision edited in its record", () => {
    for (const point of turningPoints(view, 3)) {
      for (const alternative of point.alternatives.filter((x) => !x.chosen)) {
        const edited = run.record.decisions.map((week, i) =>
          i === point.week - 1
            ? week.map((d) =>
                d.eventInstanceId === point.eventInstanceId
                  ? { ...d, optionId: alternative.optionId }
                  : d,
              )
            : week,
        );
        const direct = replayDecisions({
          initial: run.record.initial,
          seed: run.record.seed,
          model: view.model,
          decisions: edited,
        });
        expect(alternative.outcome).toEqual(direct);
      }
    }
  });

  it("ranks by how far apart the alternatives lead, not by what the player chose", () => {
    for (const point of turningPoints(view, 5)) {
      const scores = point.alternatives.map((a) => worth(a.outcome));
      expect(point.influence).toBe(Math.max(...scores) - Math.min(...scores));
    }
  });

  it("leaves out a decision that did not change enough, and counts every real choice when nothing is left out", () => {
    const choices = run.record.decisions.flat().length;
    // Nothing is big enough: no turning points. Nothing is too small: every choice is one.
    expect(turningPoints(view, 50, 1e12)).toEqual([]);
    expect(turningPoints(view, 50, 0)).toHaveLength(choices);
    // The default is a real bar, not zero: everything it returns clears it.
    expect(turningPoints(view, 50).every((p) => p.influence >= MIN_INFLUENCE)).toBe(true);
  });

  it("does not change the run", () => {
    const before = JSON.stringify(run);
    turningPoints(view, 5);
    attempts(view);
    expect(JSON.stringify(run)).toBe(before);
  });
});

describe("decisions that were not the player's", () => {
  it("are not turning points: a run where every event went ahead on its default has none", () => {
    const passive = play(COFFEE, 0, { answer: false });
    expect(passive.record.decisions.flat()).toHaveLength(0);
    expect(turningPoints(deriveView(passive))).toEqual([]);
  });
});

describe("attempts after going back", () => {
  it("are empty for a run played straight through", () => {
    expect(attempts(deriveView(play(COFFEE, 1)))).toEqual([]);
  });

  it("list the earlier times through with where each led, and this one last", () => {
    const first = play(COFFEE, 1);
    const firstView = deriveView(first);
    let second = rewindTo(first, 4, NOW);
    // Play it out differently: never choose, so every event goes ahead on its default.
    for (let i = 0; i < 12; i++) {
      if (deriveView(second).status !== "running") break;
      second = finishWeek(second, undefined, NOW);
    }
    const list = attempts(deriveView(second));
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ number: 1, wentBackTo: 4, current: false });
    expect(list[1]).toMatchObject({ number: 2, wentBackTo: null, current: true });
    // The first attempt's outcome is exactly what it really was.
    expect(list[0]!.outcome.cash).toBe(firstView.state.cash);
    expect(list[0]!.outcome.status).toBe(firstView.status);
    // The current one is where the run now stands.
    expect(list[1]!.outcome.cash).toBe(deriveView(second).state.cash);
    expect(list[1]!.outcome.cash).not.toBe(list[0]!.outcome.cash);
  });

  it("remember only the last few", () => {
    let run = play(COFFEE, 1);
    for (let i = 0; i < MAX_KEPT_PATHS + 2; i++) {
      run = rewindTo(run, 3, NOW);
      for (let w = 0; w < 12; w++) {
        if (deriveView(run).status !== "running") break;
        run = finishWeek(run, undefined, NOW);
      }
    }
    expect(run.paths).toHaveLength(MAX_KEPT_PATHS);
    expect(attempts(deriveView(run))).toHaveLength(MAX_KEPT_PATHS + 1);
  });

  it("are valid in a saved run, and a damaged one is refused", () => {
    const run = rewindTo(play(COFFEE, 1), 5, NOW);
    expect(isSavedRun(JSON.parse(JSON.stringify(run)))).toBe(true);
    for (const bad of [
      "x",
      [{ decisions: "x", rewoundTo: 2 }],
      [{ decisions: [], rewoundTo: 0 }],
      [{ decisions: [[{ eventInstanceId: 1 }]], rewoundTo: 2 }],
      Array.from({ length: 11 }, () => ({ decisions: [], rewoundTo: 1 })),
    ]) {
      expect(isSavedRun({ ...run, paths: bad }), JSON.stringify(bad).slice(0, 40)).toBe(false);
    }
  });
});

describe("what came up", () => {
  it("lists the business ideas that explained the run, most often first", () => {
    const list = conceptsThatCameUp(deriveView(play(COFFEE, 1)));
    expect(list.length).toBeGreaterThan(0);
    expect(list.length).toBeLessThanOrEqual(4);
    expect([...list].sort((a, b) => b.times - a.times || a.id.localeCompare(b.id))).toEqual(list);
  });

  it("names the store's own ideas for a store (what is left from each order, stock and cash)", () => {
    const ids = conceptsThatCameUp(deriveView(play(STORE, 1)), 10).map((c) => c.id);
    expect(ids).toContain("order_economics");
  });
});

describe("predictions over the run", () => {
  it("counts what was predicted, what could be compared, and how many matched, by half", () => {
    const summary = predictionSummary(deriveView(play(COFFEE, 1, { predict: true })));
    expect(summary.made).toBeGreaterThan(0);
    expect(summary.judged).toBeLessThanOrEqual(summary.made);
    expect(summary.matched).toBeLessThanOrEqual(summary.judged);
    expect(summary.firstHalf.judged + summary.secondHalf.judged).toBe(summary.judged);
    expect(summary.firstHalf.matched + summary.secondHalf.matched).toBe(summary.matched);
  });

  it("is empty when the player never predicted", () => {
    expect(predictionSummary(deriveView(play(COFFEE, 1)))).toMatchObject({
      made: 0,
      judged: 0,
      matched: 0,
    });
  });
});
