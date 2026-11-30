import { ENGINE_VERSION, step } from "@groundup/engine";
import type { Cents, ModelDefinition, SimState, Stats } from "@groundup/engine";
import { coffeeProfile } from "./business";
import type { BusinessProfile } from "./business";
import { formatMoney, formatMoneyPrecise } from "./format";

/**
 * "What happens if you do nothing" (PRODUCT_SPEC.md §9 step 3).
 *
 * This is not a guess and not generated text: it is the engine's own forecast. The game is
 * simulated forward twice from the current state with the same seed (so the luck is
 * identical): once with the event left unanswered, once as if it had never happened. The
 * difference is the event's effect, in the product's own numbers.
 *
 * It is an estimate (later events and the player's other decisions are not included), and
 * the UI says so.
 */

export interface LeverChange {
  key: keyof Stats;
  label: string;
  /** What it would be without the event. */
  from: number;
  /** What it becomes if the event goes unanswered. */
  to: number;
  kind: "money" | "count";
}

export interface Forecast {
  /** How many weeks were simulated (fewer if the run ends first). */
  weeks: number;
  /** Total profit difference over those weeks. */
  profit: Cents;
  /** Total customers difference over those weeks. */
  customers: number;
  /** Cash difference at the end. */
  cash: Cents;
  leverChanges: LeverChange[];
}

export function forecastDoNothing(args: {
  business?: BusinessProfile;
  state: SimState;
  instanceId: string;
  model: ModelDefinition;
  seed: string;
  horizon?: number;
}): Forecast {
  const { state, instanceId, model, seed } = args;
  const horizon = args.horizon ?? 8;

  // The same game, but the event never happened.
  const without: SimState = JSON.parse(JSON.stringify(state)) as SimState;
  without.activeEvents = without.activeEvents.filter((e) => e.instanceId !== instanceId);

  let a = state;
  let b = without;
  let weeks = 0;
  let profit = 0;
  let customers = 0;
  let afterOneA: SimState | null = null;
  let afterOneB: SimState | null = null;

  while (weeks < horizon && a.status === "running" && b.status === "running") {
    const ra = step({ state: a, decisions: [], seed, engineVersion: ENGINE_VERSION, model });
    const rb = step({ state: b, decisions: [], seed, engineVersion: ENGINE_VERSION, model });
    profit += (ra.snapshot.metrics.profit ?? 0) - (rb.snapshot.metrics.profit ?? 0);
    customers += (ra.snapshot.metrics.customers ?? 0) - (rb.snapshot.metrics.customers ?? 0);
    if (weeks === 0) {
      afterOneA = ra.state;
      afterOneB = rb.state;
    }
    a = ra.state;
    b = rb.state;
    weeks++;
  }

  const leverChanges: LeverChange[] = [];
  if (afterOneA && afterOneB) {
    for (const lever of (args.business ?? coffeeProfile).levers) {
      const from = afterOneB.stats[lever.key] ?? 0;
      const to = afterOneA.stats[lever.key] ?? 0;
      if (from !== to) leverChanges.push({ ...lever, from, to });
    }
  }

  return { weeks, profit, customers, cash: a.cash - b.cash, leverChanges };
}

/** Thresholds below which a difference is not worth saying out loud. */
const MIN_PROFIT: Cents = 2_500; // $25
const MIN_CUSTOMERS = 15;

export interface ForecastText {
  /** Short, for a card: "−$1,300 profit over 8 weeks". Null when there is little to say. */
  headline: string | null;
  profit: string | null;
  customers: string | null;
}

export function describeForecast(
  forecast: Forecast,
  business: BusinessProfile = coffeeProfile,
): ForecastText {
  const span = `over the next ${forecast.weeks} week${forecast.weeks === 1 ? "" : "s"}`;
  const profit =
    Math.abs(forecast.profit) >= MIN_PROFIT
      ? `${formatMoney(forecast.profit, { signed: true })} profit ${span}`
      : null;
  const customers =
    Math.abs(forecast.customers) >= MIN_CUSTOMERS
      ? `About ${Math.round(Math.abs(forecast.customers)).toLocaleString("en-US")} ${
          forecast.customers < 0 ? "fewer" : "more"
        } ${business.words.customersLower} ${span}`
      : null;
  return { headline: profit ?? customers, profit, customers };
}

export function formatLever(change: LeverChange, value: number): string {
  return change.kind === "money" ? formatMoneyPrecise(value) : String(value);
}
