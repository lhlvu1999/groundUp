import { coffeeShopModel } from "@groundup/content";
import { ENGINE_VERSION, createInitialState, replayRun, step } from "@groundup/engine";
import type { InitialConditions } from "@groundup/engine";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canDefer,
  createRun,
  deferEvent,
  deriveView,
  finishWeek,
  setReflection,
  stageDecision,
  undeferEvent,
  unstageDecision,
} from "./game";
import type { SavedRun } from "./game";
import { RUN_KEY, clearRun, isSavedRun, loadRun, saveRun } from "./storage";

const NOW = "2026-01-01T00:00:00.000Z";

const initial: InitialConditions = {
  businessName: "Test Cafe",
  businessType: "coffee_shop",
  locationId: "downtown",
  startingCash: 5_000_000,
  startDate: "2026-01-05",
};

const newRun = (seed = "game-seed"): SavedRun => createRun({ initial, seed, now: NOW });

/** Plays n weeks without deciding anything. */
function advance(save: SavedRun, n: number): SavedRun {
  let current = save;
  for (let i = 0; i < n; i++) current = finishWeek(current, coffeeShopModel, NOW);
  return current;
}

/** A run at week 3, where the supplier price event is waiting. */
const atSupplierEvent = (seed?: string): SavedRun => advance(newRun(seed), 2);

describe("createRun and deriveView", () => {
  it("pins the run to the current engine version and starts empty", () => {
    const run = newRun();
    expect(run.record.engineVersion).toBe(ENGINE_VERSION);
    expect(run.record.decisions).toEqual([]);
    expect(run.staged).toEqual([]);
    expect(run.deferred).toEqual([]);
  });

  it("starts at week 1, running, with nothing to decide and no data to score", () => {
    const view = deriveView(newRun());
    expect(view.week).toBe(1);
    expect(view.status).toBe("running");
    expect(view.lastResult).toBeNull();
    expect(view.undecided).toEqual([]);
    expect(view.health.overall.score).toBeNull();
    expect(view.state.cash).toBe(5_000_000);
  });

  it("raises the guaranteed supplier event at week 3", () => {
    const view = deriveView(atSupplierEvent());
    expect(view.week).toBe(3);
    expect(view.undecided.map((e) => e.definitionId)).toContain("supplier_price_increase");
    expect(view.results).toHaveLength(2);
    expect(view.health.overall.score).not.toBeNull();
  });
});

describe("staging, deferring and reflecting", () => {
  const eventId = (save: SavedRun) =>
    deriveView(save).undecided.find((e) => e.definitionId === "supplier_price_increase")
      ?.instanceId as string;

  it("moves an event from undecided to staged when a decision is made", () => {
    const run = atSupplierEvent();
    const id = eventId(run);
    const staged = stageDecision(run, { eventInstanceId: id, optionId: "raise_price" }, NOW);
    const view = deriveView(staged);
    expect(view.undecided.map((e) => e.instanceId)).not.toContain(id);
    expect(view.stagedEntries).toHaveLength(1);
    expect(view.stagedEntries[0]?.decision.optionId).toBe("raise_price");
  });

  it("replaces an earlier decision for the same event, and keeps the prediction", () => {
    const run = atSupplierEvent();
    const id = eventId(run);
    let save = stageDecision(run, { eventInstanceId: id, optionId: "raise_price" }, NOW);
    save = stageDecision(
      save,
      { eventInstanceId: id, optionId: "keep_price", prediction: { profit: "down" } },
      NOW,
    );
    const entries = deriveView(save).stagedEntries;
    expect(entries).toHaveLength(1);
    expect(entries[0]?.decision).toEqual({
      eventInstanceId: id,
      optionId: "keep_price",
      prediction: { profit: "down" },
    });
  });

  it("returns an event to undecided when its decision is taken back", () => {
    const run = atSupplierEvent();
    const id = eventId(run);
    const staged = stageDecision(run, { eventInstanceId: id, optionId: "raise_price" }, NOW);
    const back = deriveView(unstageDecision(staged, id, NOW));
    expect(back.stagedEntries).toHaveLength(0);
    expect(back.undecided.map((e) => e.instanceId)).toContain(id);
  });

  it("defers and un-defers, and a decision and a deferral never coexist", () => {
    const run = atSupplierEvent();
    const id = eventId(run);
    const deferred = deriveView(deferEvent(run, id, NOW));
    expect(deferred.deferred.map((e) => e.instanceId)).toContain(id);
    expect(deferred.undecided.map((e) => e.instanceId)).not.toContain(id);

    const undone = deriveView(undeferEvent(deferEvent(run, id, NOW), id, NOW));
    expect(undone.undecided.map((e) => e.instanceId)).toContain(id);

    const decided = deriveView(
      stageDecision(deferEvent(run, id, NOW), { eventInstanceId: id, optionId: "keep_price" }, NOW),
    );
    expect(decided.deferred).toHaveLength(0);
    expect(decided.stagedEntries).toHaveLength(1);

    const deferredAfter = deriveView(
      deferEvent(stageDecision(run, { eventInstanceId: id, optionId: "keep_price" }, NOW), id, NOW),
    );
    expect(deferredAfter.stagedEntries).toHaveLength(0);
    expect(deferredAfter.deferred).toHaveLength(1);
  });

  it("ignores screen state that refers to events that no longer exist", () => {
    const run = atSupplierEvent();
    const stale = stageDecision(run, { eventInstanceId: "ghost#9", optionId: "x" }, NOW);
    const view = deriveView(deferEvent(stale, "ghost#8", NOW));
    expect(view.stagedEntries).toHaveLength(0);
    expect(view.deferred).toHaveLength(0);
  });

  it("records reflections by event", () => {
    const run = setReflection(atSupplierEvent(), "supplier_price_increase#2", "smaller", NOW);
    expect(run.reflections["supplier_price_increase#2"]).toBe("smaller");
  });

  it("never modifies the run it is given", () => {
    const run = atSupplierEvent();
    const before = JSON.stringify(run);
    const id = eventId(run);
    stageDecision(run, { eventInstanceId: id, optionId: "raise_price" }, NOW);
    deferEvent(run, id, NOW);
    unstageDecision(run, id, NOW);
    setReflection(run, id, "unsure", NOW);
    finishWeek(run, coffeeShopModel, NOW);
    expect(JSON.stringify(run)).toBe(before);
  });
});

describe("finishWeek", () => {
  it("applies this week's decisions, advances the week, and clears the week's screen state", () => {
    const run = atSupplierEvent();
    const id = deriveView(run).undecided.find((e) => e.definitionId === "supplier_price_increase")
      ?.instanceId as string;
    const staged = stageDecision(run, { eventInstanceId: id, optionId: "raise_price" }, NOW);
    const after = finishWeek(staged, coffeeShopModel, NOW);

    expect(after.record.decisions).toHaveLength(3);
    expect(after.record.decisions[2]).toEqual([{ eventInstanceId: id, optionId: "raise_price" }]);
    expect(after.staged).toEqual([]);
    expect(after.deferred).toEqual([]);

    const view = deriveView(after);
    expect(view.week).toBe(4);
    expect(view.state.stats.price).toBe(530); // $5.00 raised by 6%
    expect(view.lastResult?.applied[0]).toMatchObject({
      optionId: "raise_price",
      automatic: false,
    });
  });

  it("matches running the engine directly with the same decisions", () => {
    const run = atSupplierEvent("direct");
    const id = deriveView(run).undecided[0]?.instanceId as string;
    const def = deriveView(run).undecided[0]?.definitionId as string;
    const option = coffeeShopModel.events.find((e) => e.id === def)?.options[0]?.id as string;
    const after = finishWeek(
      stageDecision(run, { eventInstanceId: id, optionId: option }, NOW),
      coffeeShopModel,
      NOW,
    );
    const direct = step({
      state: deriveView(run).state,
      decisions: [{ eventInstanceId: id, optionId: option }],
      seed: "direct",
      engineVersion: ENGINE_VERSION,
      model: coffeeShopModel,
    });
    expect(JSON.stringify(deriveView(after).state)).toBe(JSON.stringify(direct.state));
  });

  it("lets undecided events resolve to their default option", () => {
    const view = deriveView(advance(atSupplierEvent(), 3));
    // Supplier event had expiresAfter 2, so after three more weeks it has expired by default.
    const applied = view.results.flatMap((r) => r.applied);
    expect(applied.some((d) => d.definitionId === "supplier_price_increase" && d.automatic)).toBe(
      true,
    );
  });

  it("plays a full run to completion, then refuses to play on", () => {
    const done = advance(newRun("complete-me"), 12);
    const view = deriveView(done);
    expect(["complete", "bankrupt"]).toContain(view.status);
    expect(view.week).toBeGreaterThan(0);
    expect(() => finishWeek(done, coffeeShopModel, NOW)).toThrow(/has ended/);
  });

  it("ends in bankruptcy when cash runs out, and says so", () => {
    const broke = createRun({ initial: { ...initial, startingCash: 0 }, seed: "broke", now: NOW });
    let save = broke;
    for (let i = 0; i < 12 && deriveView(save).status === "running"; i++)
      save = finishWeek(save, coffeeShopModel, NOW);
    expect(deriveView(save).status).toBe("bankrupt");
  });

  it("is reproducible: the same seed and decisions give the same game, different seeds differ", () => {
    const a = JSON.stringify(deriveView(advance(newRun("same"), 6)).state);
    const b = JSON.stringify(deriveView(advance(newRun("same"), 6)).state);
    const c = JSON.stringify(deriveView(advance(newRun("other"), 6)).state);
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});

describe("resume", () => {
  it("rebuilds the exact same game from a JSON round trip of the save", () => {
    const run = atSupplierEvent("resume");
    const id = deriveView(run).undecided[0]?.instanceId as string;
    const mid = stageDecision(advance(run, 1), { eventInstanceId: "x#0", optionId: "y" }, NOW);
    const restored = JSON.parse(JSON.stringify(mid)) as SavedRun;
    expect(JSON.stringify(deriveView(restored).state)).toBe(JSON.stringify(deriveView(mid).state));
    expect(id).toBeTruthy();
    expect(JSON.stringify(replayRun(restored.record, coffeeShopModel).finalState)).toBe(
      JSON.stringify(deriveView(mid).state),
    );
  });

  it("canDefer is true until the event's last week", () => {
    const state = createInitialState(initial, "defer", coffeeShopModel);
    const event = {
      ...state.activeEvents[0],
      instanceId: "e#0",
      definitionId: "e",
      definitionVersion: 1,
      raisedAt: 0,
      expiresAt: 2,
      onRaiseApplied: false,
    };
    expect(canDefer(event, { ...state, periodIndex: 0 })).toBe(true);
    expect(canDefer(event, { ...state, periodIndex: 1 })).toBe(true);
    expect(canDefer(event, { ...state, periodIndex: 2 })).toBe(false);
  });
});

describe("storage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
  });

  it("returns nothing when nothing is saved", () => {
    expect(loadRun()).toEqual({ run: null, problem: null });
  });

  it("saves and loads a run exactly", () => {
    const run = atSupplierEvent("persist");
    expect(saveRun(run)).toBe(true);
    const loaded = loadRun();
    expect(loaded.problem).toBeNull();
    expect(JSON.stringify(loaded.run)).toBe(JSON.stringify(run));
  });

  it("clears a saved run", () => {
    saveRun(newRun());
    clearRun();
    expect(loadRun().run).toBeNull();
  });

  it("reports a damaged save instead of crashing", () => {
    window.localStorage.setItem(RUN_KEY, "{not json");
    expect(loadRun()).toEqual({ run: null, problem: "unreadable" });
    window.localStorage.setItem(RUN_KEY, JSON.stringify({ version: 1, record: "nope" }));
    expect(loadRun()).toEqual({ run: null, problem: "unreadable" });
    window.localStorage.setItem(RUN_KEY, JSON.stringify([1, 2, 3]));
    expect(loadRun()).toEqual({ run: null, problem: "unreadable" });
  });

  it("says when a save was made with another engine version", () => {
    const old = newRun();
    old.record.engineVersion = "0.0.1";
    window.localStorage.setItem(RUN_KEY, JSON.stringify(old));
    expect(loadRun()).toEqual({ run: null, problem: "old_engine" });
  });

  it("survives storage being unavailable, and reports that saving failed", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    expect(loadRun()).toEqual({ run: null, problem: null });
    expect(saveRun(newRun())).toBe(false);
  });

  it("validates the shape of a save", () => {
    expect(isSavedRun(newRun())).toBe(true);
    const bad = JSON.parse(JSON.stringify(newRun())) as Record<string, unknown>;
    delete bad.reflections;
    expect(isSavedRun(bad)).toBe(false);
    const badDecision = JSON.parse(JSON.stringify(newRun())) as SavedRun;
    (badDecision.record.decisions as unknown[]).push([{ eventInstanceId: 5 }]);
    expect(isSavedRun(badDecision)).toBe(false);
    expect(isSavedRun(null)).toBe(false);
    expect(isSavedRun("text")).toBe(false);
  });
});
