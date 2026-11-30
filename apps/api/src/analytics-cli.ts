import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildReport, renderReport } from "./analytics";
import { openDb } from "./db";
import { migrate } from "./migrate";
import type { ReportSource } from "./analytics";
import { BUSINESS_TYPES } from "./verify";

/**
 * pnpm db:analytics [--source player|playtest|synthetic|all] [--business coffee_shop|online_store]
 *                    [--json report.json]
 * Without --source: real people only (player and playtest), never synthetic testers.
 * Reads straight from the database named by DATABASE_URL (or the local PGlite folder).
 */
const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const SOURCES = ["player", "playtest", "synthetic", "all"];
const source = flag("--source");
if (source !== undefined && !SOURCES.includes(source)) {
  console.error("--source must be player, playtest, synthetic or all");
  process.exit(2);
}

const business = flag("--business");
if (business !== undefined && !BUSINESS_TYPES.some((t) => t === business)) {
  console.error(`--business must be one of: ${BUSINESS_TYPES.join(", ")}`);
  process.exit(2);
}

const db = await openDb();
await migrate(db);
const report = await buildReport(db, {
  ...(source ? { source: source as ReportSource } : {}),
  ...(business ? { business } : {}),
});
console.log(renderReport(report));
const jsonPath = flag("--json");
if (jsonPath) {
  const out = resolve(process.env.INIT_CWD ?? process.cwd(), jsonPath);
  writeFileSync(out, JSON.stringify(report, null, 2) + "\n");
  console.log(`\nSaved ${out}`);
}
await db.close();
