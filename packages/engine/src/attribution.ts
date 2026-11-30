/**
 * Attribution helpers for the causal trace (ENGINE_SPEC.md §3.4).
 *
 * For a quantity that is a product of factors, the LMDI method splits the change exactly:
 * contribution_i = L(cur, prev) * ln(cur_i / prev_i), where L is the logarithmic mean.
 * The contributions sum to (cur - prev), and stay stable when the change is small.
 * This is used only for the trace; it never feeds back into simulation state.
 */

export function logMean(a: number, b: number): number {
  if (a === b) return a;
  return (a - b) / (Math.log(a) - Math.log(b));
}

export interface FactorRatio {
  key: string;
  prev: number;
  cur: number;
}

export interface FactorContribution {
  key: string;
  contribution: number;
}

/**
 * Splits (cur - prev) of a product across factors.
 * Returns null when attribution is undefined (a factor or the total is not positive).
 */
export function lmdi(
  prev: number,
  cur: number,
  factors: FactorRatio[],
): FactorContribution[] | null {
  if (!(prev > 0) || !(cur > 0)) return null;
  if (factors.some((f) => !(f.prev > 0) || !(f.cur > 0))) return null;
  const mean = logMean(cur, prev);
  return factors
    .map((f) => ({ key: f.key, contribution: mean * (Math.log(f.cur) - Math.log(f.prev)) }))
    .filter((c) => c.contribution !== 0);
}

/** Tolerance below which a residual is treated as zero. */
export const EPSILON = 1e-9;
