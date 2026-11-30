import { deleteByLabel } from "./delete-label";
import { openDb } from "./db";
import { migrate } from "./migrate";

/**
 * pnpm db:delete --label P03 [--yes]
 *
 * Deletes everything stored for one participant's label (a facilitator's export, loaded with
 * pnpm db:import). Without --yes it only says what it would remove, so check it is the right
 * participant first. Runs a player shared from the app carry no label and are not touched: the
 * player removes those with the token the app keeps.
 */
const args = process.argv.slice(2);
const at = args.indexOf("--label");
const label = at >= 0 ? args[at + 1] : undefined;
if (!label || label.startsWith("--")) {
  console.error("Usage: pnpm db:delete --label <participant label, such as P03> [--yes]");
  process.exit(2);
}

const db = await openDb();
await migrate(db);
try {
  const result = await deleteByLabel(db, { label, apply: args.includes("--yes") });
  const casing =
    result.storedLabels.length > 0 && result.storedLabels.some((l) => l !== result.label)
      ? ` (stored as ${result.storedLabels.join(", ")})`
      : "";
  if (result.runs === 0) {
    console.log(
      `Nothing to remove: no run is labelled ${result.label}. Labels are matched as a whole, ignoring capital letters.`,
    );
  } else {
    const what = `${result.runs} run(s) labelled ${result.label}${casing}, ${result.sources.join(" and ")}, received ${result.oldest === result.newest ? result.oldest : `${result.oldest} to ${result.newest}`}`;
    console.log(
      result.applied ? `Removed ${what}.` : `Would remove ${what}. Run again with --yes to delete.`,
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "Could not delete");
  process.exitCode = 2;
} finally {
  await db.close();
}
