import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import pg from "pg";

/**
 * A thin database seam. Production uses Postgres (`pg`); tests and local development without
 * Docker use PGlite, which is real Postgres compiled to WebAssembly. Everything else in this
 * package talks to this interface, so both run exactly the same SQL.
 */

export interface Queryable {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export interface Db extends Queryable {
  /** Runs several statements with no parameters (migrations). */
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

// Money columns are bigint and the sums stay far below 2^53, so plain numbers are safe.
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => Number(v));

/**
 * An idle connection that the server drops (Postgres restarting, a failover, a network blip)
 * emits "error" on the pool. With no listener Node treats that as fatal and the whole API
 * dies. Log it instead; the pool discards the dead connection and opens a new one on demand.
 */
export function survivePoolErrors(pool: pg.Pool): pg.Pool {
  pool.on("error", (error) => {
    console.error("database connection error (will reconnect):", error.message);
  });
  return pool;
}

export function pgDb(connectionString: string): Db {
  const pool = survivePoolErrors(new pg.Pool({ connectionString, max: 5 }));
  return {
    query: async (text, params) => {
      const res = await pool.query(text, params as unknown[]);
      return { rows: res.rows };
    },
    exec: async (sql) => {
      await pool.query(sql);
    },
    transaction: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn({
          query: async (text, params) => ({
            rows: (await client.query(text, params as unknown[])).rows,
          }),
        });
        await client.query("COMMIT");
        return result;
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

/** In-memory by default; pass a folder to keep the data between runs. */
export async function pgliteDb(dataDir?: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  // PGlite creates the last folder only, so a fresh checkout (where `apps/api/.data` does not
  // exist yet, because git ignores it) would fail on first start without this.
  if (dataDir) mkdirSync(dirname(dataDir), { recursive: true });
  const lite = dataDir ? new PGlite(dataDir) : new PGlite();
  await lite.waitReady;
  const wrap = (q: Pick<typeof lite, "query">): Queryable => ({
    query: async <T>(text: string, params?: unknown[]) => {
      const res = await q.query<T>(text, params);
      return { rows: res.rows };
    },
  });
  return {
    ...wrap(lite),
    exec: async (sql) => {
      await lite.exec(sql);
    },
    transaction: (fn) => lite.transaction((tx) => fn(wrap(tx))),
    close: () => lite.close(),
  };
}

/**
 * DATABASE_URL means Postgres. Without it, a local PGlite folder, so nothing needs installing.
 *
 * In production that fallback is a trap: a hosted container's disk is thrown away on the next
 * deploy, so every run would be lost without a word. Production therefore refuses to start
 * without a real database (set PGLITE_DIR on purpose to a persistent volume to opt out).
 */
export async function openDb(env: NodeJS.ProcessEnv = process.env): Promise<Db> {
  if (env.DATABASE_URL) return pgDb(env.DATABASE_URL);
  if (env.NODE_ENV === "production" && !env.PGLITE_DIR) {
    throw new Error(
      "DATABASE_URL is not set. In production the API needs a Postgres database; without one it would keep runs on a disk that is lost at the next deploy.",
    );
  }
  const dir = env.PGLITE_DIR ?? new URL("../.data/pglite", import.meta.url).pathname;
  return pgliteDb(dir);
}
