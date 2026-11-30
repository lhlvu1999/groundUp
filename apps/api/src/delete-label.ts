import type { Db } from "./db";

/**
 * Deleting a participant's data by their label ("P03"), for when a participant asks for it.
 * The consent note promises it ("we will, using the code"); this is what makes it true.
 *
 * Only runs that carry a facilitator label can match: those from a facilitator's export files
 * (source playtest) and from synthetic testers. A run a player shared from the app has no label,
 * so it can never be removed this way; the player removes it with the token the app keeps.
 *
 * The label is compared as a whole, ignoring capital letters ("p03" finds "P03", "P0" finds
 * nothing). Nothing is deleted unless `apply` is true: without it this only reports what it would
 * remove, and the facilitator checks that is the right participant. Weeks, decisions and activity
 * go with the run (ON DELETE CASCADE).
 */
export interface DeleteLabelOptions {
  label: string;
  /** Delete for real. Default false: count only. */
  apply?: boolean;
}

export interface DeleteLabelResult {
  /** The label as given, trimmed. */
  label: string;
  applied: boolean;
  /** Runs that match (and were removed, if `applied`). */
  runs: number;
  /** The labels exactly as stored, when capital letters differ ("P03" and "p03"). */
  storedLabels: string[];
  /** Which kinds of run matched: "playtest" and/or "synthetic". */
  sources: string[];
  /** The oldest and newest received_at among them, or null if none. */
  oldest: string | null;
  newest: string | null;
}

/** The longest label the server stores (the export schema allows 40 characters). */
const MAX_LABEL = 40;

export async function deleteByLabel(
  db: Db,
  options: DeleteLabelOptions,
): Promise<DeleteLabelResult> {
  const label = options.label.trim();
  if (label === "" || label.length > MAX_LABEL) {
    throw new Error(`A participant label is needed: 1 to ${MAX_LABEL} characters, such as "P03"`);
  }
  const applied = options.apply === true;

  // Equality, never a pattern: "P%" must not match "P03". The label is a parameter. A run with no
  // label (every player's) compares as null, so it can never match.
  const match = "lower(participant_label) = lower($1)";
  const found = await db.query<{
    n: number;
    labels: string[] | null;
    sources: string[] | null;
    oldest: string | null;
    newest: string | null;
  }>(
    `SELECT count(*)::int AS n,
            array_agg(DISTINCT participant_label ORDER BY participant_label) AS labels,
            array_agg(DISTINCT source ORDER BY source) AS sources,
            min(received_at)::text AS oldest, max(received_at)::text AS newest
       FROM runs WHERE ${match}`,
    [label],
  );
  const row = found.rows[0];
  const runs = row?.n ?? 0;
  if (applied && runs > 0) {
    await db.query(`DELETE FROM runs WHERE ${match}`, [label]);
  }
  return {
    label,
    applied,
    runs,
    storedLabels: row?.labels ?? [],
    sources: row?.sources ?? [],
    oldest: row?.oldest ?? null,
    newest: row?.newest ?? null,
  };
}
