import { openDb } from "./db";
import { migrate } from "./migrate";
import { purgeRuns } from "./purge";
import type { PurgeScope } from "./purge";

/**
 * pnpm db:purge --days 365 [--source real|player|playtest|synthetic|all] [--yes]
 *
 * Removes runs received more than --days days ago (data retention). Without --yes it only
 * says what it would remove. Default source: real people (player and playtest).
 */
const args = process.argv.slice(2);
const flag = (name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

const SCOPES = ["real", "player", "playtest", "synthetic", "all"];
const days = Number(flag("--days"));
const scope = flag("--source") ?? "real";
if (!Number.isInteger(days) || days < 1) {
  console.error("Usage: pnpm db:purge --days <whole number, at least 1> [--source ...] [--yes]");
  process.exit(2);
}
if (!SCOPES.includes(scope)) {
  console.error(`--source must be one of: ${SCOPES.join(", ")}`);
  process.exit(2);
}

const db = await openDb();
await migrate(db);
const result = await purgeRuns(db, {
  olderThanDays: days,
  scope: scope as PurgeScope,
  apply: args.includes("--yes"),
});
const when = `received more than ${days} day(s) ago`;
const what = `${result.runs} ${result.scope} run(s) ${when}`;
if (result.runs === 0) console.log(`Nothing to remove: no ${result.scope} runs ${when}.`);
else if (result.applied)
  console.log(`Removed ${what} (oldest ${result.oldest}, newest ${result.newest}).`);
else
  console.log(
    `Would remove ${what} (oldest ${result.oldest}, newest ${result.newest}). Run again with --yes to delete.`,
  );
await db.close();
