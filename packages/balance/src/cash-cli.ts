import { collectRuns, describe, score } from "./cashCalibration";
import { targetFor, targets } from "./target";

/**
 * pnpm balance:cash [--business coffee_shop|online_store] [--seeds 30] [--by strategy|budget|location]
 *
 * How well the "cash could run short" finding predicts bankruptcy in simulated runs: how many
 * bankruptcies it saw coming, and how many runs that stayed solvent were warned anyway.
 */
const args = process.argv.slice(2);
const flag = (name: string, fallback: string): string => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? fallback) : fallback;
};
const seeds = Number(flag("--seeds", "30"));
const by = flag("--by", "");
const chosen = args.includes("--business")
  ? [targetFor(flag("--business", "coffee_shop"))]
  : targets;

for (const target of chosen) {
  const runs = collectRuns({ target, seeds });
  console.log(describe(`${target.label} (all)`, score(runs)));
  if (by === "strategy" || by === "budget" || by === "location") {
    const groups = [...new Set(runs.map((r) => r[by]))];
    for (const group of groups) {
      console.log(
        "\n" +
          describe(`${target.label}, ${by} ${group}`, score(runs.filter((r) => r[by] === group))),
      );
    }
  }
  console.log("");
}
