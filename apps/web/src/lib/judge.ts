import type { Direction, Effect, Prediction, StepResult } from "@groundup/engine";

/**
 * Comparing a prediction with what happened (STAGE0_PLAN.md §7 gap 4).
 *
 * The fair comparison is with what the *decision* did, not with the whole week's change:
 * early in a run profit rises every week as the shop fills up, whatever you decide, so "profit
 * rose" would make nearly every cautious prediction look wrong. The engine's causal trace
 * says how much of each change came from this decision, so that is what is compared.
 *
 * "About the same" means within 2% of last week's customers (or sales, for profit), or a
 * small absolute amount.
 */

export type Move = Direction;

export interface MetricJudgement {
  predicted: Direction;
  actual: Move;
  match: boolean;
  /** The decision's contribution, in the metric's own unit (cents, or customers). */
  amount: number;
}

export interface PredictionJudgement {
  profit?: MetricJudgement;
  customers?: MetricJudgement;
  verdict: "as_expected" | "partly" | "different" | null;
  /** True when the decision had no effect yet: its consequences land in a later week. */
  arrivesLater: boolean;
}

const PROFIT = { pct: 0.02, floor: 1_500 }; // $15
const CUSTOMERS = { pct: 0.02, floor: 5 };

export function movement(
  value: number,
  before: number,
  rule: { pct: number; floor: number },
): Move {
  const tolerance = Math.max(Math.abs(before) * rule.pct, rule.floor);
  if (Math.abs(value) <= tolerance) return "flat";
  return value > 0 ? "up" : "down";
}

/** How much of an effect came from one decision. */
export function decisionContribution(effect: Effect | undefined, sourceId: string): number {
  if (!effect) return 0;
  return effect.drivers
    .filter((d) => d.source === "decision" && d.sourceId === sourceId)
    .reduce((acc, d) => acc + d.contribution, 0);
}

export function judgePrediction(args: {
  prediction: Prediction | undefined;
  result: StepResult;
  /** "<eventId>:<optionId>", as the engine labels a decision's drivers. */
  decisionSourceId: string;
}): PredictionJudgement {
  const { prediction, result, decisionSourceId } = args;
  const profitEffect = result.trace.effects.find((e) => e.metric === "profit");
  // "About the same" for profit is judged against the size of the business (last week's
  // sales), not last week's profit: a shop losing $3,700 would otherwise treat a $60 gain as noise.
  const scale = result.trace.effects.find((e) => e.metric === "revenue")?.before ?? 0;
  const customersEffect = result.trace.effects.find((e) => e.metric === "customers");
  const profitAmount = decisionContribution(profitEffect, decisionSourceId);
  const customersAmount = decisionContribution(customersEffect, decisionSourceId);

  const arrivesLater =
    movement(profitAmount, scale, PROFIT) === "flat" &&
    movement(customersAmount, customersEffect?.before ?? 0, CUSTOMERS) === "flat" &&
    Math.abs(profitAmount) < 1 &&
    Math.abs(customersAmount) < 0.5;

  const judgement: PredictionJudgement = { verdict: null, arrivesLater };
  if (!prediction) return judgement;

  const rows: MetricJudgement[] = [];
  if (prediction.profit) {
    const actual = movement(profitAmount, scale, PROFIT);
    judgement.profit = {
      predicted: prediction.profit,
      actual,
      match: actual === prediction.profit,
      amount: profitAmount,
    };
    rows.push(judgement.profit);
  }
  if (prediction.customers) {
    const actual = movement(customersAmount, customersEffect?.before ?? 0, CUSTOMERS);
    judgement.customers = {
      predicted: prediction.customers,
      actual,
      match: actual === prediction.customers,
      amount: customersAmount,
    };
    rows.push(judgement.customers);
  }

  // If nothing has happened yet there is nothing to compare, so no verdict is given.
  if (rows.length === 0 || arrivesLater) return judgement;
  const matches = rows.filter((r) => r.match).length;
  judgement.verdict =
    matches === rows.length ? "as_expected" : matches === 0 ? "different" : "partly";
  return judgement;
}

export const VERDICT_TEXT: Record<NonNullable<PredictionJudgement["verdict"]>, string> = {
  as_expected: "As you expected.",
  partly: "Partly as you expected.",
  different: "Different from what you expected.",
};
