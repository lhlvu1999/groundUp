import * as content from "@groundup/content";
import type { ModelDefinition } from "@groundup/engine";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildRunExport } from "./exportRun";
import { createRun, deriveView, finishWeek, rewindTo } from "./game";
import type { SavedRun } from "./game";
import { RUN_KEY, isSavedRun, loadRun } from "./storage";

/**
 * A run is played on the rules it started on, even after the rules in use change. Here the rules
 * in use are the real coffee shop, and "an earlier release" is the same shop with one number
 * different, kept in a test archive.
 */

vi.mock("@groundup/content", async (importOriginal) => {
  const real = await importOriginal<typeof import("@groundup/content")>();
  const old = JSON.parse(JSON.stringify(real.coffeeShopModel)) as ModelDefinition;
  const first = Object.keys(old.locations)[0] as string;
  old.locations[first]!.monthlyRent += 50_000;
  const archive = [
    {
      business: "coffee_shop" as const,
      hash: real.modelFingerprint(old),
      contentVersion: "0.0.0",
      model: old,
    },
  ];
  return {
    ...real,
    earlierRules: old,
    resolveModel: (business: "coffee_shop" | "online_store", hash?: string | null) =>
      real.resolveModel(business, hash, archive),
  };
});

const earlier = (content as unknown as { earlierRules: ModelDefinition }).earlierRules;
const NOW = "2026-01-01T00:00:00.000Z";
const initial = {
  businessName: "Pinned Cafe",
  businessType: "coffee_shop" as const,
  locationId: Object.keys(earlier.locations)[0] as string,
  startingCash: 5_000_000,
  startDate: "2026-01-05",
};

/** A run that was started when `earlier` was the rules in use, and has played a few weeks. */
function startedOnEarlierRules(weeks = 3): SavedRun {
  let run = createRun({ initial, seed: "pinned", now: NOW });
  run = { ...run, record: { ...run.record, modelHash: content.modelFingerprint(earlier) } };
  for (let i = 0; i < weeks; i++) run = finishWeek(run, earlier, NOW);
  return run;
}

beforeEach(() => window.localStorage.clear());

describe("a new run", () => {
  it("is stamped with the rules it starts on", () => {
    const run = createRun({ initial, seed: "x", now: NOW });
    expect(run.record.modelHash).toBe(content.currentFingerprint("coffee_shop"));
    expect(deriveView(run).modelStatus).toBe("current");
  });

  it("is stamped with its own business's rules", () => {
    const store = createRun({
      initial: { ...initial, businessType: "online_store", locationId: "website" },
      seed: "x",
      now: NOW,
    });
    expect(store.record.modelHash).toBe(content.currentFingerprint("online_store"));
    expect(store.record.modelHash).not.toBe(content.currentFingerprint("coffee_shop"));
  });

  it("keeps its stamp through saving, going back, and exporting", () => {
    const run = createRun({ initial, seed: "x", now: NOW });
    let played = run;
    for (let i = 0; i < 4; i++) played = finishWeek(played, undefined, NOW);
    expect(isSavedRun(JSON.parse(JSON.stringify(played)))).toBe(true);
    expect(rewindTo(played, 2, NOW).record.modelHash).toBe(run.record.modelHash);
    const exported = buildRunExport({ save: played, log: [], participant: "", now: NOW });
    expect(exported.versions.model).toBe(run.record.modelHash);
    expect((exported.record as { modelHash?: string }).modelHash).toBe(run.record.modelHash);
  });
});

describe("a run started on earlier rules", () => {
  it("opens, and is played on those rules, not the ones in use now", () => {
    const run = startedOnEarlierRules();
    window.localStorage.setItem(RUN_KEY, JSON.stringify(run));
    const loaded = loadRun();
    expect(loaded.problem).toBeNull();
    const view = deriveView(loaded.run!);
    expect(view.modelStatus).toBe("archived");
    expect(view.model).toBe(earlier);
    // Exactly what it was when it was played...
    const direct = deriveView(run, earlier);
    expect(view.state.cash).toBe(direct.state.cash);
    expect(JSON.stringify(view.results)).toBe(JSON.stringify(direct.results));
    // ...which the rules in use now would not reproduce.
    expect(deriveView(run, content.coffeeShopModel).state.cash).not.toBe(view.state.cash);
  });

  it("carries on under those rules when played further, so it ends where it would have", () => {
    const run = startedOnEarlierRules(3);
    const onwards = finishWeek(run, undefined, NOW);
    expect(JSON.stringify(deriveView(onwards).results)).toBe(
      JSON.stringify(deriveView(finishWeek(run, earlier, NOW), earlier).results),
    );
  });

  it("is exported with the rules it was played on, so analysis can tell releases apart", () => {
    const run = startedOnEarlierRules();
    const exported = buildRunExport({ save: run, log: [], participant: "", now: NOW });
    expect(exported.versions.model).toBe(content.modelFingerprint(earlier));
  });

  it("goes back to an earlier week on the same rules", () => {
    const back = rewindTo(startedOnEarlierRules(5), 2, NOW);
    expect(back.record.modelHash).toBe(content.modelFingerprint(earlier));
    expect(deriveView(back).modelStatus).toBe("archived");
  });
});

describe("a saved run whose rules are not kept", () => {
  it("is refused with its own reason, not shown with wrong numbers", () => {
    const run = createRun({ initial, seed: "x", now: NOW });
    window.localStorage.setItem(
      RUN_KEY,
      JSON.stringify({ ...run, record: { ...run.record, modelHash: "m-00000000000000" } }),
    );
    expect(loadRun()).toEqual({ run: null, problem: "old_rules" });
  });

  it("cannot be replayed by accident either", () => {
    const run = createRun({ initial, seed: "x", now: NOW });
    const lost = { ...run, record: { ...run.record, modelHash: "m-00000000000000" } };
    expect(() => deriveView(lost)).toThrow(/no longer kept/);
  });
});

describe("a run saved before runs were stamped", () => {
  it("still opens, on the rules in use, as it always did", () => {
    const run = createRun({ initial, seed: "x", now: NOW });
    const legacy = JSON.parse(JSON.stringify(run)) as SavedRun;
    delete legacy.record.modelHash;
    window.localStorage.setItem(RUN_KEY, JSON.stringify(legacy));
    const loaded = loadRun();
    expect(loaded.problem).toBeNull();
    expect(deriveView(loaded.run!).modelStatus).toBe("unpinned");
  });

  it("is refused if its stamp is not text", () => {
    const run = createRun({ initial, seed: "x", now: NOW });
    expect(isSavedRun({ ...run, record: { ...run.record, modelHash: 7 } })).toBe(false);
  });
});
