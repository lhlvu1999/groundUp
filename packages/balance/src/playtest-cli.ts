/**
 * Playtest summary CLI.
 *
 *   pnpm playtest:summary playtest/exports            every .json file in the folder
 *   pnpm playtest:summary p01.json p02.json           specific files
 *   pnpm playtest:summary playtest/exports --json out.json
 *
 * Prints completion (A1), prediction accuracy and time at the screen for the group.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { renderSummary, summarizeExports } from "@groundup/metrics";
import { parseExports, parsePlaytestArgs } from "./playtest";

const { inputs, jsonOut } = parsePlaytestArgs(process.argv.slice(2));

if (inputs.length === 0) {
  console.error("Usage: pnpm playtest:summary <folder or .json files...> [--json out.json]");
  process.exit(2);
}

// pnpm runs scripts inside the package folder, so paths are relative to where the user typed them.
const base = process.env.INIT_CWD ?? process.cwd();
const paths: string[] = [];
for (const input of inputs) {
  const full = resolve(base, input);
  if (statSync(full).isDirectory()) {
    for (const name of readdirSync(full).sort()) {
      if (name.endsWith(".json")) paths.push(join(full, name));
    }
  } else {
    paths.push(full);
  }
}

const { exports, problems } = parseExports(
  paths.map((p) => ({ name: p, text: readFileSync(p, "utf8") })),
);
for (const problem of problems) console.error(`Skipped ${problem}`);
if (exports.length === 0) {
  console.error("No usable exports found.");
  process.exit(1);
}

const summary = summarizeExports(exports);
console.log(renderSummary(summary));
if (jsonOut) writeFileSync(resolve(base, jsonOut), JSON.stringify(summary, null, 2));
