import { noteConcepts } from "@groundup/content";
import type { ConceptId } from "@groundup/content";
import { HIDDEN_KEYS } from "@groundup/engine";
import type { DriverSource, Effect, TraceMetric } from "@groundup/engine";
import { coffeeProfile } from "./business";
import type { BusinessProfile } from "./business";
import { formatMoney } from "./format";

/**
 * Turns the engine's causal trace into rows the UI can show (UX_SPEC.md §11).
 *
 * The engine produces only keys and numbers. All wording comes from the content strings,
 * and no number is invented here: a row's value is the engine's contribution, converted
 * into the unit people read it in.
 */

export type DriverUnit = "pts" | "usd" | "count";

export interface DriverRow {
  id: string;
  label: string;
  /** In display units: percentage points, dollars, or a plain count. */
  value: number;
  unit: DriverUnit;
  source: DriverSource;
  conceptId?: ConceptId;
}

const MONEY_METRICS = new Set<TraceMetric>(["cash", "revenue", "profit"]);

const METRIC_LABEL: Partial<Record<TraceMetric, string>> = {
  revenue: "Revenue",
  profit: "Profit",
  cash: "Cash",
  awareness: "Awareness",
  reputation: "Reputation",
  loyalty: "Loyalty",
  morale: "Team morale",
};

export const metricLabel = (
  metric: TraceMetric,
  business: BusinessProfile = coffeeProfile,
): string => (metric === "customers" ? business.words.customers : (METRIC_LABEL[metric] ?? metric));

/** How an effect's drivers are expressed. */
export function effectUnit(effect: Effect): DriverUnit {
  if (MONEY_METRICS.has(effect.metric)) return "usd";
  if (effect.metric === "customers") return effect.before > 0 ? "pts" : "count";
  if ((HIDDEN_KEYS as readonly string[]).includes(effect.metric)) return "pts";
  return "count";
}

function toDisplay(effect: Effect, unit: DriverUnit, contribution: number): number {
  if (unit === "usd") return contribution / 100;
  // Customer drivers are shown as points of last week's customers: "-9.6 pts".
  if (unit === "pts" && effect.metric === "customers") return (contribution / effect.before) * 100;
  return contribution;
}

/** Below this size a row is noise (rounding), not an explanation. */
const MIN_VISIBLE: Record<DriverUnit, number> = { pts: 0.05, usd: 1, count: 0.5 };

/** Drivers of an effect, largest first, with same-labelled drivers merged. */
export function driverRows(effect: Effect, business: BusinessProfile = coffeeProfile): DriverRow[] {
  const unit = effectUnit(effect);
  const merged = new Map<string, DriverRow>();

  for (const driver of effect.drivers) {
    const value = toDisplay(effect, unit, driver.contribution);
    const label = business.t(`note.${driver.note}`);
    const existing = merged.get(label);
    if (existing) {
      existing.value += value;
      continue;
    }
    const conceptId = noteConcepts[driver.note] as ConceptId | undefined;
    merged.set(label, {
      id: `${driver.source}:${driver.sourceId}:${driver.note}`,
      label,
      value,
      unit,
      source: driver.source,
      ...(conceptId ? { conceptId } : {}),
    });
  }

  return [...merged.values()]
    .filter((row) => Math.abs(row.value) >= MIN_VISIBLE[unit])
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
}

/** One plain sentence that restates the effect, for screen readers and as a text summary. */
export function summarizeEffect(
  effect: Effect,
  rows: readonly DriverRow[] = driverRows(effect),
  business: BusinessProfile = coffeeProfile,
): string {
  const name = metricLabel(effect.metric, business);
  const delta = effect.delta;
  if (delta === 0) return `${name} was unchanged.`;
  const verb = delta > 0 ? "rose" : "fell";
  const unit = effectUnit(effect);

  let amount: string;
  if (unit === "usd") amount = formatMoney(Math.abs(delta));
  else if (unit === "pts" && effect.metric === "customers") {
    amount = `${Math.abs((delta / effect.before) * 100).toFixed(0)}%`;
  } else if (unit === "pts") amount = `${Math.abs(delta).toFixed(1)} points`;
  else amount = `${Math.abs(Math.round(delta))}`;

  // "Biggest driver: <label>" works for any label, so labels need not be grammatical in a sentence.
  const top = rows.find((r) => Math.sign(r.value) === Math.sign(delta));
  const because = top ? ` Biggest driver: ${top.label}.` : "";
  return `${name} ${verb} ${amount}.${because}`;
}

/**
 * Merges several weeks of an additive effect (profit or cash) into one. Each week's delta is
 * the change since the week before, so the deltas add up to the final value, and the merged
 * drivers explain the whole run, not just one week.
 */
export function combineEffects(effects: readonly Effect[]): Effect | null {
  const first = effects[0];
  const last = effects[effects.length - 1];
  if (!first || !last) return null;
  const byKey = new Map<string, Effect["drivers"][number]>();
  for (const effect of effects) {
    for (const driver of effect.drivers) {
      const key = `${driver.source}:${driver.sourceId}:${driver.note}`;
      const existing = byKey.get(key);
      if (existing) existing.contribution += driver.contribution;
      else byKey.set(key, { ...driver });
    }
  }
  return {
    metric: first.metric,
    before: first.before,
    after: last.after,
    delta: effects.reduce((acc, e) => acc + e.delta, 0),
    drivers: [...byKey.values()],
  };
}
