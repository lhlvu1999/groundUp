import { describe, expect, it } from "vitest";
import { createRng } from "./prng";
import { createInitialState, step } from "./step";
import { defaultOptionPolicy, deferAllPolicy, replayRun, runGame } from "./replay";
import type { Policy } from "./replay";
import { financeModel, testInitial, testModel, testParams } from "./testing/fixtures";
import { HIDDEN_KEYS } from "./types";
import type { DecisionInput, ModelDefinition, StepResult } from "./types";
import { TRACE_NOTE_KEYS } from "./notes";
import { ENGINE_VERSION, EngineVersionError } from "./version";

const SEED = "unit-seed";

/** Decides listed events with the given option; leaves others undecided. */
const choose =
  (choices: Record<string, string>): Policy =>
  (state) =>
    state.activeEvents.flatMap((event): DecisionInput[] => {
      const optionId = choices[event.definitionId];
      return optionId ? [{ eventInstanceId: event.instanceId, optionId }] : [];
    });

/** Picks a random option for every active event, using the seeded PRNG. */
const randomPolicy =
  (seed: string, model: ModelDefinition = testModel): Policy =>
  (state) =>
    state.activeEvents.map((event) => {
      const def = model.events.find((e) => e.id === event.definitionId);
      if (!def) throw new Error("unknown event");
      const rng = createRng(seed, `P${state.periodIndex}`, `policy:${event.instanceId}`);
      const option = def.options[rng.int(0, def.options.length - 1)];
      if (!option) throw new Error("no options");
      return { eventInstanceId: event.instanceId, optionId: option.id };
    });

const play = (policy: Policy, seed = SEED) =>
  runGame({ initial: testInitial, seed, model: testModel, policy });

function effectOf(result: StepResult, metric: string) {
  const effect = result.trace.effects.find((e) => e.metric === metric);
  if (!effect) throw new Error(`no ${metric} effect`);
  return effect;
}

describe("determinism and purity", () => {
  it("produces identical output for identical inputs", () => {
    const a = play(defaultOptionPolicy(testModel));
    const b = play(defaultOptionPolicy(testModel));
    expect(JSON.stringify(a.results)).toBe(JSON.stringify(b.results));
  });

  it("produces different games for different seeds", () => {
    const a = play(defaultOptionPolicy(testModel), "seed-a");
    const b = play(defaultOptionPolicy(testModel), "seed-b");
    expect(JSON.stringify(a.results)).not.toBe(JSON.stringify(b.results));
  });

  it("never modifies its input state", () => {
    const state = createInitialState(testInitial, SEED, testModel);
    const before = JSON.stringify(state);
    step({ state, decisions: [], seed: SEED, engineVersion: ENGINE_VERSION, model: testModel });
    expect(JSON.stringify(state)).toBe(before);
  });

  it("rebuilds a run exactly from its stored inputs (replay)", () => {
    const original = play(randomPolicy("replay"));
    const replayed = replayRun(original.record, testModel);
    expect(JSON.stringify(replayed.results)).toBe(JSON.stringify(original.results));
    expect(JSON.stringify(replayed.finalState)).toBe(JSON.stringify(original.finalState));
  });

  it("survives a JSON round trip of the stored run record", () => {
    const original = play(randomPolicy("json"));
    const record = JSON.parse(JSON.stringify(original.record)) as typeof original.record;
    const replayed = replayRun(record, testModel);
    expect(JSON.stringify(replayed.finalState)).toBe(JSON.stringify(original.finalState));
  });

  it("refuses to run or replay on a different engine version", () => {
    const state = createInitialState(testInitial, SEED, testModel);
    expect(() =>
      step({ state, decisions: [], seed: SEED, engineVersion: "0.0.1", model: testModel }),
    ).toThrow(EngineVersionError);
    const original = play(deferAllPolicy, SEED);
    expect(() => replayRun({ ...original.record, engineVersion: "0.0.1" }, testModel)).toThrow(
      EngineVersionError,
    );
  });
});

describe("golden run", () => {
  it("matches the stored 12-week outcome for a fixed seed and policy", () => {
    const game = play(defaultOptionPolicy(testModel), "golden-1");
    const summary = game.results.map((r) => ({
      week: r.period.id,
      cash: r.snapshot.metrics.cash,
      customers: r.snapshot.metrics.customers,
      revenue: r.snapshot.metrics.revenue,
      profit: r.snapshot.metrics.profit,
      events: r.newEvents.map((e) => e.definitionId),
    }));
    expect(summary).toMatchSnapshot();
  });
});

describe("causal trace", () => {
  it("has drivers that sum exactly to every effect's delta", () => {
    for (const seed of ["t1", "t2", "t3", "t4", "t5"]) {
      const game = play(randomPolicy(seed), seed);
      for (const result of game.results) {
        for (const effect of result.trace.effects) {
          const sum = effect.drivers.reduce((acc, d) => acc + d.contribution, 0);
          expect(Math.abs(sum - effect.delta)).toBeLessThan(1e-6);
          expect(effect.after - effect.before).toBeCloseTo(effect.delta, 9);
        }
      }
    }
  });

  it("explains changes with real drivers: the rounding driver stays tiny", () => {
    // The "rounding" driver exists so sums are exact. If a real driver were wrong, its
    // error would be dumped there, so it must stay at integer-rounding size.
    for (const seed of ["r1", "r2", "r3", "r4", "r5", "r6"]) {
      const game = play(randomPolicy(seed), seed);
      for (const result of game.results) {
        for (const effect of result.trace.effects) {
          const rounding = effect.drivers.find((d) => d.sourceId === "rounding");
          if (!rounding) continue;
          const size = Math.abs(rounding.contribution);
          const isHidden = (HIDDEN_KEYS as readonly string[]).includes(effect.metric);
          if (isHidden) {
            const atBound = effect.after <= 0 || effect.after >= 100;
            if (!atBound) expect(size).toBeLessThan(1e-3);
          } else if (effect.metric === "customers") {
            expect(size).toBeLessThan(1);
          } else {
            expect(size).toBeLessThanOrEqual(2);
          }
        }
      }
    }
  });

  it("attributes a price rise to the decision that caused it", () => {
    const game = play(choose({ supplier_price_increase: "raise_price" }));
    // The supplier event is raised at week index 2 and decided in that week's step.
    const decided = game.results[2];
    if (!decided) throw new Error("expected a third week");

    const customers = effectOf(decided, "customers");
    const priceDriver = customers.drivers.find(
      (d) => d.source === "decision" && d.sourceId === "supplier_price_increase:raise_price",
    );
    expect(priceDriver).toBeDefined();
    expect(priceDriver?.contribution).toBeLessThan(0);
    expect(priceDriver?.note).toBe("customers.price");

    const profit = effectOf(decided, "profit");
    const revenueFromPrice = profit.drivers.find((d) => d.note === "profit.revenue_price");
    expect(revenueFromPrice?.contribution).toBeGreaterThan(0);
  });

  it("attributes the supplier's cost rise to the event, not the user", () => {
    const game = play(choose({ supplier_price_increase: "keep_price" }));
    const week = game.results[2];
    if (!week) throw new Error("expected a third week");
    const cost = effectOf(week, "profit").drivers.find((d) => d.note === "profit.unit_cost");
    expect(cost?.source).toBe("event");
    expect(cost?.sourceId).toBe("supplier_price_increase");
    expect(cost?.contribution).toBeLessThan(0);
  });

  it("attributes a delayed reputation change to the decision that scheduled it", () => {
    const game = play(choose({ supplier_price_increase: "switch_supplier" }));
    // Decided at index 2 with a 3-period delay: lands at index 5.
    const landing = game.results[5];
    if (!landing) throw new Error("expected a sixth week");
    const reputation = effectOf(landing, "reputation");
    const adjustment = reputation.drivers.find(
      (d) => d.sourceId === "supplier_price_increase:switch_supplier",
    );
    expect(adjustment).toBeDefined();
    expect(adjustment?.note).toBe("supplier.quality_risk");
  });
});

describe("invariants over many random games", () => {
  const games = Array.from({ length: 20 }, (_, i) => play(randomPolicy(`inv-${i}`), `inv-${i}`));

  it("keeps hidden stats inside 0..100 and headcount non-negative", () => {
    for (const game of games) {
      for (const result of game.results) {
        for (const key of HIDDEN_KEYS) {
          const value = result.state.stats[key];
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(100);
        }
        expect(result.state.stats.employees).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(result.state.stats.employees)).toBe(true);
        expect(result.snapshot.metrics.customers).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("keeps money as integer cents everywhere", () => {
    for (const game of games) {
      for (const result of game.results) {
        const m = result.snapshot.metrics;
        for (const key of [
          "cash",
          "revenue",
          "cogs",
          "labor",
          "profit",
          "receivables",
          "payables",
        ] as const) {
          expect(Number.isInteger(m[key])).toBe(true);
        }
      }
    }
  });

  it("reconciles cash: cash change = profit - change in receivables + change in payables", () => {
    for (const game of games) {
      let cash = testInitial.startingCash;
      let receivables = 0;
      let payables = 0;
      for (const result of game.results) {
        const m = result.snapshot.metrics;
        const profit = m.profit ?? 0;
        const expected =
          profit - ((m.receivables ?? 0) - receivables) + ((m.payables ?? 0) - payables);
        expect((m.cash ?? 0) - cash).toBe(expected);
        cash = m.cash ?? 0;
        receivables = m.receivables ?? 0;
        payables = m.payables ?? 0;
      }
    }
  });
});

describe("profit versus cash", () => {
  it("shows a profit now and cash later when a sale is paid on delay", () => {
    const declined = play(choose({ catering_order: "decline" }));
    const accepted = play(choose({ catering_order: "accept" }));

    // Catering is raised at index 4 and decided in that week's step.
    const d = declined.results[4];
    const a = accepted.results[4];
    if (!d || !a) throw new Error("expected a fifth week");

    expect(a.snapshot.metrics.profit ?? 0).toBeGreaterThan(d.snapshot.metrics.profit ?? 0);
    expect(a.snapshot.metrics.cash ?? 0).toBeLessThan(d.snapshot.metrics.cash ?? 0);
    expect(a.snapshot.metrics.receivables).toBe(300_000);

    // Three weeks later the receivable is collected.
    const later = accepted.results[7];
    if (!later) throw new Error("expected an eighth week");
    expect(later.snapshot.metrics.receivables).toBe(0);
    const collected = effectOf(later, "cash").drivers.find(
      (drv) => drv.note === "cash.receivable_collected",
    );
    expect(collected?.contribution).toBeGreaterThan(0);
  });
});

describe("events", () => {
  it("raises guaranteed events at their period and applies on-raise effects once", () => {
    const game = play(deferAllPolicy);
    const raisedAt = game.results.findIndex((r) =>
      r.newEvents.some((e) => e.definitionId === "supplier_price_increase"),
    );
    // Raised at the start of index 2, so it is reported by the step that processed index 1.
    expect(raisedAt).toBe(1);
    const before = game.results[1]?.snapshot.metrics.unitCost;
    const after = game.results[2]?.snapshot.metrics.unitCost;
    expect(before).toBe(testParams.start.ingredientCost);
    expect(after).toBe(Math.round(testParams.start.ingredientCost * 1.11));
    expect(game.results[3]?.snapshot.metrics.unitCost).toBe(after);
  });

  it("applies the default option when an event expires undecided", () => {
    const game = play(deferAllPolicy);
    const automatic = game.results.flatMap((r) => r.applied).filter((d) => d.automatic);
    expect(automatic.length).toBeGreaterThan(0);
    expect(automatic.every((d) => d.optionId.length > 0)).toBe(true);
  });

  it("allows deferring: an undecided event stays active until it expires", () => {
    const state0 = createInitialState(testInitial, SEED, testModel);
    const first = step({
      state: state0,
      decisions: [],
      seed: SEED,
      engineVersion: ENGINE_VERSION,
      model: testModel,
    });
    const second = step({
      state: first.state,
      decisions: [],
      seed: SEED,
      engineVersion: ENGINE_VERSION,
      model: testModel,
    });
    expect(second.state.activeEvents.map((e) => e.definitionId)).toContain(
      "supplier_price_increase",
    );
  });

  it("rejects decisions for unknown events or options", () => {
    const state = createInitialState(testInitial, SEED, testModel);
    expect(() =>
      step({
        state,
        decisions: [{ eventInstanceId: "nope#0", optionId: "x" }],
        seed: SEED,
        engineVersion: ENGINE_VERSION,
        model: testModel,
      }),
    ).toThrow(/No active event/);
  });

  it("does not raise the same event twice while it is active, and respects max occurrences", () => {
    const game = play(deferAllPolicy);
    for (const result of game.results) {
      const ids = result.state.activeEvents.map((e) => e.definitionId);
      expect(new Set(ids).size).toBe(ids.length);
    }
    const supplierRaised = game.results
      .flatMap((r) => r.newEvents)
      .filter((e) => e.definitionId === "supplier_price_increase");
    expect(supplierRaised.length).toBeLessThanOrEqual(1);
  });
});

describe("run lifecycle", () => {
  it("completes after the configured run length and then refuses more steps", () => {
    const game = play(defaultOptionPolicy(testModel));
    expect(game.results).toHaveLength(testParams.runLengthWeeks);
    expect(game.finalState.status).toBe("complete");
    expect(() =>
      step({
        state: game.finalState,
        decisions: [],
        seed: SEED,
        engineVersion: ENGINE_VERSION,
        model: testModel,
      }),
    ).toThrow(/complete/);
  });

  it("ends the run as bankrupt when cash falls below the floor", () => {
    const model = { ...testModel, params: { ...testParams, bankruptcyCashFloor: 0 } };
    const game = runGame({
      initial: { ...testInitial, startingCash: 0 },
      seed: SEED,
      model,
      policy: deferAllPolicy,
    });
    expect(game.finalState.status).toBe("bankrupt");
    expect(game.results.length).toBeLessThan(testParams.runLengthWeeks);
  });
});

describe("model behavior", () => {
  it("ramps up customers as awareness grows during the opening weeks", () => {
    const game = play(defaultOptionPolicy(testModel));
    const first = game.results[0]?.snapshot.metrics.customers ?? 0;
    const sixth = game.results[5]?.snapshot.metrics.customers ?? 0;
    expect(sixth).toBeGreaterThan(first);
  });

  it("loses demand when the price rises (price elasticity)", () => {
    const base = play(choose({}), "elasticity");
    const raised = play(choose({ supplier_price_increase: "raise_price" }), "elasticity");
    const week = 3;
    expect(raised.results[week]?.snapshot.metrics.customers ?? 0).toBeLessThan(
      base.results[week]?.snapshot.metrics.customers ?? 0,
    );
  });

  it("limits customers served by staffed capacity and reports lost customers", () => {
    const squeezed = {
      ...testModel,
      params: { ...testParams, capacity: { ...testParams.capacity, customersPerStaffHour: 2 } },
    };
    const game = runGame({
      initial: testInitial,
      seed: SEED,
      model: squeezed,
      policy: deferAllPolicy,
      maxPeriods: 8,
    });
    const last = game.results[game.results.length - 1]?.snapshot.metrics;
    expect(last?.lostCustomers ?? 0).toBeGreaterThan(0);
    expect(last?.utilization ?? 0).toBeGreaterThan(1);
    expect(last?.waitMinutes ?? 0).toBeGreaterThan(testParams.service.baseWaitMinutes);
  });
});

describe("expenses, payables and cash-only effects", () => {
  const playFinance = (policy: Policy, seed = "fin") =>
    runGame({ initial: testInitial, seed, model: financeModel, policy });

  // The breakdown is raised at index 1 and decided in that week's step.
  const WEEK = 1;

  it("books a paid repair against profit and cash in the same week", () => {
    const paid = playFinance(choose({ equipment_breakdown: "repair_now" }));
    const none = playFinance(choose({ equipment_breakdown: "borrow" }));
    const p = paid.results[WEEK];
    const n = none.results[WEEK];
    if (!p || !n) throw new Error("expected week 2");
    // Everything else is identical (independent random streams), so the gap is the repair.
    expect((n.snapshot.metrics.profit ?? 0) - (p.snapshot.metrics.profit ?? 0)).toBe(120_000);
    expect(p.snapshot.metrics.payables).toBe(0);
  });

  it("books a repair on credit against profit now but cash later (payable)", () => {
    const credit = playFinance(choose({ equipment_breakdown: "repair_on_credit" }));
    const paid = playFinance(choose({ equipment_breakdown: "repair_now" }));
    const c = credit.results[WEEK];
    const p = paid.results[WEEK];
    if (!c || !p) throw new Error("expected week 2");

    expect(c.snapshot.metrics.profit).toBe(p.snapshot.metrics.profit);
    expect((c.snapshot.metrics.cash ?? 0) - (p.snapshot.metrics.cash ?? 0)).toBe(120_000);
    expect(c.snapshot.metrics.payables).toBe(120_000);

    const due = credit.results[WEEK + 2];
    if (!due) throw new Error("expected week 4");
    expect(due.snapshot.metrics.payables).toBe(0);
    const paidLine = effectOf(due, "cash").drivers.find((d) => d.note === "cash.payable_paid");
    expect(paidLine?.contribution).toBe(-120_000);
    // Profit is not hit twice.
    const profitDrivers = effectOf(due, "profit").drivers.filter((d) => d.note.includes("expense"));
    expect(profitDrivers.every((d) => d.note.endsWith("_rolloff") || d.contribution >= 0)).toBe(
      true,
    );
  });

  it("moves cash without touching profit for cash-only effects", () => {
    const borrowed = playFinance(choose({ equipment_breakdown: "borrow" }));
    const paid = playFinance(choose({ equipment_breakdown: "repair_now" }));
    const b = borrowed.results[WEEK];
    const p = paid.results[WEEK];
    if (!b || !p) throw new Error("expected week 2");
    // Borrow: +500k cash and no repair at all; repair_now: -120k expense.
    expect((b.snapshot.metrics.cash ?? 0) - (p.snapshot.metrics.cash ?? 0)).toBe(500_000 + 120_000);
    const loan = effectOf(b, "cash").drivers.find((d) => d.note === "cash.other_cash");
    expect(loan?.contribution).toBe(500_000);
    expect(loan?.source).toBe("decision");
  });
});

describe("temporary demand effects", () => {
  it("explains a demand spike with the event that caused it", () => {
    let found = false;
    for (let i = 0; i < 60 && !found; i++) {
      const game = play(deferAllPolicy, `rush-${i}`);
      for (const result of game.results) {
        const customers = effectOf(result, "customers");
        const driver = customers.drivers.find((d) => d.note === "customers.event_demand");
        if (driver) {
          expect(driver.source).toBe("event");
          expect(driver.sourceId).toBe("saturday_rush");
          expect(driver.contribution).toBeGreaterThan(0);
          found = true;
          break;
        }
      }
    }
    expect(found).toBe(true);
  });
});

describe("trace note keys", () => {
  it("only emits notes that are listed in TRACE_NOTE_KEYS or defined by authored effects", () => {
    const authored = new Set<string>();
    for (const def of financeModel.events) {
      for (const effect of [...(def.onRaise ?? []), ...def.options.flatMap((o) => o.effects)]) {
        authored.add(effect.note);
      }
    }
    const known = new Set([...TRACE_NOTE_KEYS, ...authored]);
    const unknown = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const seed = `notes-${i}`;
      const game = runGame({
        initial: testInitial,
        seed,
        model: financeModel,
        policy: randomPolicy(seed, financeModel),
      });
      for (const result of game.results) {
        for (const effect of result.trace.effects) {
          for (const driver of effect.drivers) {
            if (!known.has(driver.note)) unknown.add(driver.note);
          }
        }
      }
    }
    expect([...unknown]).toEqual([]);
  });
});

describe("market fit (hidden per-game luck)", () => {
  const spread = 0.4;
  const fitModel: ModelDefinition = {
    ...testModel,
    params: { ...testParams, demand: { ...testParams.demand, marketFitSpread: spread } },
  };
  const initialFor = (seed: string) => createInitialState(testInitial, seed, fitModel);

  it("is fixed per seed and stays within 1 +/- spread", () => {
    for (let i = 0; i < 60; i++) {
      const fit = initialFor(`fit-${i}`).marketFit;
      expect(fit).toBeGreaterThanOrEqual(1 - spread);
      expect(fit).toBeLessThanOrEqual(1 + spread);
      expect(initialFor(`fit-${i}`).marketFit).toBe(fit);
    }
  });

  it("varies between games, and is exactly 1 when the spread is zero", () => {
    const fits = new Set(Array.from({ length: 30 }, (_, i) => initialFor(`vary-${i}`).marketFit));
    expect(fits.size).toBeGreaterThan(20);
    expect(createInitialState(testInitial, "any", testModel).marketFit).toBe(1);
  });

  it("does not depend on decisions, so identical play can end differently by seed only", () => {
    const a = runGame({
      initial: testInitial,
      seed: "same",
      model: fitModel,
      policy: deferAllPolicy,
    });
    const b = runGame({
      initial: testInitial,
      seed: "same",
      model: fitModel,
      policy: defaultOptionPolicy(fitModel),
    });
    expect(a.initialState.marketFit).toBe(b.initialState.marketFit);
    expect(a.finalState.marketFit).toBe(a.initialState.marketFit);
  });

  it("makes a better-fitting game grow awareness faster", () => {
    const seeds = Array.from({ length: 40 }, (_, i) => `grow-${i}`);
    const rows = seeds.map((seed) => {
      const game = runGame({
        initial: testInitial,
        seed,
        model: fitModel,
        policy: deferAllPolicy,
        maxPeriods: 8,
      });
      return { fit: game.initialState.marketFit, awareness: game.finalState.stats.awareness };
    });
    rows.sort((x, y) => x.fit - y.fit);
    const low = rows.slice(0, 10).reduce((acc, r) => acc + r.awareness, 0);
    const high = rows.slice(-10).reduce((acc, r) => acc + r.awareness, 0);
    expect(high).toBeGreaterThan(low);
  });

  it("keeps trace sums exact when fit varies", () => {
    for (let i = 0; i < 6; i++) {
      const game = runGame({
        initial: testInitial,
        seed: `fit-trace-${i}`,
        model: fitModel,
        policy: randomPolicy(`fit-trace-${i}`, fitModel),
      });
      for (const result of game.results) {
        for (const effect of result.trace.effects) {
          const sum = effect.drivers.reduce((acc, d) => acc + d.contribution, 0);
          expect(Math.abs(sum - effect.delta)).toBeLessThan(1e-6);
        }
      }
    }
  });
});
