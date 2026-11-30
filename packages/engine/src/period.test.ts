import { describe, expect, it } from "vitest";
import { addDays, monthOf, weekPeriod } from "./period";

describe("period helpers", () => {
  it("adds days across month and year boundaries", () => {
    expect(addDays("2026-01-05", 7)).toBe("2026-01-12");
    expect(addDays("2026-01-26", 7)).toBe("2026-02-02");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
    expect(addDays("2028-02-27", 2)).toBe("2028-02-29");
  });

  it("builds week periods with 1-based ids and inclusive dates", () => {
    expect(weekPeriod("2026-01-05", 0)).toEqual({
      id: "W01",
      index: 0,
      start: "2026-01-05",
      end: "2026-01-11",
      granularity: "week",
    });
    const w12 = weekPeriod("2026-01-05", 11);
    expect(w12.id).toBe("W12");
    expect(w12.start).toBe("2026-03-23");
  });

  it("reads the month (0-11) from an ISO date", () => {
    expect(monthOf("2026-01-05")).toBe(0);
    expect(monthOf("2026-12-31")).toBe(11);
  });

  it("rejects malformed dates", () => {
    expect(() => addDays("05/01/2026", 1)).toThrow(/Invalid ISO date/);
  });
});
