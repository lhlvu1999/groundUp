import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { activeMinutes, redactForSharing } from "@groundup/metrics";
import type { ExportedDecision, ExportedLogEntry, ExportedWeek } from "@groundup/metrics";
import type { Queryable, Db } from "./db";
import type { Submission } from "./schema";
import { RejectedRun, businessOf, verifySimulation } from "./verify";

export type Source = "player" | "playtest" | "synthetic";

export interface SaveOptions {
  source: Source;
  /** Imports only: the facilitator's label such as "P03", or a synthetic tester's name. */
  participantLabel?: string;
}

export interface SaveResult {
  id: string;
  /** Shown to the player once; only its hash is stored. Absent if the run already existed. */
  deleteToken?: string;
  existed: boolean;
}

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

interface Col {
  name: string;
  cast?: string;
}

/** One multi-row INSERT per chunk, so a 2,000-line log is a handful of statements. */
async function bulkInsert(
  tx: Queryable,
  table: string,
  cols: Col[],
  rows: unknown[][],
): Promise<void> {
  const perChunk = Math.floor(30_000 / cols.length);
  for (let i = 0; i < rows.length; i += perChunk) {
    const chunk = rows.slice(i, i + perChunk);
    const params: unknown[] = [];
    const tuples = chunk.map((row) => {
      const marks = row.map((value, c) => {
        params.push(value);
        const cast = cols[c]?.cast;
        return `$${params.length}${cast ? `::${cast}` : ""}`;
      });
      return `(${marks.join(", ")})`;
    });
    await tx.query(
      `INSERT INTO ${table} (${cols.map((c) => c.name).join(", ")}) VALUES ${tuples.join(", ")}`,
      params,
    );
  }
}

const dir = (d: string | null) => d ?? null;

/**
 * Stores one run. Throws RejectedRun if a simulation upload fails the replay check or an
 * unfinished run comes from a player (the app only offers sharing at the end of a run).
 */
export async function saveRun(
  db: Db,
  submission: Submission,
  options: SaveOptions,
): Promise<SaveResult> {
  let weeks: ExportedWeek[];
  let decisions: ExportedDecision[];
  let log: ExportedLogEntry[] = [];

  let verified = false;
  const fields: {
    status: string;
    weeksPlayed: number;
    runLength: number | null;
    location: string | null;
    startingCash: number | null;
    seed: string | null;
    startedAt: string | null;
    engineVersion: string | null;
    contentVersion: string | null;
    formatVersion: number;
    category: string;
    record: unknown;
  } =
    submission.mode === "simulation"
      ? (() => {
          const { export: data } = submission;
          verified = verifySimulation(data);
          weeks = data.weeks;
          decisions = data.decisions;
          log = data.log;
          const run = data.run!;
          return {
            status: run.status,
            weeksPlayed: run.weeksPlayed,
            runLength: run.runLengthWeeks,
            location: run.location,
            startingCash: run.startingCash,
            seed: run.seed,
            startedAt: run.startedAt,
            engineVersion: data.versions.engine,
            contentVersion: data.versions.content,
            formatVersion: data.formatVersion,
            category: businessOf(data.record!),
            // The business name is the one thing a player types that rides along in the record.
            // The app blanks it before sending; blank it here as well, so the database never holds
            // a typed name whatever client sent the run. The replay was checked above and does not
            // use the name.
            record: redactForSharing(data).record,
          };
        })()
      : (() => {
          weeks = submission.live.weeks;
          decisions = submission.live.decisions;
          return {
            status: "running",
            weeksPlayed: weeks.length,
            runLength: null,
            location: null,
            startingCash: null,
            seed: null,
            startedAt: null,
            engineVersion: null,
            contentVersion: null,
            formatVersion: 1,
            category: submission.live.category,
            record: null,
          };
        })();

  if (
    options.source === "player" &&
    fields.status === "running" &&
    submission.mode === "simulation"
  ) {
    throw new RejectedRun("A run can be shared once it has ended.");
  }

  const token = randomBytes(24).toString("hex");
  const last = weeks[weeks.length - 1];
  const { sessions, minutes } = activeMinutes(log);

  return db.transaction(async (tx) => {
    const inserted = await tx.query<{ id: string }>(
      `INSERT INTO runs (
         client_run_id, mode, source, consent_version, delete_token_hash,
         export_format_version, engine_version, content_version, verified,
         business_category, location, starting_cash, seed, started_at,
         status, weeks_played, run_length_weeks, participant_label,
         final_cash, final_health, sessions, active_minutes, record
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23::jsonb)
       ON CONFLICT (client_run_id) DO NOTHING
       RETURNING id`,
      [
        submission.clientRunId,
        submission.mode,
        options.source,
        submission.consentVersion,
        sha256(token),
        fields.formatVersion,
        fields.engineVersion,
        fields.contentVersion,
        verified,
        fields.category,
        fields.location,
        fields.startingCash,
        fields.seed,
        fields.startedAt,
        fields.status,
        fields.weeksPlayed,
        fields.runLength,
        options.source !== "player" ? (options.participantLabel ?? null) : null,
        last ? last.cash : null,
        last ? last.health : null,
        sessions,
        Math.round(minutes * 100) / 100,
        fields.record === null ? null : JSON.stringify(fields.record),
      ],
    );

    const row = inserted.rows[0];
    if (!row) {
      const existing = await tx.query<{ id: string }>(
        "SELECT id FROM runs WHERE client_run_id = $1",
        [submission.clientRunId],
      );
      return { id: existing.rows[0]!.id, existed: true };
    }

    const runId = row.id;
    await bulkInsert(
      tx,
      "run_weeks",
      [
        { name: "run_id" },
        { name: "week" },
        { name: "cash" },
        { name: "customers" },
        { name: "revenue" },
        { name: "profit" },
        { name: "health" },
      ],
      weeks.map((w) => [runId, w.week, w.cash, w.customers, w.revenue, w.profit, w.health]),
    );
    await bulkInsert(
      tx,
      "run_decisions",
      [
        { name: "run_id" },
        { name: "seq" },
        { name: "week" },
        { name: "event" },
        { name: "option" },
        { name: "automatic" },
        { name: "predicted_profit" },
        { name: "predicted_customers" },
        { name: "actual_profit" },
        { name: "actual_customers" },
        { name: "verdict" },
        { name: "reflection" },
      ],
      decisions.map((d, i) => [
        runId,
        i,
        d.week,
        d.event,
        d.option,
        d.automatic,
        dir(d.predictedProfit),
        dir(d.predictedCustomers),
        dir(d.actualProfit),
        dir(d.actualCustomers),
        d.verdict,
        d.reflection,
      ]),
    );
    await bulkInsert(
      tx,
      "run_events",
      [
        { name: "run_id" },
        { name: "seq" },
        { name: "t", cast: "timestamptz" },
        { name: "name" },
        { name: "session" },
        { name: "data", cast: "jsonb" },
      ],
      log.map((e, i) => [
        runId,
        i,
        e.t,
        e.name,
        e.session ?? null,
        e.data ? JSON.stringify(e.data) : null,
      ]),
    );
    return { id: runId, deleteToken: token, existed: false };
  });
}

/** True if the run existed and the token was right. Wrong token and no such run look the same. */
export async function deleteRun(db: Db, id: string, token: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const found = await db.query<{ delete_token_hash: string }>(
    "SELECT delete_token_hash FROM runs WHERE id = $1",
    [id],
  );
  const stored = found.rows[0]?.delete_token_hash;
  if (!stored) return false;
  const a = Buffer.from(stored, "hex");
  const b = Buffer.from(sha256(token), "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  await db.query("DELETE FROM runs WHERE id = $1", [id]); // children go with it (ON DELETE CASCADE)
  return true;
}
