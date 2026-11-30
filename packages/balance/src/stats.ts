/** Small statistics helpers for the balance report. All inputs are plain number arrays. */

export const sum = (xs: readonly number[]): number => xs.reduce((a, b) => a + b, 0);

export const mean = (xs: readonly number[]): number => (xs.length === 0 ? 0 : sum(xs) / xs.length);

/** Linear-interpolated quantile, q in [0, 1]. */
export function quantile(xs: readonly number[], q: number): number {
  if (xs.length === 0) return 0;
  const sorted = [...xs].sort((a, b) => a - b);
  const pos = (sorted.length - 1) * Math.min(1, Math.max(0, q));
  const lower = Math.floor(pos);
  const upper = Math.ceil(pos);
  const lo = sorted[lower] ?? 0;
  const hi = sorted[upper] ?? lo;
  return lo + (hi - lo) * (pos - lower);
}

export const median = (xs: readonly number[]): number => quantile(xs, 0.5);

export const share = (count: number, total: number): number => (total === 0 ? 0 : count / total);

export interface PairedResult {
  /** Fraction of pairs where `a` scored strictly higher than `b`. */
  aWinShare: number;
  /** Fraction of pairs where `b` scored strictly higher than `a`. */
  bWinShare: number;
  /** Mean of (a - b). */
  meanDiff: number;
  pairs: number;
}

/** Compares two score maps over the keys they share (same seeds, same conditions). */
export function comparePaired(
  a: ReadonlyMap<string, number>,
  b: ReadonlyMap<string, number>,
): PairedResult {
  let pairs = 0;
  let aWins = 0;
  let bWins = 0;
  const diffs: number[] = [];
  for (const [key, av] of a) {
    const bv = b.get(key);
    if (bv === undefined) continue;
    pairs++;
    if (av > bv) aWins++;
    else if (bv > av) bWins++;
    diffs.push(av - bv);
  }
  return {
    aWinShare: share(aWins, pairs),
    bWinShare: share(bWins, pairs),
    meanDiff: mean(diffs),
    pairs,
  };
}
