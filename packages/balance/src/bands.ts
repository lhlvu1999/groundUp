/**
 * Pass/fail rules for the balance report (ENGINE_SPEC.md §9.3). The numbers are targets
 * chosen by design, not facts about the world: change them deliberately, in this file,
 * with a note in the plan.
 */
import type { BalanceReport } from "./report";

export interface Bands {
  /** Allowed bankruptcy share per budget, all strategies pooled: [min, max]. */
  bankruptcy: Record<"easy" | "normal" | "hard", readonly [number, number]>;
  /**
   * Minimum gap between the best and worst strategy's mean score, as a share of the median
   * strategy's mean score. Below this, decisions do not matter enough to teach anything.
   */
  decisionImpactMin: number;
  /** A strategy is "dominant" if it beats all others in this share of paired games... */
  dominanceWinShare: number;
  /** ...by at least this mean score margin (cents). */
  dominanceMinDiff: number;
  /** No single strategy may score highest in more than this share of scenarios. */
  maxBestShare: number;
  /**
   * Acting boldly must not be systematically worse than doing nothing: each active
   * archetype (cheap, growth, balanced) must beat the do-nothing baseline in at least this
   * share of paired games.
   */
  actingMinWinShare: number;
  /** An event is "solved" if the same option wins at least this share of seeds in every location... */
  solvedEventBestShare: number;
  /** ...by at least this mean margin over the runner-up (cents). */
  solvedEventMinAdvantage: number;
}

export const BANDS: Bands = {
  // Rebased from the illustrative 10-40% on Normal in ENGINE_SPEC.md §9.3. With the fixed
  // $25k / $50k / $100k budgets and a 12-week run, only the Hard budget can plausibly fail:
  // a $50k budget would need to burn about four times faster than a real coffee shop.
  // Revisit for the 52-week run in Stage 1, where Normal should fail sometimes.
  bankruptcy: {
    easy: [0, 0.03],
    normal: [0, 0.1],
    hard: [0.25, 0.6],
  },
  decisionImpactMin: 0.25,
  dominanceWinShare: 0.85,
  dominanceMinDiff: 100_000,
  maxBestShare: 0.55,
  actingMinWinShare: 0.4,
  solvedEventBestShare: 0.9,
  solvedEventMinAdvantage: 30_000,
};

/**
 * The online store's bands. The same targets as the coffee shop (what each budget should feel
 * like does not depend on the business), with the money thresholds scaled to its budgets: the
 * Normal budget is $10,000 against $50,000. Set in O3 from the balance tools; see
 * ONLINE_STORE_PLAN.md.
 */
export const ONLINE_STORE_BANDS: Bands = {
  ...BANDS,
  dominanceMinDiff: 20_000,
  solvedEventMinAdvantage: 6_000,
};

export interface Violation {
  rule: string;
  message: string;
}

const pct = (x: number): string => `${(x * 100).toFixed(0)}%`;

export function checkBands(report: BalanceReport, bands: Bands = BANDS): Violation[] {
  const violations: Violation[] = [];

  for (const budget of report.budgets) {
    const band = bands.bankruptcy[budget.budget as keyof Bands["bankruptcy"]];
    if (!band) continue;
    const [min, max] = band;
    if (budget.bankruptcyRate < min || budget.bankruptcyRate > max) {
      violations.push({
        rule: "bankruptcy-band",
        message: `${budget.budget}: ${pct(budget.bankruptcyRate)} of games ended bankrupt; the target is ${pct(min)} to ${pct(max)}`,
      });
    }
  }

  if (report.decisionImpact < bands.decisionImpactMin) {
    violations.push({
      rule: "decisions-matter",
      message: `the best and worst strategies differ by only ${pct(report.decisionImpact)} of a typical strategy's score; at least ${pct(bands.decisionImpactMin)} is needed for choices to matter`,
    });
  }

  if (report.bestStrategy === "do_nothing") {
    violations.push({
      rule: "do-nothing-best",
      message: "doing nothing scored best, so acting is not rewarded",
    });
  }

  if (report.dominantStrategy) {
    violations.push({
      rule: "dominant-strategy",
      message: `"${report.dominantStrategy}" beats every other strategy in at least ${pct(bands.dominanceWinShare)} of paired games`,
    });
  }

  const tooGood = [...report.strategies].sort((a, b) => b.bestShare - a.bestShare)[0];
  if (tooGood && tooGood.bestShare > bands.maxBestShare) {
    violations.push({
      rule: "strategy-too-good",
      message: `"${tooGood.strategy}" scores highest in ${pct(tooGood.bestShare)} of scenarios (the limit is ${pct(bands.maxBestShare)}): one way of playing is nearly always right`,
    });
  }

  for (const style of ["cheap", "growth", "balanced"]) {
    const row = report.pairwise.find(
      (p) => (p.a === style && p.b === "do_nothing") || (p.b === style && p.a === "do_nothing"),
    );
    if (!row) continue;
    const winShare = row.a === style ? row.aWinShare : row.bWinShare;
    if (winShare < bands.actingMinWinShare) {
      violations.push({
        rule: "acting-punished",
        message: `"${style}" beats doing nothing in only ${pct(winShare)} of paired games (needs ${pct(bands.actingMinWinShare)}): acting that way is usually worse than passivity`,
      });
    }
  }

  if (report.runaway.length > 0) {
    violations.push({
      rule: "runaway-values",
      message: `${report.runaway.length} runaway outcome(s), for example: ${report.runaway[0]}`,
    });
  }

  for (const event of report.events) {
    const first = event.cells[0];
    if (!first) continue;
    // "Solved": the same option is the clear winner in every location and at every budget.
    const solved = event.cells.every(
      (c) =>
        c.bestOption === first.bestOption &&
        c.bestShare >= bands.solvedEventBestShare &&
        c.advantage >= bands.solvedEventMinAdvantage,
    );
    if (solved) {
      violations.push({
        rule: "solved-event",
        message: `${event.event}: "${first.bestOption}" is the clear best option in every location and budget, so there is no real decision`,
      });
    }
  }
  return violations;
}
