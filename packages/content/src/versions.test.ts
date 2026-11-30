import { replayRun, runGame } from "@groundup/engine";
import type { InitialConditions, ModelDefinition } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import {
  archivedModels,
  businessOfFingerprint,
  canonicalJson,
  coffeeShopModel,
  currentFingerprint,
  currentModel,
  modelFingerprint,
  onlineStoreModel,
  resolveModel,
  validateModel,
} from "./index";
import type { ArchivedModel } from "./index";

/**
 * Which rules a run was played on: the fingerprint of a model, the kept releases, and finding the
 * right model for a run (ENGINE_SPEC.md §3.3).
 */

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** The coffee shop with one number changed: a different set of rules, as a later release would be. */
function tweaked(): ModelDefinition {
  const model = clone(coffeeShopModel);
  const first = Object.keys(model.locations)[0] as string;
  model.locations[first]!.monthlyRent += 50_000;
  return model;
}

const COFFEE: InitialConditions = {
  businessName: "Pinned Cafe",
  businessType: "coffee_shop",
  locationId: Object.keys(coffeeShopModel.locations)[0] as string,
  startingCash: 5_000_000,
  startDate: "2026-01-05",
};

function played(model: ModelDefinition) {
  return runGame({
    initial: COFFEE,
    seed: "pin-1",
    model,
    maxPeriods: 12,
    policy: (state) =>
      state.activeEvents.map((e) => {
        const def = model.events.find((d) => d.id === e.definitionId)!;
        return { eventInstanceId: e.instanceId, optionId: def.options[1 % def.options.length]!.id };
      }),
  });
}

describe("the fingerprint of a model", () => {
  it("is the same for the same content, whatever order the keys were written in", () => {
    expect(canonicalJson({ b: 1, a: [2, { d: 4, c: 3 }] })).toBe(
      canonicalJson({ a: [2, { c: 3, d: 4 }], b: 1 }),
    );
    expect(modelFingerprint(clone(coffeeShopModel))).toBe(modelFingerprint(coffeeShopModel));
  });

  it("changes when any number in the model changes, and looks like a name", () => {
    expect(modelFingerprint(tweaked())).not.toBe(modelFingerprint(coffeeShopModel));
    expect(modelFingerprint(coffeeShopModel)).toMatch(/^m-[0-9a-f]{14}$/);
  });

  it("tells the two businesses apart", () => {
    expect(currentFingerprint("coffee_shop")).not.toBe(currentFingerprint("online_store"));
    expect(currentModel("coffee_shop")).toBe(coffeeShopModel);
    expect(currentModel("online_store")).toBe(onlineStoreModel);
  });
});

describe("finding the rules a run was played on", () => {
  const archive: ArchivedModel[] = [
    {
      business: "coffee_shop",
      hash: modelFingerprint(tweaked()),
      contentVersion: "0.0.0",
      model: tweaked(),
    },
  ];

  it("knows the rules in use now", () => {
    const found = resolveModel("coffee_shop", currentFingerprint("coffee_shop"), archive);
    expect(found).toEqual({ status: "current", model: coffeeShopModel });
  });

  it("finds an earlier release that was kept", () => {
    const found = resolveModel("coffee_shop", modelFingerprint(tweaked()), archive);
    expect(found.status).toBe("archived");
    expect(modelFingerprint(found.model!)).toBe(modelFingerprint(tweaked()));
  });

  it("treats a run from before runs were stamped as played on the rules in use", () => {
    expect(resolveModel("coffee_shop", undefined, archive)).toEqual({
      status: "unpinned",
      model: coffeeShopModel,
    });
    expect(resolveModel("online_store", null, archive).status).toBe("unpinned");
  });

  it("says so when the rules are no longer kept, instead of guessing", () => {
    expect(resolveModel("coffee_shop", "m-00000000000000", archive)).toEqual({
      status: "unavailable",
      model: null,
    });
  });

  it("only finds a kept release for its own business", () => {
    expect(resolveModel("online_store", modelFingerprint(tweaked()), archive).status).toBe(
      "unavailable",
    );
    expect(businessOfFingerprint(modelFingerprint(tweaked()), archive)).toBe("coffee_shop");
    expect(businessOfFingerprint(currentFingerprint("online_store"))).toBe("online_store");
    expect(businessOfFingerprint("m-00000000000000", archive)).toBeNull();
  });

  it("replays an old run to exactly what it was, and the rules in use would not", () => {
    const original = played(tweaked());
    const pinned = resolveModel("coffee_shop", modelFingerprint(tweaked()), archive);
    const again = replayRun(original.record, pinned.model!);
    expect(again.finalState.cash).toBe(original.finalState.cash);
    expect(JSON.stringify(again.results)).toBe(JSON.stringify(original.results));
    // The point of keeping it: the rules in use give this run a different history.
    const underNewRules = replayRun(original.record, coffeeShopModel);
    expect(underNewRules.finalState.cash).not.toBe(original.finalState.cash);
  });
});

describe("the kept releases", () => {
  it("are what they say: each entry's model has the fingerprint written beside it", () => {
    for (const entry of archivedModels()) {
      expect(modelFingerprint(entry.model), `${entry.business} ${entry.hash}`).toBe(entry.hash);
    }
  });

  it("are valid models, each kept once", () => {
    const seen = new Set<string>();
    for (const entry of archivedModels()) {
      expect(validateModel(entry.model), entry.hash).toEqual([]);
      const key = `${entry.business}:${entry.hash}`;
      expect(seen.has(key), `${key} twice`).toBe(false);
      seen.add(key);
    }
  });

  it("each still run a whole game", () => {
    for (const entry of archivedModels()) {
      const location = Object.keys(entry.model.locations)[0] as string;
      const game = runGame({
        initial: { ...COFFEE, businessType: entry.business, locationId: location },
        seed: "kept",
        model: entry.model,
        maxPeriods: 4,
        policy: () => [],
      });
      expect(game.results.length).toBeGreaterThan(0);
    }
  });
});
