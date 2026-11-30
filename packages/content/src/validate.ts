import type {
  EffectDefinition,
  EventDefinition,
  ModelDefinition,
  ModelParams,
} from "@groundup/engine";
import { findDominatedOptions } from "./lint";

const allEffects = (event: EventDefinition): EffectDefinition[] => [
  ...(event.onRaise ?? []),
  ...event.options.flatMap((o) => o.effects),
];

/**
 * Structural checks for authored events. Returns a list of problems (empty if valid).
 * Pass `params` to also run the dominance lint.
 */
export function validateEvent(event: EventDefinition, params?: ModelParams): string[] {
  const problems: string[] = [];
  const where = `event "${event.id}"`;

  const optionIds = event.options.map((o) => o.id);
  if (new Set(optionIds).size !== optionIds.length) {
    problems.push(`${where}: duplicate option ids`);
  }
  if (event.options.length < 2) {
    problems.push(`${where}: needs at least two options`);
  }
  if (event.options.length > 4) {
    problems.push(`${where}: has more than four options`);
  }
  if (!optionIds.includes(event.defaultOptionId)) {
    problems.push(`${where}: defaultOptionId "${event.defaultOptionId}" is not an option`);
  }
  if (event.baseProbability < 0 || event.baseProbability > 1) {
    problems.push(`${where}: baseProbability must be within 0..1`);
  }
  if (event.maxOccurrences < 1) {
    problems.push(`${where}: maxOccurrences must be at least 1`);
  }
  if (event.expiresAfter < 0) {
    problems.push(`${where}: expiresAfter cannot be negative`);
  }
  if (event.guaranteedAt !== undefined && event.guaranteedAt < 0) {
    problems.push(`${where}: guaranteedAt cannot be negative`);
  }
  if (event.guaranteedAt === undefined && event.baseProbability === 0) {
    problems.push(`${where}: can never be raised (no guaranteedAt and baseProbability is 0)`);
  }
  for (const option of event.options) {
    if (option.id !== event.defaultOptionId && option.tradeoffs.length === 0) {
      problems.push(`${where}: option "${option.id}" has no trade-off tags`);
    }
  }
  for (const effect of allEffects(event)) {
    if (
      effect.kind === "stat" &&
      effect.target === "shippingCost" &&
      params &&
      !params.orderCosts
    ) {
      problems.push(`${where}: changes shipping cost, but this model has no per-order costs`);
    }
    if ((effect.delay ?? 0) < 0) problems.push(`${where}: negative delay on "${effect.note}"`);
    if (effect.kind === "demand_mod" && effect.duration < 1) {
      problems.push(`${where}: demand_mod "${effect.note}" needs a duration of at least 1`);
    }
    if ((effect.kind === "sale" || effect.kind === "expense") && (effect.cashDelay ?? 0) < 0) {
      problems.push(`${where}: negative cashDelay on "${effect.note}"`);
    }
  }

  if (params) {
    for (const finding of findDominatedOptions(event, params)) {
      problems.push(
        `${where}: option "${finding.dominant}" dominates "${finding.dominated}" (better or equal on every dimension)`,
      );
    }
  }
  return problems;
}

export function validateModel(model: ModelDefinition): string[] {
  const problems: string[] = [];
  const ids = model.events.map((e) => e.id);
  if (new Set(ids).size !== ids.length) {
    problems.push("duplicate event ids");
  }
  for (const event of model.events) {
    problems.push(...validateEvent(event, model.params));
  }
  if (model.params.demand.seasonality.length !== 12) {
    problems.push("params.demand.seasonality must have 12 monthly values");
  }
  // The named fixed-cost lines are a breakdown of one number the simulation uses, so they must
  // add up to it exactly, or the review packet and the model would disagree.
  const lines = model.params.otherFixedLines;
  if (lines) {
    const total = lines.reduce((acc, line) => acc + line.cents, 0);
    if (total !== model.params.start.otherFixed) {
      problems.push(
        `params.otherFixedLines add up to ${total}, but params.start.otherFixed is ${model.params.start.otherFixed}`,
      );
    }
    if (new Set(lines.map((line) => line.id)).size !== lines.length) {
      problems.push("params.otherFixedLines has a duplicate id");
    }
    if (lines.some((line) => !Number.isInteger(line.cents) || line.cents <= 0)) {
      problems.push("params.otherFixedLines amounts must be positive whole cents");
    }
  }
  return problems;
}
