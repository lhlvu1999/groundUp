import type { Range } from "./types";

/**
 * Seeded, named random streams (ENGINE_SPEC.md §3.1).
 *
 * Every stream is derived from (seed, periodId, streamName), so adding a new random
 * consumer never shifts the numbers another consumer sees. Only integer and basic
 * arithmetic is used, so results do not depend on the JS engine's math library.
 */
export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  /** Uniform integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  /** True with probability p. Always consumes exactly one number. */
  chance(p: number): boolean;
  /** A fixed number, or a uniform draw from a range. Consumes one number for ranges only. */
  range(r: Range): number;
}

/** cyrb128 string hash to four 32-bit words. */
function hashSeed(input: string): [number, number, number, number] {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;
  for (let i = 0; i < input.length; i++) {
    const k = input.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }
  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);
  h1 ^= h2 ^ h3 ^ h4;
  h2 ^= h1;
  h3 ^= h1;
  h4 ^= h1;
  return [h1 >>> 0, h2 >>> 0, h3 >>> 0, h4 >>> 0];
}

/** sfc32 generator. */
function sfc32(a: number, b: number, c: number, d: number): () => number {
  return () => {
    a >>>= 0;
    b >>>= 0;
    c >>>= 0;
    d >>>= 0;
    let t = (a + b) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0;
    t = (t + d) | 0;
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

export function createRng(seed: string, periodId: string, stream: string): Rng {
  const [a, b, c, d] = hashSeed(`${seed}\u0000${periodId}\u0000${stream}`);
  const gen = sfc32(a, b, c, d);
  // Warm up so similar seeds diverge immediately.
  for (let i = 0; i < 12; i++) gen();

  const next = () => gen();
  return {
    next,
    int(min, max) {
      return min + Math.floor(next() * (max - min + 1));
    },
    chance(p) {
      return next() < p;
    },
    range(r) {
      return typeof r === "number" ? r : r.min + (r.max - r.min) * next();
    },
  };
}
