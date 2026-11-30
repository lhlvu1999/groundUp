import { describeSurvey, survey } from "./findingsSurvey";
import { playRuns } from "./playRuns";
import { targetFor, targets } from "./target";

/**
 * pnpm balance:findings [--business coffee_shop|online_store] [--seeds 20] [--by budget|strategy|location]
 *
 * How often each finding shows across simulated runs: in how many runs, from which week, for how
 * long, and how often at its highest level.
 */
const args = process.argv.slice(2);
const flag = (name: string, fallback: string): string => {
  const i = args.indexOf(name);
  return i >= 0 ? (args[i + 1] ?? fallback) : fallback;
};
const seeds = Number(flag("--seeds", "20"));
const by = flag("--by", "");
const chosen = args.includes("--business")
  ? [targetFor(flag("--business", "coffee_shop"))]
  : targets;

for (const target of chosen) {
  const runs = playRuns({ target, seeds });
  console.log(describeSurvey(target.label, survey(runs)));
  if (by === "budget" || by === "strategy" || by === "location") {
    for (const group of [...new Set(runs.map((r) => r[by]))]) {
      console.log(
        "\n" +
          describeSurvey(
            `${target.label}, ${by} ${group}`,
            survey(runs.filter((r) => r[by] === group)),
          ),
      );
    }
  }
  console.log("");
}
