import { describe, expect, it } from "vitest";
import { createRng } from "./prng";

function draw(seed: string, period: string, stream: string, n: number): number[] {
  const rng = createRng(seed, period, stream);
  return Array.from({ length: n }, () => rng.next());
}

describe("createRng", () => {
  it("is deterministic for the same seed, period and stream", () => {
    expect(draw("s", "W01", "a", 20)).toEqual(draw("s", "W01", "a", 20));
  });

  it("produces independent streams per seed, period and stream name", () => {
    const base = draw("s", "W01", "a", 5);
    expect(draw("t", "W01", "a", 5)).not.toEqual(base);
    expect(draw("s", "W02", "a", 5)).not.toEqual(base);
    expect(draw("s", "W01", "b", 5)).not.toEqual(base);
  });

  it("keeps streams independent: using one never shifts another", () => {
    const solo = draw("s", "W01", "b", 5);
    const a = createRng("s", "W01", "a");
    for (let i = 0; i < 100; i++) a.next();
    expect(draw("s", "W01", "b", 5)).toEqual(solo);
  });

  it("stays within [0, 1) and is roughly uniform", () => {
    const values = draw("uniform", "W01", "x", 20_000);
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    expect(mean).toBeGreaterThan(0.48);
    expect(mean).toBeLessThan(0.52);
  });

  it("int() is inclusive and bounded", () => {
    const rng = createRng("ints", "W01", "x");
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(rng.int(3, 6));
    expect([...seen].sort()).toEqual([3, 4, 5, 6]);
  });

  it("chance() respects 0 and 1", () => {
    const rng = createRng("chance", "W01", "x");
    for (let i = 0; i < 100; i++) {
      expect(rng.chance(0)).toBe(false);
      expect(rng.chance(1)).toBe(true);
    }
  });

  it("range() passes numbers through without consuming a draw", () => {
    const a = createRng("range", "W01", "x");
    const b = createRng("range", "W01", "x");
    expect(a.range(7)).toBe(7);
    expect(a.next()).toBe(b.next());
  });

  it("range() samples inside {min, max}", () => {
    const rng = createRng("range2", "W01", "x");
    for (let i = 0; i < 200; i++) {
      const v = rng.range({ min: 2, max: 3 });
      expect(v).toBeGreaterThanOrEqual(2);
      expect(v).toBeLessThan(3);
    }
  });

  it("matches known values (golden): changing the algorithm breaks every saved run", () => {
    expect(draw("golden", "W01", "demand_noise", 4)).toMatchSnapshot();
  });
});
