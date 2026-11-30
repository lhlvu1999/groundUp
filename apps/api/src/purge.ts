import type { Db } from "./db";
import type { Source } from "./store";

/**
 * Retention: removes runs older than a number of days, so data is not kept longer than the
 * consent note says. A run's age is when the server received it (`received_at`), not when the
 * player started it. Weeks, decisions and activity go with the run (ON DELETE CASCADE).
 *
 * Which runs: by default only those from real people (player and playtest), because that is the
 * data the consent covers; synthetic testers need no retention limit. Nothing is deleted unless
 * `apply` is true: without it this only reports what it would remove.
 */
export type PurgeScope = Source | "real" | "all";

export interface PurgeOptions {
  /** Runs received more than this many days ago are removed. A whole number, at least 1. */
  olderThanDays: number;
  scope?: PurgeScope;
  /** Delete for real. Default false: count only. */
  apply?: boolean;
}

export interface PurgeResult {
  scope: PurgeScope;
  olderThanDays: number;
  applied: boolean;
  /** Runs that match (and were removed, if `applied`). */
  runs: number;
  /** The oldest and newest received_at among them, or null if none. */
  oldest: string | null;
  newest: string | null;
}

const SCOPE_SQL: Record<PurgeScope, string> = {
  real: "source IN ('player', 'playtest')",
  player: "source = 'player'",
  playtest: "source = 'playtest'",
  synthetic: "source = 'synthetic'",
  all: "TRUE",
};

export async function purgeRuns(db: Db, options: PurgeOptions): Promise<PurgeResult> {
  const days = options.olderThanDays;
  if (!Number.isInteger(days) || days < 1 || days > 36_500) {
    throw new Error("olderThanDays must be a whole number of days, at least 1");
  }
  const scope = options.scope ?? "real";
  const where = SCOPE_SQL[scope];
  if (where === undefined) throw new Error(`Unknown scope "${scope}"`);
  const applied = options.apply === true;

  // `where` comes from the fixed table above, never from the caller's text; the number of days is a
  // parameter.
  const cutoff = "received_at < now() - ($1::int * interval '1 day')";
  const found = await db.query<{ n: number; oldest: string | null; newest: string | null }>(
    `SELECT count(*)::int AS n, min(received_at)::text AS oldest, max(received_at)::text AS newest
       FROM runs WHERE ${where} AND ${cutoff}`,
    [days],
  );
  const row = found.rows[0];
  if (applied && (row?.n ?? 0) > 0) {
    await db.query(`DELETE FROM runs WHERE ${where} AND ${cutoff}`, [days]);
  }
  return {
    scope,
    olderThanDays: days,
    applied,
    runs: row?.n ?? 0,
    oldest: row?.oldest ?? null,
    newest: row?.newest ?? null,
  };
}
