/**
 * Builds the balance report from Monte Carlo runs: outcome distributions, bankruptcy
 * rates, strategy dominance, what each bot chose, and (separately) whether any single
 * option of an event is the best choice every time.
 */
import type { BudgetOption } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type { ModelDefinition } from "@groundup/engine";
import { modelWithOnly } from "./coverage";
import { coffeeTarget } from "./target";
import type { BalanceTarget } from "./target";
import { scenarioKey, summarizeGame } from "./simulate";
import type { RunSummary } from "./simulate";
import { comparePaired, mean, median, quantile, share } from "./stats";

// ─── Types ─────────────────────────────────────────────────────────────────

export interface StrategySummary {
  strategy: string;
  runs: number;
  bankruptcyRate: number;
  meanScore: number;
  medianScore: number;
  p10Score: number;
  p90Score: number;
  meanFinalCash: number;
  meanMinCash: number;
  meanWait: number;
  /** Share of scenarios (same location, budget and seed) where this strategy scored highest. */
  bestShare: number;
}

export interface BudgetSummary {
  budget: string;
  runs: number;
  /** Share of all runs (every strategy pooled) that ended bankrupt. */
  bankruptcyRate: number;
  byStrategy: Record<string, number>;
}

export interface PairwiseRow {
  a: string;
  b: string;
  aWinShare: number;
  bWinShare: number;
  meanDiff: number;
}

export interface EventLocationResult {
  location: string;
  budget: string;
  bestOption: string;
  /** Share of seeds where the best option strictly beat every other option. */
  bestShare: number;
  /** Mean score of the best option minus the runner-up (cents). */
  advantage: number;
  meanScoreByOption: Record<string, number>;
}

export interface EventAnalysis {
  event: string;
  /** One result per location and budget. */
  cells: EventLocationResult[];
  /** How many different options are the best in at least one cell (1 means the event is "solved"). */
  distinctBest: number;
}

export interface BalanceReport {
  runs: number;
  seedsPerCombo: number;
  strategies: StrategySummary[];
  budgets: BudgetSummary[];
  pairwise: PairwiseRow[];
  /** (best mean score - worst mean score) among strategies, as a share of the median strategy's mean score. */
  decisionImpact: number;
  bestStrategy: string;
  worstStrategy: string;
  /** A strategy that beats every other in nearly every paired game, if any. */
  dominantStrategy: string | null;
  runaway: string[];
  /** Per strategy and event: how often each option was chosen. */
  optionChoices: Record<string, Record<string, Record<string, number>>>;
  events: EventAnalysis[];
}

export interface ReportOptions {
  /** Which business the runs are for. Default: the coffee shop. */
  target?: BalanceTarget;
  model?: ModelDefinition;
  /** Pair win share needed to call a strategy dominant. */
  dominanceWinShare?: number;
  /** Mean advantage needed (cents) to call a strategy dominant. */
  dominanceMinDiff?: number;
}

const NORMAL_BUDGET = 5_000_000;

// ─── Report from runs ──────────────────────────────────────────────────────

export function buildReport(
  runs: readonly RunSummary[],
  seedsPerCombo: number,
  options: ReportOptions = {},
): Omit<BalanceReport, "events"> {
  const target = options.target ?? coffeeTarget;
  const model = options.model ?? target.model;
  const winShare = options.dominanceWinShare ?? 0.85;
  const normalBudget = target.budgets.find((b) => b.id === "normal")?.startingCash ?? NORMAL_BUDGET;
  const minDiff = options.dominanceMinDiff ?? 0.02 * normalBudget;

  const strategyIds = [...new Set(runs.map((r) => r.strategy))];
  const budgetIds = [...new Set(runs.map((r) => r.budget))];

  // Which strategy scored highest in each scenario (ties go to nobody).
  const byScenario = new Map<string, RunSummary[]>();
  for (const r of runs) {
    const list = byScenario.get(scenarioKey(r)) ?? [];
    list.push(r);
    byScenario.set(scenarioKey(r), list);
  }
  const bestCounts = new Map<string, number>();
  for (const list of byScenario.values()) {
    const top = Math.max(...list.map((r) => r.score));
    const winners = list.filter((r) => r.score === top);
    if (winners.length === 1 && winners[0]) {
      bestCounts.set(winners[0].strategy, (bestCounts.get(winners[0].strategy) ?? 0) + 1);
    }
  }

  const strategies: StrategySummary[] = strategyIds.map((id) => {
    const own = runs.filter((r) => r.strategy === id);
    const scores = own.map((r) => r.score);
    return {
      strategy: id,
      runs: own.length,
      bankruptcyRate: share(own.filter((r) => r.status === "bankrupt").length, own.length),
      meanScore: mean(scores),
      medianScore: median(scores),
      p10Score: quantile(scores, 0.1),
      p90Score: quantile(scores, 0.9),
      meanFinalCash: mean(own.map((r) => r.finalCash)),
      meanMinCash: mean(own.map((r) => r.minCash)),
      meanWait: mean(own.map((r) => r.avgWait)),
      bestShare: share(bestCounts.get(id) ?? 0, byScenario.size),
    };
  });

  const budgets: BudgetSummary[] = budgetIds.map((id) => {
    const own = runs.filter((r) => r.budget === id);
    return {
      budget: id,
      runs: own.length,
      bankruptcyRate: share(own.filter((r) => r.status === "bankrupt").length, own.length),
      byStrategy: Object.fromEntries(
        strategyIds.map((s) => {
          const mine = own.filter((r) => r.strategy === s);
          return [s, share(mine.filter((r) => r.status === "bankrupt").length, mine.length)];
        }),
      ),
    };
  });

  const scoreMaps = new Map<string, Map<string, number>>(
    strategyIds.map((id) => [
      id,
      new Map(runs.filter((r) => r.strategy === id).map((r) => [scenarioKey(r), r.score])),
    ]),
  );

  const pairwise: PairwiseRow[] = [];
  for (const a of strategyIds) {
    for (const b of strategyIds) {
      if (a >= b) continue;
      const result = comparePaired(scoreMaps.get(a) ?? new Map(), scoreMaps.get(b) ?? new Map());
      pairwise.push({
        a,
        b,
        aWinShare: result.aWinShare,
        bWinShare: result.bWinShare,
        meanDiff: result.meanDiff,
      });
    }
  }

  const ranked = [...strategies].sort((x, y) => y.meanScore - x.meanScore);
  const best = ranked[0];
  const worst = ranked[ranked.length - 1];

  const beats = (a: string, b: string): boolean => {
    const row = pairwise.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a));
    if (!row) return false;
    return row.a === a
      ? row.aWinShare >= winShare && row.meanDiff >= minDiff
      : row.bWinShare >= winShare && -row.meanDiff >= minDiff;
  };
  const dominant =
    strategyIds.find((s) => strategyIds.every((t) => t === s || beats(s, t))) ?? null;

  const runaway: string[] = [];
  for (const r of runs) {
    const potential = model.locations[r.location]?.basePotentialCustomers ?? 0;
    const tag = `${r.strategy}/${r.location}/${r.budget}/#${r.seedIndex}`;
    if (!Number.isFinite(r.score) || !Number.isFinite(r.finalCash)) {
      runaway.push(`${tag}: non-finite outcome`);
    } else if (r.finalCash > 20 * r.startingCash) {
      runaway.push(`${tag}: final cash ${r.finalCash} exceeds 20x starting cash`);
    } else if (r.maxCustomers > 5 * potential) {
      runaway.push(
        `${tag}: ${r.maxCustomers} customers in a week exceeds 5x the location's potential`,
      );
    }
  }

  const optionChoices: BalanceReport["optionChoices"] = {};
  for (const r of runs) {
    const byEvent = (optionChoices[r.strategy] ??= {});
    for (const choice of r.choices) {
      const counts = (byEvent[choice.event] ??= {});
      counts[choice.option] = (counts[choice.option] ?? 0) + 1;
    }
  }

  return {
    runs: runs.length,
    seedsPerCombo,
    strategies,
    budgets,
    pairwise,
    decisionImpact:
      best && worst
        ? (best.meanScore - worst.meanScore) /
          Math.max(1, Math.abs(median(strategies.map((x) => x.meanScore))))
        : 0,
    bestStrategy: best?.strategy ?? "",
    worstStrategy: worst?.strategy ?? "",
    dominantStrategy: dominant,
    runaway,
    optionChoices,
  };
}

// ─── Per-event option analysis ─────────────────────────────────────────────

/**
 * For each event, forces it to occur and plays every option on identical luck. Reports
 * whether one option is the clear winner in every location (a "solved" decision).
 */
export function analyzeEvents(args: {
  target?: BalanceTarget;
  model?: ModelDefinition;
  seeds: number;
  budgets?: readonly BudgetOption[];
  locations?: readonly string[];
}): EventAnalysis[] {
  const target = args.target ?? coffeeTarget;
  const model = args.model ?? target.model;
  const budgetList = args.budgets ?? target.budgets;
  const locations = args.locations ?? Object.keys(model.locations);

  return model.events.map((event) => {
    const isolated = modelWithOnly(model, event, event.guaranteedAt ?? 5);
    const cells: EventLocationResult[] = [];

    for (const location of locations) {
      for (const budget of budgetList) {
        const scores: Record<string, number[]> = Object.fromEntries(
          event.options.map((o) => [o.id, [] as number[]]),
        );
        for (let i = 0; i < args.seeds; i++) {
          const seed = `evt-${event.id}-${location}-${budget.id}-${i}`;
          for (const option of event.options) {
            const game = runGame({
              initial: target.initial(location, budget.startingCash),
              seed,
              model: isolated,
              policy: (state) =>
                state.activeEvents.map((e) => ({
                  eventInstanceId: e.instanceId,
                  optionId: option.id,
                })),
            });
            const summary = summarizeGame({
              game,
              strategy: option.id,
              location,
              budget,
              seedIndex: i,
            });
            scores[option.id]?.push(summary.score);
          }
        }

        const means = event.options.map((o) => ({ id: o.id, mean: mean(scores[o.id] ?? []) }));
        means.sort((x, y) => y.mean - x.mean);
        const best = means[0];
        const runnerUp = means[1];
        if (!best) throw new Error(`event ${event.id} has no options`);

        let wins = 0;
        for (let i = 0; i < args.seeds; i++) {
          const bestScore = scores[best.id]?.[i] ?? Number.NEGATIVE_INFINITY;
          const beatsAll = event.options.every(
            (o) => o.id === best.id || bestScore > (scores[o.id]?.[i] ?? Number.POSITIVE_INFINITY),
          );
          if (beatsAll) wins++;
        }
        cells.push({
          location,
          budget: budget.id,
          bestOption: best.id,
          bestShare: share(wins, args.seeds),
          advantage: best.mean - (runnerUp?.mean ?? best.mean),
          meanScoreByOption: Object.fromEntries(means.map((m) => [m.id, m.mean])),
        });
      }
    }
    return {
      event: event.id,
      cells,
      distinctBest: new Set(cells.map((c) => c.bestOption)).size,
    };
  });
}

// ─── Text report ───────────────────────────────────────────────────────────

const usd = (cents: number): string =>
  `${cents < 0 ? "-" : ""}$${Math.abs(Math.round(cents / 100)).toLocaleString("en-US")}`;
const pct = (x: number): string => `${(x * 100).toFixed(0)}%`;

export function formatReport(report: BalanceReport): string {
  const lines: string[] = [];
  lines.push(`Balance report: ${report.runs} games (${report.seedsPerCombo} seeds per scenario)\n`);

  lines.push("Strategies (score = final cash + 12 weeks of run-rate profit)");
  lines.push(
    "strategy     mean score  median   p10      p90      final cash  min cash  wait  bankrupt  best in",
  );
  for (const s of [...report.strategies].sort((a, b) => b.meanScore - a.meanScore)) {
    lines.push(
      [
        s.strategy.padEnd(12),
        usd(s.meanScore).padStart(10),
        usd(s.medianScore).padStart(8),
        usd(s.p10Score).padStart(8),
        usd(s.p90Score).padStart(8),
        usd(s.meanFinalCash).padStart(11),
        usd(s.meanMinCash).padStart(9),
        s.meanWait.toFixed(1).padStart(5),
        pct(s.bankruptcyRate).padStart(8),
        pct(s.bestShare).padStart(8),
      ].join(" "),
    );
  }

  lines.push("\nBankruptcy by budget (all strategies pooled)");
  for (const b of report.budgets) {
    const per = Object.entries(b.byStrategy)
      .map(([id, rate]) => `${id} ${pct(rate)}`)
      .join(", ");
    lines.push(`  ${b.budget.padEnd(7)} ${pct(b.bankruptcyRate).padStart(4)}   (${per})`);
  }

  lines.push(
    `\nDecision impact: best (${report.bestStrategy}) minus worst (${report.worstStrategy}) = ${pct(report.decisionImpact)} of the typical (median) strategy's score`,
  );
  lines.push(`Dominant strategy: ${report.dominantStrategy ?? "none"}`);
  lines.push(`Runaway outcomes: ${report.runaway.length}`);

  lines.push("\nStrategy head-to-head (paired games; share of games each wins, mean score gap)");
  for (const p of report.pairwise) {
    lines.push(
      `  ${p.a.padEnd(10)} vs ${p.b.padEnd(10)}  ${pct(p.aWinShare).padStart(4)} / ${pct(p.bWinShare).padStart(4)}   ${usd(p.meanDiff).padStart(8)}`,
    );
  }

  if (report.events.length > 0) {
    lines.push(
      "\nEvents: best option by location at the Normal budget (share of seeds it wins outright, margin over runner-up)",
    );
    for (const e of report.events) {
      const normal = e.cells.filter((c) => c.budget === "normal");
      const cells = normal
        .map(
          (l) =>
            `${l.location.slice(0, 4)}: ${l.bestOption} ${pct(l.bestShare)} ${usd(l.advantage)}`,
        )
        .join("   ");
      lines.push(
        `  ${e.event.padEnd(24)} ${cells}   [${e.distinctBest} distinct best across all budgets]`,
      );
    }
  }
  return lines.join("\n");
}
