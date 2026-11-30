import type { Period } from "./types";

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDate(iso: string): { y: number; m: number; d: number } {
  const match = ISO_DATE.exec(iso);
  if (!match) {
    throw new Error(`Invalid ISO date: "${iso}"`);
  }
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

/** Adds whole days to an ISO date using UTC arithmetic (no wall clock, no local time zone). */
export function addDays(iso: string, days: number): string {
  const { y, m, d } = parseIsoDate(iso);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Month of an ISO date, 0 (January) to 11 (December). */
export function monthOf(iso: string): number {
  return parseIsoDate(iso).m - 1;
}

export function weekPeriod(startDate: string, index: number): Period {
  const start = addDays(startDate, index * 7);
  return {
    id: `W${String(index + 1).padStart(2, "0")}`,
    index,
    start,
    end: addDays(start, 6),
    granularity: "week",
  };
}
