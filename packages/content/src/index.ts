/**
 * Authored content: locations, events, parameters (each with a source and confidence),
 * display strings, and the lint that checks them. See ENGINE_SPEC.md §3.5-3.6 and
 * STAGE0_PLAN.md M2.
 */
import type { ModelDefinition } from "@groundup/engine";
import { baristaRaise } from "./events/baristaRaise";
import { cateringOrder } from "./events/cateringOrder";
import { coldSnap } from "./events/coldSnap";
import { competitorPromo } from "./events/competitorPromo";
import { espressoBreakdown } from "./events/espressoBreakdown";
import { loyaltyProgram } from "./events/loyaltyProgram";
import { saturdayRush } from "./events/saturdayRush";
import { slowWeekPayroll } from "./events/slowWeekPayroll";
import { supplierPriceIncrease } from "./events/supplierPriceIncrease";
import { viralReview } from "./events/viralReview";
import { locations } from "./locations";
import { coffeeShopParams } from "./params";

export const CONTENT_VERSION = "0.5.0";

export { coffeeShopParams, metaFor } from "./params";
export { locations } from "./locations";
export { budgets } from "./budgets";
export {
  channels,
  onlineStoreBudgets,
  onlineStoreEvents,
  onlineStoreModel,
  onlineStoreParams,
} from "./onlineStore";
export {
  archivedModels,
  businessOfFingerprint,
  canonicalJson,
  currentFingerprint,
  currentModel,
  modelFingerprint,
  resolveModel,
} from "./versions";
export type { ArchivedModel, ModelStatus, ResolvedModel } from "./versions";
export { GOAL_COST_COVERAGE } from "./goal";
export type { BudgetOption } from "./budgets";
export { dominates, estimateImpact, findDominatedOptions } from "./lint";
export type { DominanceFinding, ImpactDim, ImpactVector } from "./lint";
export { validateEvent, validateModel } from "./validate";
export {
  conceptIds,
  conceptText,
  noteConcepts,
  renderTemplate,
  strings,
  text,
  textFor,
} from "./strings";
export { onlineStoreStrings } from "./onlineStore/strings";
export type { ConceptId, ReadingLevel } from "./strings";

/** The ten Stage 0 events, in teaching order (STAGE0_PLAN.md §5). */
export const coffeeShopEvents = [
  supplierPriceIncrease,
  saturdayRush,
  baristaRaise,
  competitorPromo,
  cateringOrder,
  espressoBreakdown,
  coldSnap,
  viralReview,
  slowWeekPayroll,
  loyaltyProgram,
];

export const coffeeShopModel: ModelDefinition = {
  params: coffeeShopParams,
  locations,
  events: coffeeShopEvents,
};
