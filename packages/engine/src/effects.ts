import type { Rng } from "./prng";
import type {
  Cents,
  EffectDefinition,
  HiddenKey,
  SimState,
  SourceRef,
  StatTarget,
  Stats,
} from "./types";
import { HIDDEN_KEYS } from "./types";

/** JSON round trip: guarantees the state stays serializable and gives a deep copy. */
export function cloneState(state: SimState): SimState {
  return JSON.parse(JSON.stringify(state)) as SimState;
}

export const clamp = (x: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, x));

/**
 * Rounds to 4 decimals. Applied to hidden state after every step so that tiny
 * differences between JS engines cannot accumulate into visible divergence.
 */
export const quantize = (x: number): number => Math.round(x * 1e4) / 1e4;

export interface Adjustment {
  target: HiddenKey;
  delta: number;
  source: SourceRef;
  note: string;
}

/** One-off P&L / cash item produced by an effect this period. */
export interface LedgerEntry {
  type: "sale_revenue" | "sale_cost" | "expense" | "cash";
  /** Signed for "cash"; non-negative magnitude for the other types. */
  amount: Cents;
  /** True if cash moves this period. Otherwise a pending flow was created. */
  cashNow: boolean;
  source: SourceRef;
  note: string;
}

export interface EffectContext {
  adjustments: Adjustment[];
  ledger: LedgerEntry[];
}

export function newEffectContext(): EffectContext {
  return { adjustments: [], ledger: [] };
}

const isHidden = (target: StatTarget): target is HiddenKey =>
  (HIDDEN_KEYS as readonly string[]).includes(target);

/** Bounds and rounding per lever, so effects can never produce impossible state. */
function normalizeStat(target: StatTarget, value: number): number {
  switch (target) {
    case "price":
      return Math.max(100, Math.round(value));
    case "ingredientCost":
    case "wage":
    case "marketing":
    case "otherFixed":
    case "rent":
    case "shippingCost":
      return Math.max(0, Math.round(value));
    case "stockBuffer":
      return clamp(Math.round(value * 100) / 100, 0, 6);
    case "leadTime":
      return clamp(Math.round(value), 0, 10);
    case "employees":
    case "openHours":
      return Math.max(0, Math.round(value));
    case "hoursPerEmployee":
      return clamp(Math.round(value), 0, 60);
    case "throughput":
      return clamp(Math.round(value * 1e4) / 1e4, 0.5, 2);
    case "awareness":
    case "reputation":
    case "loyalty":
    case "morale":
      return quantize(clamp(value, 0, 100));
  }
}

/**
 * Applies one effect definition to the (already cloned) state. Ranges are sampled
 * with the supplied seeded stream. Records hidden-stat adjustments and one-off
 * ledger entries for the causal trace.
 */
export function applyEffect(
  state: SimState,
  effect: EffectDefinition,
  source: SourceRef,
  ctx: EffectContext,
  rng: Rng,
  t: number,
): void {
  switch (effect.kind) {
    case "stat": {
      const raw = rng.range(effect.value);
      // An effect on a lever the model does not have (shipping cost on a coffee shop) starts from 0.
      const current = state.stats[effect.target] ?? 0;
      const proposed = effect.mode === "add" ? current + raw : current * raw;
      const next = normalizeStat(effect.target, proposed);
      (state.stats as Stats)[effect.target] = next;
      if (isHidden(effect.target)) {
        ctx.adjustments.push({
          target: effect.target,
          delta: next - current,
          source,
          note: effect.note,
        });
      } else {
        state.provenance[effect.target] = source;
      }
      return;
    }
    case "demand_mod": {
      const factor = rng.range(effect.factor);
      state.demandMods.push({
        id: `${source.sourceId}@${t}`,
        factor,
        expiresAt: t + effect.duration,
        source,
        note: effect.note,
      });
      return;
    }
    case "sale": {
      const revenue = Math.max(0, Math.round(rng.range(effect.revenue)));
      const cost = effect.cost === undefined ? 0 : Math.max(0, Math.round(rng.range(effect.cost)));
      const delayed = (effect.cashDelay ?? 0) > 0;
      ctx.ledger.push({
        type: "sale_revenue",
        amount: revenue,
        cashNow: !delayed,
        source,
        note: effect.note,
      });
      if (delayed) {
        state.pending.push({
          dueAt: t + (effect.cashDelay ?? 0),
          amount: revenue,
          kind: "receivable",
          source,
          note: effect.note,
        });
      }
      if (cost > 0) {
        ctx.ledger.push({
          type: "sale_cost",
          amount: cost,
          cashNow: true,
          source,
          note: effect.note,
        });
      }
      return;
    }
    case "expense": {
      const amount = Math.max(0, Math.round(rng.range(effect.amount)));
      const delayed = (effect.cashDelay ?? 0) > 0;
      ctx.ledger.push({
        type: "expense",
        amount,
        cashNow: !delayed,
        source,
        note: effect.note,
      });
      if (delayed) {
        state.pending.push({
          dueAt: t + (effect.cashDelay ?? 0),
          amount: -amount,
          kind: "payable",
          source,
          note: effect.note,
        });
      }
      return;
    }
    case "cash": {
      const amount = Math.round(rng.range(effect.amount));
      ctx.ledger.push({ type: "cash", amount, cashNow: true, source, note: effect.note });
      return;
    }
  }
}
