import { businessOfFingerprint, resolveModel } from "@groundup/content";
import { ENGINE_VERSION, replayRun } from "@groundup/engine";
import type { BusinessType, RunRecord } from "@groundup/engine";
import type { SimulationExport } from "./schema";

/** The businesses a record can be. A new business is added here and in the schema. */
const BUSINESS_FLAGS: Record<BusinessType, true> = { coffee_shop: true, online_store: true };

export const BUSINESS_TYPES = Object.keys(BUSINESS_FLAGS) as BusinessType[];

/**
 * Which business a record is. Records made before there was a choice carry no type and are
 * coffee shops.
 */
export function businessOf(record: { initial: { businessType?: string } }): BusinessType {
  const type = record.initial.businessType;
  return BUSINESS_TYPES.find((t) => t === type) ?? "coffee_shop";
}

export class RejectedRun extends Error {
  constructor(readonly reason: string) {
    super(reason);
  }
}

/**
 * The server does not take a client's word for the numbers. For a simulation run it replays
 * the engine record and checks that every week matches what was sent. A forged or damaged
 * upload is rejected, so the analytics can be trusted.
 *
 * Returns true when verified. Returns false (and accepts) when the record came from a
 * different engine version, or from rules that are no longer kept, because replaying it here would
 * give different weeks.
 */
export function verifySimulation(data: SimulationExport): boolean {
  const { run, record } = data;
  if (!run || !record) throw new RejectedRun("A simulation upload needs a run and its record.");

  if (record.seed !== run.seed) throw new RejectedRun("The run and its record disagree (seed).");
  if (record.initial.locationId !== run.location) {
    throw new RejectedRun("The run and its record disagree (location).");
  }
  if (record.initial.startingCash !== run.startingCash) {
    throw new RejectedRun("The run and its record disagree (starting cash).");
  }
  if (data.weeks.length !== run.weeksPlayed) {
    throw new RejectedRun("The number of weeks does not match weeksPlayed.");
  }
  if (data.decisions.some((d) => d.week > Math.max(run.weeksPlayed, 1))) {
    throw new RejectedRun("A decision is in a week that was not played.");
  }

  if (record.engineVersion !== ENGINE_VERSION) return false;

  // Replay under the rules the run was played on, which may be an earlier release that is kept.
  // Rules that are not kept cannot be replayed: accepted unverified, like another engine version.
  const business = businessOf(record);
  if (record.modelHash) {
    const owner = businessOfFingerprint(record.modelHash);
    if (owner && owner !== business) {
      throw new RejectedRun("The record says one business but carries the rules of another.");
    }
  }
  const rules = resolveModel(business, record.modelHash);
  if (!rules.model) return false;

  let game;
  try {
    game = replayRun(record as unknown as RunRecord, rules.model);
  } catch {
    throw new RejectedRun("The record could not be replayed.");
  }

  if (game.results.length !== data.weeks.length || game.finalState.status !== run.status) {
    throw new RejectedRun("The replayed run does not match the weeks and outcome sent.");
  }
  game.results.forEach((result, i) => {
    const m = result.snapshot.metrics;
    const sent = data.weeks[i];
    if (
      !sent ||
      sent.cash !== (m.cash ?? 0) ||
      sent.customers !== (m.customers ?? 0) ||
      sent.revenue !== (m.revenue ?? 0) ||
      sent.profit !== (m.profit ?? 0)
    ) {
      throw new RejectedRun(`Week ${i + 1} does not match the replayed run.`);
    }
  });
  return true;
}
