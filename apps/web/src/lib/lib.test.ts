import { describe, expect, it } from "vitest";
import { coffeeShopEvents, coffeeShopModel, strings } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type { Effect } from "@groundup/engine";
import { contrastRatio, parseHex, relativeLuminance } from "./contrast";
import { cx } from "./cx";
import { formatMoney, formatPercent, formatSigned } from "./format";
import { tradeoffDirection } from "./tradeoff";
import { driverRows, effectUnit, summarizeEffect } from "./traceAdapter";

describe("cx", () => {
  it("joins truthy class names only", () => {
    expect(cx("a", false, null, undefined, "b")).toBe("a b");
    expect(cx()).toBe("");
  });
});

describe("format", () => {
  it("formats cents as dollars, full or compact", () => {
    expect(formatMoney(123_456)).toBe("$1,235");
    expect(formatMoney(2_280_000, { compact: true })).toBe("$22.8k");
    expect(formatMoney(3_842_000, { compact: true })).toBe("$38.4k");
    expect(formatMoney(500_000, { compact: true })).toBe("$5,000");
  });

  it("uses a real minus sign and explicit plus signs", () => {
    expect(formatMoney(-78_000)).toBe("−$780");
    expect(formatMoney(-78_000, { signed: true })).toBe("−$780");
    expect(formatMoney(78_000, { signed: true })).toBe("+$780");
    expect(formatMoney(0, { signed: true })).toBe("$0");
  });

  it("formats percentages and signed numbers", () => {
    expect(formatPercent(0.123)).toBe("12%");
    expect(formatPercent(-0.038, { signed: true, digits: 1 })).toBe("−3.8%");
    expect(formatSigned(-9.64)).toBe("−9.6");
    expect(formatSigned(1)).toBe("+1.0");
  });
});

describe("contrast", () => {
  it("matches the WCAG reference values", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(relativeLuminance("#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 1);
  });

  it("is symmetric and parses short hex", () => {
    expect(contrastRatio("#123456", "#fedcba")).toBeCloseTo(
      contrastRatio("#fedcba", "#123456"),
      10,
    );
    expect(parseHex("#fff")).toEqual([255, 255, 255]);
    expect(() => parseHex("blue")).toThrow(/Not a hex colour/);
  });
});

describe("tradeoffDirection", () => {
  it("reads direction from the tag name", () => {
    expect(tradeoffDirection("margin_up")).toBe("up");
    expect(tradeoffDirection("profit_down")).toBe("down");
    expect(tradeoffDirection("demand_risk")).toBe("risk");
    expect(tradeoffDirection("quality_risk")).toBe("risk");
    expect(tradeoffDirection("labor_cost_up_small")).toBe("up");
    expect(tradeoffDirection("cost_down_later")).toBe("down");
    expect(tradeoffDirection("cash_now")).toBe("none");
  });

  it("does not treat 'tied up' as a rise", () => {
    expect(tradeoffDirection("cash_tied_up")).toBe("none");
    expect(tradeoffDirection("less_cash_tied_up")).toBe("none");
    expect(tradeoffDirection("cash_tied_up_small")).toBe("none");
  });

  it("gives every tag used by the real events a direction and a display string", () => {
    const tags = new Set(coffeeShopEvents.flatMap((e) => e.options.flatMap((o) => o.tradeoffs)));
    expect(tags.size).toBeGreaterThan(50);
    for (const tag of tags) {
      expect(["up", "down", "risk", "none"]).toContain(tradeoffDirection(tag));
      expect(strings[`tradeoff.${tag}`], `no text for ${tag}`).toBeTruthy();
    }
  });
});

// ─── Trace adapter, on real engine output ──────────────────────────────────

function playedEffects(seed: string, metric: Effect["metric"]): Effect[] {
  const game = runGame({
    initial: {
      businessName: "Test",
      businessType: "coffee_shop",
      locationId: "downtown",
      startingCash: 5_000_000,
      startDate: "2026-01-05",
    },
    seed,
    model: coffeeShopModel,
    policy: (state) =>
      state.activeEvents.map((event) => {
        const def = coffeeShopModel.events.find((e) => e.id === event.definitionId);
        return {
          eventInstanceId: event.instanceId,
          optionId:
            event.definitionId === "supplier_price_increase"
              ? "raise_price"
              : (def?.defaultOptionId ?? ""),
        };
      }),
  });
  return game.results.flatMap((r) => r.trace.effects.filter((e) => e.metric === metric));
}

describe("trace adapter", () => {
  const customers = playedEffects("adapter-1", "customers");
  const profit = playedEffects("adapter-1", "profit");
  const cash = playedEffects("adapter-1", "cash");
  const reputation = playedEffects("adapter-1", "reputation");

  it("chooses a unit that suits each metric", () => {
    expect(effectUnit(customers[3] as Effect)).toBe("pts");
    expect(effectUnit(customers[0] as Effect)).toBe("count"); // opening week: nothing to compare to
    expect(effectUnit(profit[3] as Effect)).toBe("usd");
    expect(effectUnit(cash[3] as Effect)).toBe("usd");
    expect(effectUnit(reputation[3] as Effect)).toBe("pts");
  });

  it("lists drivers largest first, in display units, with real wording", () => {
    for (const effect of customers.slice(1)) {
      const rows = driverRows(effect);
      const sizes = rows.map((r) => Math.abs(r.value));
      expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
      for (const row of rows) {
        expect(row.label.length).toBeGreaterThan(0);
        // A raw key leaking through would mean content has no text for it.
        expect(row.label.startsWith("note.")).toBe(false);
        expect(row.label).not.toMatch(/^[a-z_]+\.[a-z_]+$/);
      }
    }
  });

  it("converts customer drivers to points of last week's customers", () => {
    const effect = customers[3] as Effect;
    const rows = driverRows(effect);
    const total = rows.reduce((acc, r) => acc + r.value, 0);
    // Rows below the visibility cutoff are dropped, so allow a small gap.
    expect(total).toBeCloseTo((effect.delta / effect.before) * 100, 0);
  });

  it("converts money drivers from cents to dollars", () => {
    const effect = profit[3] as Effect;
    const rows = driverRows(effect);
    const total = rows.reduce((acc, r) => acc + r.value, 0);
    expect(total).toBeCloseTo(effect.delta / 100, 0);
  });

  it("attaches an explain link where a concept applies", () => {
    const withPrice = customers
      .flatMap((e) => driverRows(e))
      .find((r) => r.label === "Your prices");
    expect(withPrice?.conceptId).toBe("price_vs_demand");
  });

  it("merges drivers that share a label", () => {
    for (const effect of profit) {
      const labels = driverRows(effect).map((r) => r.label);
      expect(new Set(labels).size).toBe(labels.length);
    }
  });

  it("summarizes an effect in one plain sentence with its biggest driver", () => {
    const sentence = summarizeEffect(customers[3] as Effect);
    expect(sentence).toMatch(/^Customers (rose|fell) \d+%\./);
    expect(sentence).toContain("Biggest driver:");
    expect(summarizeEffect(profit[3] as Effect)).toMatch(/^Profit (rose|fell) \$[\d,]+\./);
    expect(summarizeEffect(reputation[3] as Effect)).toMatch(
      /^Reputation (rose|fell|was unchanged)/,
    );
  });

  it("reports an unchanged metric plainly", () => {
    const flat: Effect = { metric: "profit", before: 100, after: 100, delta: 0, drivers: [] };
    expect(summarizeEffect(flat)).toBe("Profit was unchanged.");
  });

  it("never produces a label that is a raw key, across many games", () => {
    for (let i = 0; i < 12; i++) {
      for (const metric of [
        "customers",
        "revenue",
        "profit",
        "cash",
        "awareness",
        "reputation",
        "loyalty",
        "morale",
      ] as const) {
        for (const effect of playedEffects(`labels-${i}`, metric)) {
          for (const row of driverRows(effect)) {
            expect(row.label).not.toMatch(/^[a-z_]+\.[a-z_]+$/);
          }
        }
      }
    }
  });
});
