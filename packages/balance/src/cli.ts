/**
 * Balance CLI.
 *
 *   pnpm --filter @groundup/balance balance                  full report (5,040 games)
 *   pnpm --filter @groundup/balance balance --seeds 20       smaller run
 *   pnpm --filter @groundup/balance balance:check            exits 1 if any band is violated
 *
 * Options: --seeds N (per location x budget x strategy), --event-seeds N, --check,
 *          --json FILE, --out FILE, --business coffee_shop|online_store (default: every business)
 *
 * Each business is played and checked against its own bands; --check fails if any business
 * breaks one.
 */
import { writeFileSync } from "node:fs";
import { checkBands } from "./bands";
import type { Violation } from "./bands";
import { typicalBotGoalShare } from "./profit";
import { analyzeEvents, buildReport, formatReport } from "./report";
import type { BalanceReport } from "./report";
import { runMonteCarlo } from "./simulate";
import { targetFor, targets } from "./target";

interface Args {
  seeds: number;
  eventSeeds: number;
  check: boolean;
  json?: string;
  out?: string;
  business?: string;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { seeds: 112, eventSeeds: 40, check: false };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = argv[i + 1];
    switch (flag) {
      case "--seeds":
        args.seeds = Number(value);
        i++;
        break;
      case "--event-seeds":
        args.eventSeeds = Number(value);
        i++;
        break;
      case "--check":
        args.check = true;
        break;
      case "--json":
        if (value) args.json = value;
        i++;
        break;
      case "--out":
        if (value) args.out = value;
        i++;
        break;
      case "--business":
        if (value) args.business = value;
        i++;
        break;
      default:
        throw new Error(`Unknown option: ${flag}`);
    }
  }
  if (!Number.isInteger(args.seeds) || args.seeds < 1)
    throw new Error("--seeds must be a positive integer");
  if (!Number.isInteger(args.eventSeeds) || args.eventSeeds < 1) {
    throw new Error("--event-seeds must be a positive integer");
  }
  return args;
}

const args = parseArgs(process.argv.slice(2));
const started = Date.now();
const chosen = args.business ? [targetFor(args.business)] : targets;

let totalGames = 0;
let totalViolations = 0;
const texts: string[] = [];
const json: Record<string, { report: BalanceReport; violations: Violation[] }> = {};

for (const target of chosen) {
  const runs = runMonteCarlo({ target, seedsPerCombo: args.seeds });
  const partial = buildReport(runs, args.seeds, { target });
  const report: BalanceReport = {
    ...partial,
    events: analyzeEvents({ target, seeds: args.eventSeeds }),
  };
  const violations = checkBands(report, target.bands);
  const goalShare = typicalBotGoalShare(target, 30);
  const [goalMin, goalMax] = target.goalReachBand;
  if (goalShare < goalMin || goalShare > goalMax) {
    violations.push({
      rule: "goal-reach",
      message: `${Math.round(goalShare * 100)}% of typical bots reach the goal at the Normal budget; the target is ${Math.round(goalMin * 100)}% to ${Math.round(goalMax * 100)}%`,
    });
  }
  totalGames += runs.length;
  totalViolations += violations.length;
  json[target.id] = { report, violations };

  const summary =
    violations.length === 0
      ? `All ${target.label.toLowerCase()} balance bands pass.`
      : `${violations.length} ${target.label.toLowerCase()} balance band violation(s):\n${violations.map((v) => `  [${v.rule}] ${v.message}`).join("\n")}`;
  texts.push(
    `=== ${target.label} ===\n${formatReport(report)}\n\nGoal: ${Math.round(goalShare * 100)}% of typical bots reach it at the Normal budget (target ${Math.round(goalMin * 100)}% to ${Math.round(goalMax * 100)}%).\n${summary}`,
  );
}

const seconds = ((Date.now() - started) / 1000).toFixed(1);
const overall =
  totalViolations === 0
    ? "\nAll balance bands pass."
    : `\n${totalViolations} balance band violation(s) in total.`;
const output = texts.join("\n\n");

console.log(`${output}\n${overall}\n\n(${totalGames} games + event analysis in ${seconds}s)`);

if (args.out) writeFileSync(args.out, `${output}\n${overall}\n`);
if (args.json) writeFileSync(args.json, JSON.stringify(json, null, 2));
if (args.check && totalViolations > 0) process.exit(1);
