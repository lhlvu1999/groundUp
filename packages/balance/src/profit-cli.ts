import { GOAL_COST_COVERAGE } from "@groundup/content";
import type { ModelDefinition } from "@groundup/engine";
import { breakEvenCoverage } from "@groundup/metrics";
import { pathRows, playerKinds } from "./profit";
import { median } from "./stats";
import { seedFor } from "./simulate";
import { targetFor } from "./target";

/**
 * pnpm balance:profit [--business online_store] [--seeds 30] [--oracle] [--budget normal] [--summary]
 *                     [--goal-coverage 80] [--set start.awareness=12 ...]
 *
 * How close each kind of player gets to break-even sales by the end of the run (the player's
 * goal), and whether they ever turn a profit. --set tries a changed model parameter (a dotted
 * path under the model's params); nothing is saved.
 */
const args = process.argv.slice(2);
const flag = (name: string, fallback: string): string => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? fallback) : fallback;
};
const target = targetFor(flag("--business", "coffee_shop"));
const seeds = Number(flag("--seeds", "30"));
const oracle = args.includes("--oracle");
const budgetIds = args.includes("--budget") ? [flag("--budget", "normal")] : undefined;
const goalCoverage = Number(flag("--goal-coverage", String(GOAL_COST_COVERAGE * 100))) / 100;

function variant(): ModelDefinition {
  const model = structuredClone(target.model);
  for (let i = 0; i < args.length; i++) {
    if (args[i] !== "--set") continue;
    const [path, value] = (args[i + 1] ?? "").split("=");
    const keys = (path ?? "").split(".");
    let node = model.params as unknown as Record<string, unknown>;
    for (const key of keys.slice(0, -1)) node = node[key] as Record<string, unknown>;
    const last = keys[keys.length - 1] as string;
    if (typeof node[last] !== "number")
      throw new Error(`${path} is not a number in the parameters`);
    node[last] = Number(value);
  }
  return model;
}
const model = variant();
const changed = args.filter((_a, i) => args[i - 1] === "--set");
const money = (cents: number) =>
  `${cents < 0 ? "-" : ""}$${Math.abs(Math.round(cents / 100)).toLocaleString("en-US")}`;
const pct = (x: number) => `${Math.round(x * 100)}%`;

console.log(
  `${target.label}. Goal paths: ${seeds} games per player, location and budget. Goal: sales at ${pct(goalCoverage)} of break-even sales by week 12.\n`,
);
if (changed.length) console.log(`Changed: ${changed.join(", ")}\n`);
const rows = pathRows({
  target,
  seeds,
  oracle,
  model,
  goalCoverage,
  ...(budgetIds ? { budgetIds } : {}),
});

if (args.includes("--summary")) {
  // One line per group: what a typical novice bot and the best possible player get.
  const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  type Row = (typeof rows)[number];
  const bots = (b: string) => rows.filter((r) => r.player !== "oracle" && r.budget === b);
  const best = (b: string) => rows.filter((r) => r.player === "oracle" && r.budget === b);
  const share = (set: Row[], target: number) => {
    const all = set.flatMap((r) => r.coverages);
    return all.length ? all.filter((c) => c >= target).length / all.length : 0;
  };
  const line = (label: string, set: Row[]) =>
    [
      label.padEnd(22),
      `median coverage ${pct(mean(set.map((r) => r.medianCoverage))).padStart(4)}`,
      `reach ${[0.6, 0.7, 0.8, 0.9, 1].map((t) => `${pct(t)}: ${pct(share(set, t)).padStart(4)}`).join("  ")}`,
      `profit at end ${pct(mean(set.map((r) => r.profitableAtEnd))).padStart(4)}`,
      `out of cash ${pct(mean(set.map((r) => r.bankrupt))).padStart(4)}`,
    ].join("  ");
  console.log(line("typical bot, Normal", bots("normal")));
  console.log(line("typical bot, Hard", bots("hard")));
  if (oracle) {
    console.log(line("best play, Normal", best("normal")));
    console.log(line("best play, Hard", best("hard")));
  }
  process.exit(0);
}

const header = [
  "player",
  "location",
  "budget",
  "coverage (median)",
  "reach goal",
  "ever profit",
  "first profit wk",
  "profit at end",
  "median wk profit",
  "out of cash",
];
const body = rows.map((r) => [
  r.player,
  r.location,
  r.budget,
  pct(r.medianCoverage),
  pct(r.reachedGoal),
  pct(r.everProfitable),
  r.medianFirstProfitWeek === null ? "-" : String(r.medianFirstProfitWeek),
  pct(r.profitableAtEnd),
  money(r.medianRunRate),
  pct(r.bankrupt),
]);
const widths = header.map((h, i) =>
  Math.max(h.length, ...body.map((b) => (b[i] as string).length)),
);
const fmt = (cells: string[]) =>
  cells
    .map((c, i) => c.padEnd(widths[i] as number))
    .join("  ")
    .trimEnd();
console.log(fmt(header));
for (const line of body) console.log(fmt(line));

// Coverage week by week (median), for the plainest and the best player at the Normal budget.
const normal = target.budgets.find((b) => b.id === "normal")!;
console.log("\nMedian coverage by week (Normal budget; sales as a share of break-even sales):");
const kinds = playerKinds({ oracle, target, model }).filter(
  (k) => k.id === "do_nothing" || k.id === "oracle",
);
for (const location of Object.keys(model.locations)) {
  for (const kind of kinds) {
    const games = Array.from({ length: seeds }, (_, i) =>
      kind.play(
        target.initial(location, normal.startingCash),
        seedFor("goal", location, normal.id, i),
      ),
    );
    const weeks = Array.from({ length: 12 }, (_, w) => {
      // Coverage as of week w: the last four weeks up to and including it.
      const values = games.map((g) => {
        const upTo = g.results.slice(0, w + 1).map((r) => r.snapshot);
        return breakEvenCoverage(upTo) ?? 0;
      });
      return pct(median(values));
    });
    console.log(`  ${location.padEnd(12)} ${kind.id.padEnd(12)} ${weeks.join(" ")}`);
  }
}
