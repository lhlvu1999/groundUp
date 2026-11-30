import { noteConcepts } from "@groundup/content";
import type { ConceptId } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type {
  DecisionInput,
  InitialConditions,
  ModelDefinition,
  RunStatus,
  SimState,
} from "@groundup/engine";
import { breakEvenCoverage } from "@groundup/metrics";
import type { GameView } from "./game";
import { judgePrediction } from "./judge";

/**
 * The end-of-run debrief (UX_SPEC.md §24): what shaped the run, and what else could have
 * happened. Nothing here is guessed. A "what if" is the engine's own replay of the same game, with
 * the same seed and so the same luck, and with one decision changed. It is shown only after the
 * outcome, never before a decision, and it never says which choice was right: it shows what each
 * choice led to, in the order the options were listed.
 *
 * Pure functions: no React, no storage.
 */

export interface PathOutcome {
  status: RunStatus;
  weeks: number;
  /** Cash at the end. */
  cash: number;
  /** Sales as a share of break-even sales over the last four weeks (1 = covered). Null if unknown. */
  coverage: number | null;
  /** Mean profit over the last four weeks, in cents. */
  runRate: number;
}

/** One number to rank by: what the business has, and what it is earning. Not shown as a score. */
export const worth = (o: PathOutcome): number => o.cash + 12 * o.runRate;

function outcomeOf(
  results: { snapshot: { metrics: Record<string, number | undefined> } }[],
  final: SimState,
): PathOutcome {
  const profits = results.slice(-4).map((r) => r.snapshot.metrics.profit ?? 0);
  return {
    status: final.status,
    weeks: results.length,
    cash: final.cash,
    coverage: breakEvenCoverage(results.map((r) => r.snapshot as never)),
    runRate: profits.length ? profits.reduce((a, b) => a + b, 0) / profits.length : 0,
  };
}

/**
 * Plays the game again from the start with a given set of decisions, optionally changing one.
 * Decisions for events that no longer exist (because an earlier change led somewhere else) are
 * dropped; an event nobody answers waits and then goes ahead as its "do nothing" option, as in
 * any game.
 */
export function replayDecisions(args: {
  initial: InitialConditions;
  seed: string;
  model: ModelDefinition;
  decisions: readonly (readonly DecisionInput[])[];
  change?: { week: number; eventInstanceId: string; optionId: string };
}): PathOutcome {
  const { initial, seed, model, decisions, change } = args;
  const game = runGame({
    initial,
    seed,
    model,
    policy: (state) => {
      const week = state.periodIndex;
      const active = new Set(state.activeEvents.map((e) => e.instanceId));
      let chosen = (decisions[week] ?? []).filter((d) => active.has(d.eventInstanceId));
      if (change && change.week === week) {
        chosen = chosen.filter((d) => d.eventInstanceId !== change.eventInstanceId);
        if (active.has(change.eventInstanceId)) {
          chosen = [
            ...chosen,
            { eventInstanceId: change.eventInstanceId, optionId: change.optionId },
          ];
        }
      }
      return [...chosen];
    },
  });
  return outcomeOf(game.results, game.finalState);
}

// ─── Turning points ────────────────────────────────────────────────────────

export interface Alternative {
  optionId: string;
  /** What the player chose. Its outcome is the run's own. */
  chosen: boolean;
  outcome: PathOutcome;
}

export interface TurningPoint {
  /** The week (from 1) the decision was made. */
  week: number;
  definitionId: string;
  eventInstanceId: string;
  chosenOptionId: string;
  /** Every option of the event, in the order the game listed them, with where each leads. */
  alternatives: Alternative[];
  /** How far the best and worst alternatives are apart, in cents of "worth". Used to rank. */
  influence: number;
}

/** A decision that moves the business by less than this is not a turning point ($50). */
export const MIN_INFLUENCE = 5_000;

/**
 * The decisions that mattered most: for each choice the player made, the engine replays the run
 * with every other option, and the ones whose alternatives lead furthest apart come first.
 */
export function turningPoints(
  view: GameView,
  limit = 3,
  minInfluence = MIN_INFLUENCE,
): TurningPoint[] {
  const { save, model } = view;
  const { initial, seed, decisions } = save.record;
  const actual = outcomeOf(view.results, view.state);
  const found: TurningPoint[] = [];

  decisions.forEach((weekDecisions, weekIndex) => {
    const result = view.results[weekIndex];
    for (const decision of weekDecisions) {
      const applied = result?.applied.find((a) => a.eventInstanceId === decision.eventInstanceId);
      const def = model.events.find((e) => e.id === applied?.definitionId);
      if (!applied || applied.automatic || !def) continue;

      const alternatives: Alternative[] = def.options.map((option) =>
        option.id === decision.optionId
          ? { optionId: option.id, chosen: true, outcome: actual }
          : {
              optionId: option.id,
              chosen: false,
              outcome: replayDecisions({
                initial,
                seed,
                model,
                decisions,
                change: {
                  week: weekIndex,
                  eventInstanceId: decision.eventInstanceId,
                  optionId: option.id,
                },
              }),
            },
      );
      const scores = alternatives.map((a) => worth(a.outcome));
      const influence = Math.max(...scores) - Math.min(...scores);
      if (influence >= minInfluence) {
        found.push({
          week: weekIndex + 1,
          definitionId: def.id,
          eventInstanceId: decision.eventInstanceId,
          chosenOptionId: decision.optionId,
          alternatives,
          influence,
        });
      }
    }
  });
  return found.sort((a, b) => b.influence - a.influence).slice(0, limit);
}

// ─── Attempts (after rewinding) ────────────────────────────────────────────

export interface Attempt {
  /** 1 for the first time through. */
  number: number;
  /** The week the next attempt went back to, or null for the one being looked at now. */
  wentBackTo: number | null;
  outcome: PathOutcome;
  current: boolean;
}

/** Every time through the same game, oldest first: what each led to. Empty if never rewound. */
export function attempts(view: GameView): Attempt[] {
  const earlier = view.save.paths ?? [];
  if (earlier.length === 0) return [];
  const { initial, seed } = view.save.record;
  const list: Attempt[] = earlier.map((path, i) => ({
    number: i + 1,
    wentBackTo: path.rewoundTo,
    current: false,
    outcome: replayDecisions({ initial, seed, model: view.model, decisions: path.decisions }),
  }));
  list.push({
    number: earlier.length + 1,
    wentBackTo: null,
    current: true,
    outcome: outcomeOf(view.results, view.state),
  });
  return list;
}

// ─── What came up ──────────────────────────────────────────────────────────

/** The business ideas that explained the run, most often first. */
export function conceptsThatCameUp(view: GameView, limit = 4): { id: ConceptId; times: number }[] {
  const counts = new Map<ConceptId, number>();
  for (const result of view.results) {
    for (const effect of result.trace.effects) {
      for (const driver of effect.drivers) {
        const concept = noteConcepts[driver.note] as ConceptId | undefined;
        if (concept && Math.abs(driver.contribution) > 1e-9) {
          counts.set(concept, (counts.get(concept) ?? 0) + 1);
        }
      }
    }
  }
  return [...counts]
    .map(([id, times]) => ({ id, times }))
    .sort((a, b) => b.times - a.times || a.id.localeCompare(b.id))
    .slice(0, limit);
}

export interface PredictionSummary {
  /** Decisions where the player filled in the Predict step. */
  made: number;
  /** Of those, the ones that could be compared with what happened yet. */
  judged: number;
  matched: number;
  /** The first and the second half of the run, for "are you getting a better feel for it". */
  firstHalf: { judged: number; matched: number };
  secondHalf: { judged: number; matched: number };
}

export function predictionSummary(view: GameView): PredictionSummary {
  const half = Math.ceil(view.results.length / 2);
  const summary: PredictionSummary = {
    made: 0,
    judged: 0,
    matched: 0,
    firstHalf: { judged: 0, matched: 0 },
    secondHalf: { judged: 0, matched: 0 },
  };
  view.results.forEach((result, i) => {
    for (const applied of result.applied) {
      if (applied.automatic || !applied.prediction) continue;
      if (applied.prediction.profit === undefined && applied.prediction.customers === undefined) {
        continue;
      }
      summary.made++;
      const judgement = judgePrediction({
        prediction: applied.prediction,
        result,
        decisionSourceId: `${applied.definitionId}:${applied.optionId}`,
      });
      if (judgement.verdict === null) continue;
      const bucket = i < half ? summary.firstHalf : summary.secondHalf;
      summary.judged++;
      bucket.judged++;
      if (judgement.verdict === "as_expected") {
        summary.matched++;
        bucket.matched++;
      }
    }
  });
  return summary;
}
