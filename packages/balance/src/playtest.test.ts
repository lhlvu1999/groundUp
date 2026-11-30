import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { GOAL_COST_COVERAGE, coffeeShopModel, text } from "@groundup/content";
import { EXPORT_FORMAT, EXPORT_FORMAT_VERSION } from "@groundup/metrics";
import { describe, expect, it } from "vitest";
import { buildRealismPacket, describeEffect } from "./packet";
import { parseExports, parsePlaytestArgs } from "./playtest";

const good = JSON.stringify({
  format: EXPORT_FORMAT,
  formatVersion: EXPORT_FORMAT_VERSION,
  participant: "P01",
  weeks: [],
  decisions: [],
  log: [],
});

describe("parseExports", () => {
  it("keeps valid exports and reports the rest instead of stopping", () => {
    const { exports, problems } = parseExports([
      { name: "a.json", text: good },
      { name: "b.json", text: "{ nope" },
      { name: "c.json", text: JSON.stringify({ hello: 1 }) },
    ]);
    expect(exports).toHaveLength(1);
    expect(problems).toEqual(["b.json: not valid JSON", "c.json: not a Ground Up run export"]);
  });
});

describe("parsePlaytestArgs", () => {
  it("keeps the first path, with or without the json flag", () => {
    expect(parsePlaytestArgs(["exports"])).toEqual({ inputs: ["exports"] });
    expect(parsePlaytestArgs(["a.json", "b.json", "--json", "out.json"])).toEqual({
      inputs: ["a.json", "b.json"],
      jsonOut: "out.json",
    });
    expect(parsePlaytestArgs(["--json", "out.json", "a.json"])).toEqual({
      inputs: ["a.json"],
      jsonOut: "out.json",
    });
    expect(parsePlaytestArgs([])).toEqual({ inputs: [] });
  });
});

describe("realism packet", () => {
  const packet = buildRealismPacket(coffeeShopModel);

  it("puts the questions that matter most up front, with the model's own numbers", () => {
    const section = packet.slice(
      packet.indexOf("## The questions we most need answered"),
      packet.indexOf("## How a week works"),
    );
    expect(section.length).toBeGreaterThan(0);
    // The goal as players see it, from the one source of truth.
    expect(section).toContain(`${Math.round(GOAL_COST_COVERAGE * 100)}% of break-even`);
    // One row per place, and the cost figures asked about come from the parameters.
    for (const location of Object.values(coffeeShopModel.locations)) {
      expect(section).toContain(`| ${location.name} |`);
    }
    const p = coffeeShopModel.params;
    expect(section).toContain(`$${p.start.otherFixed / 100} a week`);
    expect(section).toContain(`$${(p.start.wage / 100).toFixed(2)} an hour`);
    // Seven numbered questions, which must not look like event headings.
    expect(section.match(/^\d\. \*\*/gm)).toHaveLength(7);
    expect(section).not.toMatch(/^### \d+\. /m);
  });

  it("covers every event and every option, in plain words", () => {
    for (const event of coffeeShopModel.events) {
      expect(packet).toContain(text(event.titleKey));
      for (const option of event.options) expect(packet).toContain(text(option.labelKey));
    }
    expect(packet.match(/^### \d+\. /gm)).toHaveLength(coffeeShopModel.events.length);
    const optionCount = coffeeShopModel.events.reduce((n, e) => n + e.options.length, 0);
    const optionRows = packet.split("\n").filter((l) => /^\| .* \| .* \| \s*\|$/.test(l));
    expect(optionRows).toHaveLength(optionCount);
  });

  it("describes effects without exposing internal ids", () => {
    expect(packet).not.toMatch(/ingredientCost|periodIndex|hoursPerEmployee/);
    expect(
      describeEffect({ kind: "stat", target: "price", mode: "multiply", value: 1.06, note: "x" }),
    ).toBe("price x1.06");
    expect(
      describeEffect({
        kind: "stat",
        target: "morale",
        mode: "add",
        value: { min: -5, max: -3 },
        note: "x",
        delay: 2,
      }),
    ).toBe("staff morale -5 to -3 (starts 2 weeks later)");
    expect(describeEffect({ kind: "expense", amount: 20_000, note: "x" })).toBe("a cost of $200");
  });

  it("is not out of date: the committed file matches the model (run `pnpm playtest:packet`)", () => {
    const file = readFileSync(resolve(__dirname, "../../../playtest/REALISM_PACKET.md"), "utf8");
    expect(file).toBe(packet);
  });
});
