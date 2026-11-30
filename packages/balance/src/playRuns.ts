import { runGame } from "@groundup/engine";
import type { MetricSnapshot } from "@groundup/engine";
import { strategies } from "./strategies";
import { seedFor } from "./simulate";
import type { BalanceTarget } from "./target";

/** One simulated run: who played what, how it ended, and the weekly figures. */
export interface PlayedRun {
  business: string;
  strategy: string;
  location: string;
  budget: string;
  seedIndex: number;
  bankrupt: boolean;
  snapshots: MetricSnapshot[];
}

/**
 * Plays every bot in every location and budget of a business, `seeds` times each, with the same
 * seeds every time (so a result can be reproduced and two versions of a rule compared on the same
 * luck). The bots never see what the findings say.
 */
export function playRuns(args: {
  target: BalanceTarget;
  seeds: number;
  prefix?: string;
}): PlayedRun[] {
  const { target, seeds } = args;
  const prefix = args.prefix ?? "cash";
  const runs: PlayedRun[] = [];
  for (const location of Object.keys(target.model.locations)) {
    for (const budget of target.budgets) {
      for (let i = 0; i < seeds; i++) {
        const seed = seedFor(prefix, location, budget.id, i);
        for (const strategy of strategies) {
          const game = runGame({
            initial: target.initial(location, budget.startingCash),
            seed,
            model: target.model,
            policy: (state) =>
              strategy.choose(state, { model: target.model, seed, moneyScale: target.moneyScale }),
          });
          runs.push({
            business: target.id,
            strategy: strategy.id,
            location,
            budget: budget.id,
            seedIndex: i,
            bankrupt: game.finalState.status === "bankrupt",
            snapshots: game.results.map((r) => r.snapshot),
          });
        }
      }
    }
  }
  return runs;
}
