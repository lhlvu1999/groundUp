import { mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { runTester } from "./driver";
import type { TesterBusiness, TesterResult } from "./driver";
import { PERSONAS } from "./personas";
import { renderTesterReport } from "./report";

/**
 * Synthetic first-time players, driving the real screens.
 *
 *   Always (part of `pnpm test`): one run per kind of tester. Every one must reach the end
 *   screen with nothing wrong on the way.
 *
 *   On request: `pnpm testers` plays many runs, prints a report, and can write each run as an
 *   export file. See apps/web/README or the playtest kit for the variables.
 */

const COUNT = Number(process.env.TESTERS ?? 0);

const BUSINESSES: TesterBusiness[] = ["coffee_shop", "online_store"];

/** TESTERS_BUSINESS=coffee_shop|online_store plays only that one; the default plays both. */
const CHOSEN: TesterBusiness[] = BUSINESSES.includes(process.env.TESTERS_BUSINESS as TesterBusiness)
  ? [process.env.TESTERS_BUSINESS as TesterBusiness]
  : BUSINESSES;

for (const business of BUSINESSES) {
  describe(`synthetic testers (one of each) on the ${business === "online_store" ? "online store" : "coffee shop"}`, () => {
    for (const persona of PERSONAS) {
      it(`${persona.id}: ${persona.habit}`, async () => {
        const result = await runTester(persona, "ci-1", { business });
        expect(result.problems, result.problems.join("\n")).toEqual([]);
        expect(["complete", "bankrupt"]).toContain(result.outcome);
        expect(result.export?.weeks.length).toBe(result.weeks);
        // The run is the business the tester asked for, with that business's own places.
        expect(result.business).toBe(business);
        const initial = (result.export?.record as { initial: { businessType: string } } | null)
          ?.initial;
        expect(initial?.businessType).toBe(business);
        // The curious ones open "How is this calculated?" and read it; nobody else needs to.
        if (persona.curious) expect(result.healthSheetsRead).toBeGreaterThan(0);
        if (persona.curious) expect(result.insightsRead).toBeGreaterThan(0);
        if (persona.rewinds > 0) {
          // Every rewind is in the activity log, and the run is marked as rewound.
          const rewound = result.export?.log.filter((e) => e.name === "rewound") ?? [];
          expect(rewound).toHaveLength(persona.rewinds);
          const record = result.export?.record as unknown as { decisions: unknown[] } | null;
          expect(record?.decisions.length).toBe(result.weeks);
        }
      }, 60_000);
    }
  });
}

describe.skipIf(COUNT <= 0)("synthetic testers (a large batch)", () => {
  it(
    `plays ${COUNT} runs`,
    async () => {
      const results: TesterResult[] = [];
      for (let i = 0; i < COUNT; i++) {
        const persona = PERSONAS[i % PERSONAS.length]!;
        // One full round of every tester per business, then the next round, alternating.
        const round = Math.floor(i / PERSONAS.length);
        const business = CHOSEN[round % CHOSEN.length]!;
        results.push(
          await runTester(persona, `batch-${Math.floor(round / CHOSEN.length)}`, {
            business,
            axe: round < CHOSEN.length * 2,
          }),
        );
      }
      const report = renderTesterReport(results);
      console.log(`\n${report}\n`);

      const out = process.env.TESTERS_OUT
        ? resolve(process.env.INIT_CWD ?? process.cwd(), process.env.TESTERS_OUT)
        : null;
      if (out) {
        mkdirSync(out, { recursive: true });
        for (const r of results) {
          if (r.export)
            writeFileSync(join(out, `${r.export.participant}.json`), JSON.stringify(r.export));
        }
        writeFileSync(join(out, "_report.txt"), report + "\n");
        console.log(`Wrote ${results.filter((r) => r.export).length} export files to ${out}`);
      }
      if (process.env.TESTERS_STRICT) {
        expect(results.flatMap((r) => r.problems)).toEqual([]);
      }
    },
    COUNT * 30_000,
  );
});
