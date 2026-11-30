import { onlineStoreModel } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type { EventDefinition, ModelDefinition } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import { checkBands } from "./bands";
import { typicalBotGoalShare } from "./profit";
import { analyzeEvents, buildReport } from "./report";
import { runMonteCarlo } from "./simulate";
import { strategies } from "./strategies";
import { coffeeTarget, onlineStoreTarget, targetFor, targets } from "./target";

/**
 * The balance tools run for every business (ONLINE_STORE_PLAN.md O3). These tests check that
 * the store is played as a store, judged by its own bands, and that adding it left the coffee
 * shop's analysis exactly as it was.
 */

describe("balance targets", () => {
  it("covers the coffee shop and the online store, each with its own model and budgets", () => {
    expect(targets.map((t) => t.id)).toEqual(["coffee_shop", "online_store"]);
    expect(targetFor("online_store")).toBe(onlineStoreTarget);
    expect(() => targetFor("florist")).toThrow(/Unknown business/);
    for (const t of targets) {
      expect(t.budgets.map((b) => b.id)).toEqual(["hard", "normal", "easy"]);
      expect(Object.keys(t.model.locations).length).toBeGreaterThanOrEqual(3);
    }
    // Each business's money is on its own scale.
    expect(onlineStoreTarget.moneyScale).toBeLessThan(coffeeTarget.moneyScale);
    expect(onlineStoreTarget.bands.dominanceMinDiff).toBeLessThan(
      coffeeTarget.bands.dominanceMinDiff,
    );
  });

  it("starts each run as the right business", () => {
    for (const t of targets) {
      const location = Object.keys(t.model.locations)[0] as string;
      const initial = t.initial(location, 1_000_000);
      expect(initial.businessType).toBe(t.id);
      const game = runGame({ initial, seed: "x", model: t.model, policy: () => [] });
      expect(game.record.initial.businessType).toBe(t.id);
    }
  });
});

describe("the online store under the balance tools", () => {
  const runs = runMonteCarlo({ target: onlineStoreTarget, seedsPerCombo: 40 });
  const report = {
    ...buildReport(runs, 40, { target: onlineStoreTarget }),
    events: analyzeEvents({ target: onlineStoreTarget, seeds: 20 }),
  };

  it("plays every strategy in every channel at every budget", () => {
    expect(runs.length).toBe(strategies.length * 3 * 3 * 40);
    expect(new Set(runs.map((r) => r.location))).toEqual(
      new Set(Object.keys(onlineStoreModel.locations)),
    );
    expect(runs.every((r) => Number.isFinite(r.score))).toBe(true);
  });

  it("passes the store's own bands", () => {
    expect(checkBands(report, onlineStoreTarget.bands)).toEqual([]);
  });

  it("makes Hard hard and the other budgets safe, as designed", () => {
    const rate = (id: string) => report.budgets.find((b) => b.budget === id)?.bankruptcyRate ?? -1;
    expect(rate("hard")).toBeGreaterThanOrEqual(0.25);
    expect(rate("hard")).toBeLessThanOrEqual(0.6);
    expect(rate("normal")).toBeLessThanOrEqual(0.1);
    expect(rate("easy")).toBeLessThanOrEqual(0.03);
  });

  it("sets the goal as a real stretch: some ordinary play reaches it, most does not", () => {
    const share = typicalBotGoalShare(onlineStoreTarget, 20);
    const [min, max] = onlineStoreTarget.goalReachBand;
    expect(share).toBeGreaterThanOrEqual(min);
    expect(share).toBeLessThanOrEqual(max);
  });

  it("notices when the store is mis-balanced (the bands bite)", () => {
    // Everyone starts with so much cash that nobody can fail on Hard.
    const rich = {
      ...onlineStoreTarget,
      budgets: onlineStoreTarget.budgets.map((b) => ({ ...b, startingCash: 10_000_000 })),
    };
    const richRuns = runMonteCarlo({ target: rich, seedsPerCombo: 10 });
    const broken = {
      ...buildReport(richRuns, 10, { target: rich }),
      events: [],
    };
    const rules = checkBands(broken, onlineStoreTarget.bands).map((v) => v.rule);
    expect(rules).toContain("bankruptcy-band");
  });

  it("finds an event with an obvious best option", () => {
    const [first] = onlineStoreModel.events;
    if (!first) throw new Error("expected an event");
    // Rig one event so its first option is free money in every channel and budget.
    const rigged: EventDefinition = {
      ...first,
      options: first.options.map((o, i) =>
        i === 0 ? { ...o, effects: [{ kind: "cash" as const, amount: 400_000, note: "free" }] } : o,
      ),
    };
    const model: ModelDefinition = { ...onlineStoreModel, events: [rigged] };
    const analysis = analyzeEvents({ target: { ...onlineStoreTarget, model }, seeds: 5 });
    const cells = analysis[0]?.cells ?? [];
    expect(cells.length).toBeGreaterThan(0);
    expect(cells.every((c) => c.bestOption === rigged.options[0]?.id)).toBe(true);
  });
});

describe("bots judge money on the business's own scale", () => {
  it("lets a smaller business care about a smaller sum", () => {
    // A $400 expense that buys reputation. Big against a store's budget, small against a café's.
    const event: EventDefinition = {
      id: "scale_probe",
      version: 1,
      category: "opportunity",
      severity: "info",
      titleKey: "t",
      summaryKey: "s",
      preconditions: [],
      baseProbability: 0,
      modifiers: [],
      cooldownPeriods: 0,
      maxOccurrences: 1,
      expiresAfter: 1,
      defaultOptionId: "pass",
      options: [
        { id: "pass", labelKey: "p", tradeoffs: [], effects: [] },
        {
          id: "invest",
          labelKey: "i",
          tradeoffs: ["upfront_cost"],
          effects: [
            { kind: "expense", amount: 40_000, note: "cost" },
            { kind: "stat", target: "reputation", mode: "add", value: 4, note: "rep" },
          ],
        },
      ],
    };
    const model: ModelDefinition = { ...onlineStoreModel, events: [event] };
    const state = {
      activeEvents: [
        {
          instanceId: "e1",
          definitionId: "scale_probe",
          raisedAt: 0,
          expiresAt: 3,
          definitionVersion: 1,
          onRaiseApplied: false,
        },
      ],
      cash: 1_000_000,
      periodIndex: 0,
    } as never;
    const balanced = strategies.find((s) => s.id === "balanced");
    if (!balanced) throw new Error("expected the balanced strategy");
    const asCafe = balanced.choose(state, { model, seed: "s", moneyScale: 1 })[0]?.optionId;
    const asStore = balanced.choose(state, { model, seed: "s", moneyScale: 0.05 })[0]?.optionId;
    // Same event, same bot: only the idea of "a lot of money" differs.
    expect(asCafe).not.toBe(asStore);
  });
});

describe("adding the store did not change the coffee analysis", () => {
  it("gives the same runs whether the coffee target is named or defaulted", () => {
    const a = runMonteCarlo({ seedsPerCombo: 3 });
    const b = runMonteCarlo({ target: coffeeTarget, seedsPerCombo: 3 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
