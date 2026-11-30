/**
 * Headless runner: plays a full game with the real content and prints a weekly table.
 *
 *   pnpm --filter @groundup/balance headless [location] [startingCash] [seed]
 *
 * This is the STAGE0_PLAN.md M1 "done" check: a full game with a causal trace for every
 * metric change, replayable from its stored inputs.
 */
import { pathToFileURL } from "node:url";
import { coffeeShopModel } from "@groundup/content";
import { defaultOptionPolicy, deferAllPolicy, replayRun, runGame } from "@groundup/engine";
import type { GameOutput, InitialConditions, Policy } from "@groundup/engine";

export function headlessInitial(locationId: string, startingCash: number): InitialConditions {
  return {
    businessName: "Northstar Coffee",
    businessType: "coffee_shop",
    locationId,
    startingCash,
    startDate: "2026-01-05",
  };
}

export function playHeadless(args: {
  locationId: string;
  startingCash: number;
  seed: string;
  policy?: Policy;
}): GameOutput {
  return runGame({
    initial: headlessInitial(args.locationId, args.startingCash),
    seed: args.seed,
    model: coffeeShopModel,
    policy: args.policy ?? defaultOptionPolicy(coffeeShopModel),
  });
}

const dollars = (cents: number | undefined): string =>
  `${((cents ?? 0) / 100).toLocaleString("en-US", { maximumFractionDigits: 0 })}`.padStart(8);

export function formatTable(game: GameOutput): string {
  const lines = [
    "week   customers    revenue     profit       cash  wait  top driver of customers",
  ];
  for (const r of game.results) {
    const m = r.snapshot.metrics;
    const customers = r.trace.effects.find((e) => e.metric === "customers");
    const top = customers?.drivers[0];
    const driver = top
      ? `${top.note} (${top.contribution >= 0 ? "+" : ""}${top.contribution.toFixed(0)})`
      : "-";
    lines.push(
      `${r.period.id}  ${String(m.customers).padStart(9)}  ${dollars(m.revenue)}  ${dollars(m.profit)}  ${dollars(m.cash)}  ${String(m.waitMinutes).padStart(4)}  ${driver}`,
    );
  }
  lines.push(`status: ${game.finalState.status}, weeks played: ${game.results.length}`);
  return lines.join("\n");
}

/** Runs only when executed directly (not when imported by tests). */
const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  const [location = "downtown", cash = "5000000", seed = "headless-1"] = process.argv.slice(2);
  const game = playHeadless({ locationId: location, startingCash: Number(cash), seed });
  console.log(`${location}, starting cash ${dollars(Number(cash))}, seed "${seed}"\n`);
  console.log(formatTable(game));

  const replayed = replayRun(game.record, coffeeShopModel);
  const same = JSON.stringify(replayed.finalState) === JSON.stringify(game.finalState);
  console.log(`\nreplay from stored inputs identical: ${same}`);
  console.log(
    `do-nothing (defer all) status: ${playHeadless({ locationId: location, startingCash: Number(cash), seed, policy: deferAllPolicy }).finalState.status}`,
  );
}
