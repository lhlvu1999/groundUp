import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { SHARE_CONSENT_VERSION, isRunExport, redactForSharing } from "@groundup/metrics";
import { openDb } from "./db";
import { migrate } from "./migrate";
import { submissionSchema } from "./schema";
import { saveRun } from "./store";
import { RejectedRun } from "./verify";

/**
 * pnpm db:import playtest/exports [--source playtest|synthetic]
 * Loads exported .json files (default source "playtest"; "synthetic" for synthetic testers). Safe to repeat: a file that
 * is already in the database is skipped. The business name is removed; the label (P03) is kept.
 */

/** The same run always gets the same id, so importing twice stores it once. */
function stableUuid(seed: string): string {
  const h = createHash("sha256").update(seed).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

const args = process.argv.slice(2);
const sourceAt = args.indexOf("--source");
const source = sourceAt >= 0 ? args[sourceAt + 1] : "playtest";
if (source !== "playtest" && source !== "synthetic") {
  console.error("--source must be playtest or synthetic");
  process.exit(2);
}
const target = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--source");
if (!target) {
  console.error("Usage: pnpm db:import <folder of exported .json files>");
  process.exit(2);
}
const folder = resolve(process.env.INIT_CWD ?? process.cwd(), target);
if (!statSync(folder).isDirectory()) {
  console.error(`${folder} is not a folder`);
  process.exit(2);
}

const db = await openDb();
await migrate(db);

let added = 0;
let skipped = 0;
let failed = 0;
for (const file of readdirSync(folder)
  .filter((f) => f.endsWith(".json"))
  .sort()) {
  try {
    const raw: unknown = JSON.parse(readFileSync(join(folder, file), "utf8"));
    if (!isRunExport(raw)) throw new Error("not a run export");
    const label = raw.participant;
    const data = redactForSharing(raw);
    const parsed = submissionSchema.parse({
      clientRunId: stableUuid(`${label}|${raw.run?.startedAt ?? file}|${raw.run?.seed ?? ""}`),
      consentVersion: SHARE_CONSENT_VERSION,
      mode: "simulation",
      export: { ...data, participant: label },
    });
    const saved = await saveRun(db, parsed, { source, participantLabel: label });
    if (saved.existed) skipped++;
    else added++;
  } catch (error) {
    failed++;
    const why =
      error instanceof RejectedRun
        ? error.reason
        : error instanceof Error
          ? error.message.split("\n")[0]
          : "error";
    console.error(`  ${file}: ${why}`);
  }
}
console.log(`imported ${added}, already there ${skipped}, failed ${failed}`);
await db.close();
process.exit(failed > 0 ? 1 : 0);
