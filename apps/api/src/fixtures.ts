import { coffeeShopModel, currentFingerprint, onlineStoreModel } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type { BusinessType, InitialConditions } from "@groundup/engine";
import {
  EXPORT_FORMAT,
  EXPORT_FORMAT_VERSION,
  computeHealth,
  runHeuristics,
} from "@groundup/metrics";
import type { ExportedDecision, ExportedWeek, RunExport } from "@groundup/metrics";

/**
 * Real runs for tests: played by the engine itself, then written out in the export format the
 * app produces. Predictions and log entries are made up, but the weeks come from the engine, so
 * the server's replay check has something true to compare against.
 */

export const LOCATIONS = Object.keys(coffeeShopModel.locations);
export const CHANNELS = Object.keys(onlineStoreModel.locations);

const MODELS = { coffee_shop: coffeeShopModel, online_store: onlineStoreModel } as const;

export function makeExport(args: {
  /** Which business to play. Default: the coffee shop. */
  business?: BusinessType;
  seed: string;
  location?: string;
  startingCash?: number;
  /** Which option to pick for every event: 0 = first. Default: the second. */
  optionIndex?: number;
  maxWeeks?: number;
  participant?: string;
  startedAt?: string;
  /** The rules fingerprint on the record. Default: the one in use. `null`: a run from before runs were stamped. */
  modelHash?: string | null;
}): RunExport {
  const business = args.business ?? "coffee_shop";
  const model = MODELS[business];
  const location = args.location ?? (Object.keys(model.locations)[0] as string);
  const initial: InitialConditions = {
    businessName: business === "coffee_shop" ? "Corner Bean" : "Hearth & Hand",
    businessType: business,
    locationId: location,
    startingCash: args.startingCash ?? 5_000_000,
    startDate: "2026-01-05",
  };
  const game = runGame({
    initial,
    seed: args.seed,
    model,
    maxPeriods: args.maxWeeks,
    policy: (state) =>
      state.activeEvents.map((event) => {
        const def = model.events.find((e) => e.id === event.definitionId)!;
        const option = def.options[Math.min(args.optionIndex ?? 1, def.options.length - 1)]!;
        return { eventInstanceId: event.instanceId, optionId: option.id };
      }),
  });

  const snapshots = game.results.map((r) => r.snapshot);
  const weeks: ExportedWeek[] = game.results.map((result, i) => {
    const m = result.snapshot.metrics;
    return {
      week: i + 1,
      cash: m.cash ?? 0,
      customers: m.customers ?? 0,
      revenue: m.revenue ?? 0,
      profit: m.profit ?? 0,
      health: computeHealth(snapshots.slice(0, i + 1)).overall.score,
      // What the findings showed that week, as the app records it.
      findings: runHeuristics(snapshots.slice(0, i + 1)).findings.map((f) => ({
        id: f.id,
        severity: f.severity,
      })),
    };
  });

  const verdicts = ["as_expected", "partly", "different", null] as const;
  const decisions: ExportedDecision[] = [];
  game.results.forEach((result, i) => {
    for (const applied of result.applied) {
      const n = decisions.length;
      const verdict = applied.automatic ? null : verdicts[n % verdicts.length]!;
      decisions.push({
        week: i + 1,
        event: applied.definitionId,
        option: applied.optionId,
        automatic: applied.automatic,
        predictedProfit: verdict ? "up" : null,
        predictedCustomers: verdict ? "flat" : null,
        actualProfit: verdict ? "up" : null,
        actualCustomers: verdict ? "flat" : null,
        verdict,
        reflection: verdict === "different" ? "smaller change" : null,
      });
    }
  });

  const startedAt = args.startedAt ?? "2026-02-01T10:00:00.000Z";
  const t = (minute: number) => new Date(Date.parse(startedAt) + minute * 60_000).toISOString();
  return {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: "2026-02-01T11:00:00.000Z",
    participant: args.participant ?? "",
    versions: {
      engine: game.record.engineVersion,
      content: "test",
      ...(args.modelHash === null ? {} : { model: args.modelHash ?? currentFingerprint(business) }),
    },
    run: {
      seed: args.seed,
      startedAt,
      status: game.finalState.status,
      weeksPlayed: game.results.length,
      runLengthWeeks: model.params.runLengthWeeks,
      location,
      startingCash: initial.startingCash,
    },
    weeks,
    decisions,
    record: {
      ...game.record,
      ...(args.modelHash === null
        ? {}
        : { modelHash: args.modelHash ?? currentFingerprint(business) }),
    },
    log: [
      { t: t(0), name: "session_started", session: "s1" },
      { t: t(2), name: "run_started", session: "s1", run: startedAt },
      { t: t(4), name: "explain_opened", session: "s1", run: startedAt },
      { t: t(5), name: "decision_deferred", session: "s1", run: startedAt },
      { t: t(30), name: "week_finished", session: "s1", run: startedAt, data: { week: 1 } },
    ],
  };
}

let counter = 0;
/** A fresh random-looking uuid, valid for the schema. */
export function uuid(): string {
  counter += 1;
  return `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`;
}
