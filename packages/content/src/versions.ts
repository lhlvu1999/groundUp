import type { BusinessType, ModelDefinition } from "@groundup/engine";
import { coffeeShopModel } from "./index";
import { onlineStoreModel } from "./onlineStore";
import { ARCHIVED_MODELS } from "./archive.generated";

/**
 * Which rules a run was played under (ENGINE_SPEC.md §3.3).
 *
 * A run is replayed from its decisions, so it only means the same thing under the same model. Each
 * run is stamped with a fingerprint of the model it started on, worked out from the model's actual
 * content (nobody has to remember to bump a number). When the model is later changed, the old one
 * stays in the archive, so an old run still replays to exactly what it did.
 *
 * The archive only grows when someone releases (`pnpm models:release`), not on every tweak made while
 * tuning. A run started on a model that was changed before it was released cannot be replayed
 * any more, and says so (status "unavailable") instead of showing wrong numbers.
 */

/** A stable text for a value: object keys in order, so the same content always gives the same text. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

/** A 53-bit hash (cyrb53): not a security measure, just a name for "this exact content". */
function cyrb53(text: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

const cache = new WeakMap<object, string>();

/** The name of a model's exact content, such as "m-1a2b3c4d5e6f7". */
export function modelFingerprint(model: ModelDefinition): string {
  const known = cache.get(model);
  if (known) return known;
  const hash = `m-${cyrb53(canonicalJson(model)).toString(16).padStart(14, "0")}`;
  cache.set(model, hash);
  return hash;
}

/** The model new runs of a business are played on. */
export function currentModel(business: BusinessType): ModelDefinition {
  return business === "online_store" ? onlineStoreModel : coffeeShopModel;
}

export function currentFingerprint(business: BusinessType): string {
  return modelFingerprint(currentModel(business));
}

export type ModelStatus =
  /** The run was played on the model in use now. */
  | "current"
  /** Played on an earlier release, which is kept so it still replays exactly. */
  | "archived"
  /** Saved before runs were stamped: replayed on the current model, as it always was. */
  | "unpinned"
  /** Stamped with a model that is neither current nor kept: it cannot be replayed. */
  | "unavailable";

export interface ResolvedModel {
  status: ModelStatus;
  /** The model to replay with; null when unavailable. */
  model: ModelDefinition | null;
}

/** Finds the model a run was played on, from the fingerprint stamped on its record. */
export function resolveModel(
  business: BusinessType,
  fingerprint?: string | null,
  /** The kept releases to look in; only tests pass their own. */
  archive: readonly ArchivedModel[] = ARCHIVED_MODELS,
): ResolvedModel {
  const current = currentModel(business);
  if (fingerprint === undefined || fingerprint === null) {
    return { status: "unpinned", model: current };
  }
  if (fingerprint === modelFingerprint(current)) return { status: "current", model: current };
  const kept = archive.find((m) => m.business === business && m.hash === fingerprint);
  return kept ? { status: "archived", model: kept.model } : { status: "unavailable", model: null };
}

/**
 * Which business a fingerprint belongs to, if it is one we know (in use or kept), else null. Lets a
 * server tell "rules we no longer have" from "a record that contradicts itself".
 */
export function businessOfFingerprint(
  fingerprint: string,
  archive: readonly ArchivedModel[] = ARCHIVED_MODELS,
): BusinessType | null {
  for (const business of ["coffee_shop", "online_store"] as const) {
    if (fingerprint === currentFingerprint(business)) return business;
  }
  return archive.find((m) => m.hash === fingerprint)?.business ?? null;
}

export interface ArchivedModel {
  business: BusinessType;
  hash: string;
  contentVersion: string;
  model: ModelDefinition;
}

/** What is kept, for the release command and its checks. */
export function archivedModels(): readonly ArchivedModel[] {
  return ARCHIVED_MODELS;
}
