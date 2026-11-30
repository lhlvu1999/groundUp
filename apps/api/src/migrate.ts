import { readdirSync, readFileSync } from "node:fs";
import type { Db } from "./db";

const DIR = new URL("../migrations/", import.meta.url);

/**
 * Applies every migration in `migrations/` that has not run yet, in file-name order.
 * Safe to run on every start. Returns the names it applied.
 */
export async function migrate(db: Db, dir: URL = DIR): Promise<string[]> {
  await db.exec(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name text PRIMARY KEY,
       applied_at timestamptz NOT NULL DEFAULT now()
     )`,
  );
  const done = new Set(
    (await db.query<{ name: string }>("SELECT name FROM schema_migrations")).rows.map(
      (r) => r.name,
    ),
  );
  const applied: string[] = [];
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = readFileSync(new URL(file, dir), "utf8");
    // One batch: the migration and its record succeed or fail together.
    await db.exec(`${sql}\n;INSERT INTO schema_migrations (name) VALUES ('${file}');`);
    applied.push(file);
  }
  return applied;
}
