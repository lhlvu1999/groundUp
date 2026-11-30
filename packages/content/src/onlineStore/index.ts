import type { BudgetOption } from "../budgets";
import type { ModelDefinition } from "@groundup/engine";
import { channels } from "./channels";
import { adCostsRise } from "./events/adCostsRise";
import { bulkMaterialsDeal } from "./events/bulkMaterialsDeal";
import { copycatSeller } from "./events/copycatSeller";
import { damagedShipment } from "./events/damagedShipment";
import { platformFeeRise } from "./events/platformFeeRise";
import { repeatCustomerRewards } from "./events/repeatCustomerRewards";
import { shippingRateIncrease } from "./events/shippingRateIncrease";
import { supplierDelay } from "./events/supplierDelay";
import { valentinesRush } from "./events/valentinesRush";
import { viralPost } from "./events/viralPost";
import { wholesaleOffer } from "./events/wholesaleOffer";
import { onlineStoreParams } from "./params";

export { onlineStoreParams } from "./params";
export { channels } from "./channels";

/** The eleven online-store events, in teaching order (ONLINE_STORE_PLAN.md O2, O7). */
export const onlineStoreEvents = [
  shippingRateIncrease,
  viralPost,
  adCostsRise,
  damagedShipment,
  platformFeeRise,
  valentinesRush,
  wholesaleOffer,
  supplierDelay,
  copycatSeller,
  repeatCustomerRewards,
  bulkMaterialsDeal,
];

export const onlineStoreModel: ModelDefinition = {
  params: onlineStoreParams,
  locations: channels,
  events: onlineStoreEvents,
};

/**
 * Starting budgets for the store: a handmade store needs far less than a shop with rent and
 * equipment. Hard is $6,500 (O7). It was $5,250 before the store held stock (O6 chose that
 * from the beginner-like testers); stock ties up cash on a shelf, which the old accounting
 * did not charge until the sale, so the same budget became much harder (83% of the scripted
 * bots ran out of cash). $6,500 puts them at 36% (band: 25% to 60%). The store is very
 * sensitive to this one number ($6,000 gives 58%, $7,000 gives 17%), so it is the first thing
 * to revisit after the online-seller review.
 */
export const onlineStoreBudgets: readonly BudgetOption[] = [
  { id: "hard", label: "Hard", startingCash: 650000 },
  { id: "normal", label: "Normal", startingCash: 1_000_000 },
  { id: "easy", label: "Easy", startingCash: 2_000_000 },
];
