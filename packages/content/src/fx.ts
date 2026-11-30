import type { EffectDefinition, Range, StatTarget } from "@groundup/engine";

/**
 * Small constructors that keep event definitions readable. Each returns a plain
 * EffectDefinition, so nothing here is special to the engine.
 */

/** Multiplies a lever (for example price x 1.06). */
export const mul = (
  target: StatTarget,
  value: Range,
  note: string,
  delay?: number,
): EffectDefinition => ({ kind: "stat", target, mode: "multiply", value, note, delay });

/** Adds to a lever or hidden stat (for example morale +4). */
export const add = (
  target: StatTarget,
  value: Range,
  note: string,
  delay?: number,
): EffectDefinition => ({ kind: "stat", target, mode: "add", value, note, delay });

/** A temporary multiplier on demand for a number of weeks. */
export const demandMod = (
  factor: Range,
  duration: number,
  note: string,
  delay?: number,
): EffectDefinition => ({ kind: "demand_mod", factor, duration, note, delay });

/** A one-off sale. Profit now; cash after `cashDelay` weeks. */
export const sale = (
  revenue: Range,
  note: string,
  opts: { cost?: Range; cashDelay?: number; delay?: number } = {},
): EffectDefinition => ({ kind: "sale", revenue, note, ...opts });

/** A one-off expense. Profit now; cash after `cashDelay` weeks. */
export const expense = (
  amount: Range,
  note: string,
  opts: { cashDelay?: number; delay?: number } = {},
): EffectDefinition => ({ kind: "expense", amount, note, ...opts });

/** A cash-only movement (not profit), such as a loan or a deferred payment. */
export const cash = (amount: Range, note: string, delay?: number): EffectDefinition => ({
  kind: "cash",
  amount,
  note,
  delay,
});

/** Shorthand for a range. */
export const between = (min: number, max: number): Range => ({ min, max });
