import { TRACE_NOTE_KEYS } from "@groundup/engine";
import type { EffectDefinition } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import {
  budgets,
  coffeeShopEvents,
  coffeeShopModel,
  coffeeShopParams,
  CONTENT_VERSION,
  conceptIds,
  conceptText,
  dominates,
  estimateImpact,
  metaFor,
  noteConcepts,
  renderTemplate,
  strings,
  text,
  validateEvent,
  validateModel,
} from "./index";

/** All dotted paths of numeric leaves in the parameter object (excluding meta and version). */
function numericLeafPaths(value: unknown, prefix = ""): string[] {
  if (typeof value === "number") return [prefix];
  if (Array.isArray(value)) return [prefix];
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, child]) => {
      if (!prefix && (key === "meta" || key === "version")) return [];
      return numericLeafPaths(child, prefix ? `${prefix}.${key}` : key);
    });
  }
  return [];
}

const effectsOf = (event: (typeof coffeeShopEvents)[number]): EffectDefinition[] => [
  ...(event.onRaise ?? []),
  ...event.options.flatMap((o) => o.effects),
];

describe("parameters and locations", () => {
  it("exposes a semver content version", () => {
    expect(CONTENT_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it("records a source and confidence for every numeric parameter", () => {
    const paths = numericLeafPaths(coffeeShopParams);
    expect(paths.length).toBeGreaterThan(40);
    expect(paths.filter((path) => !metaFor(coffeeShopParams, path))).toEqual([]);
  });

  it("splits the other fixed costs into named lines that add up to the one number the engine uses", () => {
    const lines = coffeeShopParams.otherFixedLines ?? [];
    expect(lines.length).toBeGreaterThanOrEqual(5);
    expect(lines.reduce((acc, line) => acc + line.cents, 0)).toBe(
      coffeeShopParams.start.otherFixed,
    );
    for (const line of lines) expect(text(`fixedline.${line.id}`)).not.toBe(`fixedline.${line.id}`);
    expect(validateModel(coffeeShopModel)).toEqual([]);
  });

  it("refuses lines that no longer add up, repeat an id, or are not whole positive cents", () => {
    const broken = (otherFixedLines: { id: string; cents: number }[]) =>
      validateModel({
        ...coffeeShopModel,
        params: { ...coffeeShopParams, otherFixedLines },
      });
    const [first, ...rest] = coffeeShopParams.otherFixedLines ?? [];
    if (!first) throw new Error("expected lines");
    expect(broken([{ ...first, cents: first.cents + 100 }, ...rest]).join()).toContain("add up to");
    expect(broken([first, { ...first }, ...rest.slice(1)]).join()).toContain("duplicate id");
    expect(broken([{ ...first, cents: 0 }, ...rest]).join()).toContain("positive whole cents");
  });

  it("charges card fees on every sale, and has no shipping or online-store costs", () => {
    expect(coffeeShopParams.cardFees).toEqual({ rate: 0.026, fixed: 15 });
    expect(coffeeShopParams.orderCosts).toBeUndefined();
  });

  it("offers the three starting locations and three budgets from the UX spec", () => {
    expect(Object.keys(coffeeShopModel.locations).sort()).toEqual([
      "downtown",
      "residential",
      "university",
    ]);
    expect(budgets.map((b) => b.startingCash)).toEqual([2_500_000, 5_000_000, 10_000_000]);
  });
});

describe("the ten events", () => {
  it("has exactly ten events with unique ids, in the planned set", () => {
    expect(coffeeShopEvents.map((e) => e.id)).toEqual([
      "supplier_price_increase",
      "saturday_rush",
      "barista_raise",
      "competitor_promo",
      "catering_order",
      "espresso_breakdown",
      "cold_snap",
      "viral_review",
      "slow_week_payroll",
      "loyalty_program",
    ]);
  });

  it("passes structural validation and the dominance lint", () => {
    expect(validateModel(coffeeShopModel)).toEqual([]);
  });

  it("gives every event three or four options", () => {
    for (const event of coffeeShopEvents) {
      expect(event.options.length).toBeGreaterThanOrEqual(3);
      expect(event.options.length).toBeLessThanOrEqual(4);
    }
  });

  it("guarantees the core teaching events at their planned weeks", () => {
    const guaranteed = Object.fromEntries(
      coffeeShopEvents
        .filter((e) => e.guaranteedAt !== undefined)
        .map((e) => [e.id, e.guaranteedAt]),
    );
    expect(guaranteed).toEqual({
      supplier_price_increase: 2,
      catering_order: 4,
      saturday_rush: 7,
      slow_week_payroll: 9,
    });
  });

  it("makes profit and cash diverge in the catering order (profit now, cash later)", () => {
    const order = coffeeShopEvents.find((e) => e.id === "catering_order");
    const full = order?.options.find((o) => o.id === "accept_full");
    const sale = full?.effects.find((e) => e.kind === "sale");
    expect(sale && sale.kind === "sale" ? sale.cashDelay : 0).toBeGreaterThan(0);
  });
});

describe("validation and lint", () => {
  const [first] = coffeeShopEvents;
  if (!first) throw new Error("expected an event");

  it("reports structural problems", () => {
    const broken = { ...first, defaultOptionId: "missing", options: first.options.slice(0, 1) };
    const problems = validateEvent(broken);
    expect(problems.some((p) => p.includes("defaultOptionId"))).toBe(true);
    expect(problems.some((p) => p.includes("at least two options"))).toBe(true);
  });

  it("reports an event that can never be raised", () => {
    const dead = { ...first, guaranteedAt: undefined, baseProbability: 0 };
    expect(validateEvent(dead).some((p) => p.includes("can never be raised"))).toBe(true);
  });

  it("flags a free-lunch option that beats doing nothing on every dimension", () => {
    const rigged = {
      ...first,
      defaultOptionId: "nothing",
      options: [
        { id: "nothing", labelKey: "x", tradeoffs: [], effects: [] },
        {
          id: "free_money",
          labelKey: "x",
          tradeoffs: ["profit_up"],
          effects: [{ kind: "cash" as const, amount: 100_000, note: "free" }],
        },
      ],
    };
    const problems = validateEvent(rigged, coffeeShopParams);
    expect(problems.some((p) => p.includes('"free_money" dominates "nothing"'))).toBe(true);
  });

  it("treats an upfront-cost versus ongoing-cost choice as a real trade-off", () => {
    const repair = coffeeShopEvents.find((e) => e.id === "espresso_breakdown");
    const [a, b] = ["repair_now", "rent_machine"].map((id) => {
      const option = repair?.options.find((o) => o.id === id);
      if (!option) throw new Error("missing option");
      return estimateImpact(option.effects, coffeeShopParams);
    });
    if (!a || !b) throw new Error("missing impact");
    expect(dominates(a, b)).toBe(false);
    expect(dominates(b, a)).toBe(false);
  });
});

describe("display text", () => {
  it("has text for every key the events reference", () => {
    const missing = new Set<string>();
    const need = (key: string) => {
      if (strings[key] === undefined) missing.add(key);
    };
    for (const event of coffeeShopEvents) {
      need(event.titleKey);
      need(event.summaryKey);
      for (const option of event.options) {
        need(option.labelKey);
        for (const tag of option.tradeoffs) need(`tradeoff.${tag}`);
      }
      for (const effect of effectsOf(event)) need(`note.${effect.note}`);
    }
    expect([...missing].sort()).toEqual([]);
  });

  it("has text for every driver note the engine can emit", () => {
    const missing = TRACE_NOTE_KEYS.filter((key) => strings[`note.${key}`] === undefined);
    expect(missing).toEqual([]);
  });

  it("has all three reading levels for every concept, and links notes only to real concepts", () => {
    for (const id of conceptIds) {
      for (const part of ["title", "beginner", "manager", "expert"]) {
        expect(strings[`concept.${id}.${part}`]).toBeTruthy();
      }
    }
    for (const [note, concept] of Object.entries(noteConcepts)) {
      expect(conceptIds as readonly string[]).toContain(concept);
      expect(TRACE_NOTE_KEYS.includes(note) || strings[`note.${note}`] !== undefined).toBe(true);
    }
  });

  it("contains no unused or orphaned option, event, or tag strings", () => {
    const used = new Set<string>();
    for (const event of coffeeShopEvents) {
      used.add(event.titleKey);
      used.add(event.summaryKey);
      for (const option of event.options) {
        used.add(option.labelKey);
        option.tradeoffs.forEach((t) => used.add(`tradeoff.${t}`));
      }
    }
    const orphans = Object.keys(strings).filter(
      (k) => /^(event|option|tradeoff)\./.test(k) && !used.has(k),
    );
    expect(orphans).toEqual([]);
  });

  it("renders placeholders and leaves unknown ones visible", () => {
    expect(renderTemplate("Margin {a} vs {b}", { a: "31%" })).toBe("Margin 31% vs {b}");
    expect(conceptText("gross_margin", "manager", { value: "31%", previous: "36%" })).toBe(
      "Gross margin: 31%, compared with 36% before.",
    );
    expect(text("does.not.exist")).toBe("does.not.exist");
  });
});
