import { describe, expect, it } from "vitest";
import { lmdi, logMean } from "./attribution";

describe("logMean", () => {
  it("is symmetric and lies between the inputs", () => {
    expect(logMean(10, 20)).toBeCloseTo(logMean(20, 10), 12);
    expect(logMean(10, 20)).toBeGreaterThan(10);
    expect(logMean(10, 20)).toBeLessThan(20);
  });

  it("returns the value when both are equal", () => {
    expect(logMean(5, 5)).toBe(5);
  });
});

describe("lmdi", () => {
  it("splits the change of a product exactly across its factors", () => {
    const prev = 100 * 2 * 0.5;
    const cur = 110 * 2 * 0.45;
    const parts = lmdi(prev, cur, [
      { key: "a", prev: 100, cur: 110 },
      { key: "b", prev: 2, cur: 2 },
      { key: "c", prev: 0.5, cur: 0.45 },
    ]);
    expect(parts).not.toBeNull();
    const sum = (parts ?? []).reduce((acc, p) => acc + p.contribution, 0);
    expect(sum).toBeCloseTo(cur - prev, 9);
    // Unchanged factors contribute nothing and are dropped.
    expect((parts ?? []).some((p) => p.key === "b")).toBe(false);
  });

  it("gives opposite signs to factors that move in opposite directions", () => {
    const parts = lmdi(100, 100, [
      { key: "up", prev: 1, cur: 1.1 },
      { key: "down", prev: 1, cur: 1 / 1.1 },
    ]);
    const up = parts?.find((p) => p.key === "up")?.contribution ?? 0;
    const down = parts?.find((p) => p.key === "down")?.contribution ?? 0;
    expect(up).toBeGreaterThan(0);
    expect(down).toBeLessThan(0);
    expect(up + down).toBeCloseTo(0, 9);
  });

  it("returns null when attribution is undefined", () => {
    expect(lmdi(0, 10, [{ key: "a", prev: 1, cur: 2 }])).toBeNull();
    expect(lmdi(10, 20, [{ key: "a", prev: 0, cur: 2 }])).toBeNull();
  });
});
