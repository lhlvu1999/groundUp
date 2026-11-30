import {
  budgets as coffeeBudgets,
  coffeeShopModel,
  onlineStoreBudgets,
  onlineStoreModel,
  textFor,
} from "@groundup/content";
import type { BudgetOption } from "@groundup/content";
import type { BusinessType, ModelDefinition, SimState, Stats } from "@groundup/engine";

/**
 * Everything the screens need to know about WHICH business is being played: its model, budgets,
 * and the words for things (a coffee shop has customers and rent; an online store has orders and
 * channel fees). Screens take their wording from here instead of writing "customers" or "shop"
 * themselves, so a second business does not mean a second copy of every screen
 * (ONLINE_STORE_PLAN.md O4).
 *
 * The event and driver wording lives in @groundup/content (`textFor`); this file holds the
 * wording that belongs to the screens.
 */

export interface LeverSpec {
  key: keyof Stats;
  label: string;
  kind: "money" | "count";
}

export interface BusinessWords {
  /** "shop" or "store", for sentences such as "what the shop costs to run". */
  place: string;
  /** What the engine calls customers served: "Customers" or "Orders". */
  customers: string;
  customersLower: string;
  /** "Customers last week" or "Orders last week". */
  customersLastWeek: string;
  /** What you pick at setup: "Location" or "Sales channel". */
  site: string;
  siteQuestion: string;
  /** The four ratings on a site card. */
  ratings: {
    traffic: string;
    cost: string;
    costHint: string;
    competition: string;
    growth: string;
  };
  /** "Monthly rent" or "Monthly channel fee". */
  monthlyCost: string;
  /** The team row on the meet screen. */
  teamRow: string;
  unitCost: string;
  unitMargin: string;
  waitLabel: string;
  /** "1.4 minutes" or "1.4 days". */
  waitValue: (value: number) => string;
  busyLabel: string;
  lostLabel: string;
  fixedLabel: string;
  /** The names of the lines in "Where the money went" that differ by business. */
  moneyLines: {
    /** What the items sold cost: "Ingredients" or "Materials". */
    product: string;
    /** The fee on each sale: "Card fees" or "Payment fees". */
    fees: string;
    /** "Rent" or "Channel fee". */
    rent: string;
    /** "Marketing" or "Ads". */
    marketing: string;
  };
  /** Shown before the first week: what the business starts with in customers. */
  noCustomersYet: string;
  /** "New shops usually lose money at first." */
  newBusinessNote: string;
  /** The sentence on the end screen when the goal was missed. */
  slowToBreakEven: string;
  customersChoice: { down: string; flat: string; up: string };
}

export interface BusinessProfile {
  id: BusinessType;
  /** Whether the business holds stock (an online store does), so screens show the shelf. */
  hasStock: boolean;
  title: string;
  description: string;
  model: ModelDefinition;
  budgets: readonly BudgetOption[];
  words: BusinessWords;
  /** Levers whose change an event's forecast can mention. */
  levers: readonly LeverSpec[];
  /** Display text for this business: its own wording first, then the shared text. */
  t: (key: string, values?: Readonly<Record<string, string | number>>) => string;
  nameSuggestions: (siteId: string) => string[];
  /** What is left from one sale before fixed costs, in cents, from the current levers. */
  marginPerSale: (state: SimState, model?: ModelDefinition) => number;
}

// ─── Coffee shop ───────────────────────────────────────────────────────────

const COFFEE_NAMES: Record<string, string[]> = {
  downtown: ["Northstar Coffee", "Rush Hour Roasters", "The Daily Grind", "Skyline Espresso"],
  residential: [
    "Corner Bean",
    "The Neighborhood Cup",
    "Porch Light Coffee",
    "Maple Street Roasters",
  ],
  university: ["Study Break Coffee", "The Late Night Cup", "Campus Roast", "Quad Espresso"],
};

export const coffeeProfile: BusinessProfile = {
  id: "coffee_shop",
  hasStock: false,
  title: "Coffee Shop",
  description: "Easy to picture, with real trade-offs.",
  model: coffeeShopModel,
  budgets: coffeeBudgets,
  words: {
    place: "shop",
    customers: "Customers",
    customersLower: "customers",
    customersLastWeek: "Customers last week",
    site: "Location",
    siteQuestion: "Where do you want to start?",
    ratings: {
      traffic: "Traffic",
      cost: "Rent",
      costHint: "higher means more expensive",
      competition: "Competition",
      growth: "Growth",
    },
    monthlyCost: "Monthly rent",
    teamRow: "Employees",
    unitCost: "Cost per cup",
    unitMargin: "Profit per cup before other costs",
    waitLabel: "Typical wait last week",
    waitValue: (v) => `${v.toFixed(1)} minutes`,
    busyLabel: "How full the shop was",
    lostLabel: "Customers who left without being served",
    fixedLabel: "Rent and other fixed costs per week",
    moneyLines: { product: "Ingredients", fees: "Card fees", rent: "Rent", marketing: "Marketing" },
    noCustomersYet: "None yet, you open next",
    newBusinessNote: "New shops usually lose money at first.",
    slowToBreakEven: "New shops often take many months to get all the way there.",
    customersChoice: { down: "fewer", flat: "about the same", up: "more" },
  },
  levers: [
    { key: "price", label: "Your price", kind: "money" },
    { key: "ingredientCost", label: "Cost per cup", kind: "money" },
    { key: "wage", label: "Hourly pay", kind: "money" },
    { key: "employees", label: "Team size", kind: "count" },
    { key: "hoursPerEmployee", label: "Hours per person", kind: "count" },
    { key: "openHours", label: "Opening hours", kind: "count" },
    { key: "marketing", label: "Marketing per week", kind: "money" },
    { key: "otherFixed", label: "Other fixed costs per week", kind: "money" },
  ],
  t: (key, values) => textFor("coffee_shop", key, values),
  nameSuggestions: (siteId) =>
    COFFEE_NAMES[siteId] ?? ["Northstar Coffee", "Corner Bean", "The Daily Grind"],
  marginPerSale: (state, model = coffeeShopModel) => {
    // The rules the run is being played under, which may be an earlier release with no card fee.
    const { cardFees } = model.params;
    const fee = cardFees ? Math.round(cardFees.rate * state.stats.price + cardFees.fixed) : 0;
    return state.stats.price - state.stats.ingredientCost - fee;
  },
};

// ─── Online store ──────────────────────────────────────────────────────────

const STORE_NAMES: Record<string, string[]> = {
  marketplace: ["Hearth & Hand", "Wick & Willow", "The Clay Corner", "Little Kiln Co."],
  website: ["Hearth & Hand", "Ember & Oak", "Paper Moon Goods", "Fireside Studio"],
  social: ["Hearth & Hand", "Golden Hour Goods", "Thistle & Thread", "Moonlit Makers"],
};

export const onlineStoreProfile: BusinessProfile = {
  id: "online_store",
  hasStock: true,
  title: "Online Store",
  description: "Handmade home goods, sold online. Shipping, fees and returns all matter.",
  model: onlineStoreModel,
  budgets: onlineStoreBudgets,
  words: {
    place: "store",
    customers: "Orders",
    customersLower: "orders",
    customersLastWeek: "Orders last week",
    site: "Sales channel",
    siteQuestion: "Where will you sell?",
    ratings: {
      traffic: "Shoppers",
      cost: "Fees",
      costHint: "higher means more fees",
      competition: "Competition",
      growth: "Growth",
    },
    monthlyCost: "Monthly channel fee",
    teamRow: "People making and packing",
    unitCost: "Materials per item",
    unitMargin: "Left from each order before other costs",
    waitLabel: "Typical time to ship last week",
    waitValue: (v) => `${v.toFixed(1)} days`,
    busyLabel: "How busy the makers were",
    lostLabel: "Orders lost (cancelled, or the shelf was empty)",
    fixedLabel: "Channel fees and other fixed costs per week",
    moneyLines: {
      product: "Materials",
      fees: "Payment fees",
      rent: "Channel fee",
      marketing: "Ads",
    },
    noCustomersYet: "None yet, you open next",
    newBusinessNote: "New stores usually lose money at first.",
    slowToBreakEven: "New stores often take many months to get all the way there.",
    customersChoice: { down: "fewer", flat: "about the same", up: "more" },
  },
  levers: [
    { key: "price", label: "Your price", kind: "money" },
    { key: "ingredientCost", label: "Materials per item", kind: "money" },
    { key: "shippingCost", label: "Shipping per order", kind: "money" },
    { key: "stockBuffer", label: "Weeks of stock kept as a buffer", kind: "count" },
    { key: "leadTime", label: "Weeks for stock to arrive", kind: "count" },
    { key: "wage", label: "Hourly pay", kind: "money" },
    { key: "employees", label: "Team size", kind: "count" },
    { key: "hoursPerEmployee", label: "Hours per person", kind: "count" },
    { key: "marketing", label: "Ad spend per week", kind: "money" },
    { key: "otherFixed", label: "Other fixed costs per week", kind: "money" },
  ],
  t: (key, values) => textFor("online_store", key, values),
  nameSuggestions: (siteId) =>
    STORE_NAMES[siteId] ?? ["Hearth & Hand", "Ember & Oak", "Wick & Willow"],
  marginPerSale: (state, model = onlineStoreModel) => {
    // The rules the run is being played under, which may be an earlier release.
    const { orderCosts } = model.params;
    const channel = model.locations[state.locationId];
    const rate = channel?.paymentFeeRate ?? orderCosts?.paymentFeeRate ?? 0;
    const fixed = channel?.paymentFeeFixed ?? orderCosts?.paymentFeeFixed ?? 0;
    const fee = Math.round(rate * state.stats.price + fixed);
    const shipping = state.stats.shippingCost ?? orderCosts?.shippingPerOrder ?? 0;
    return state.stats.price - state.stats.ingredientCost - shipping - fee;
  },
};

// ─── Lookup ────────────────────────────────────────────────────────────────

/** Every business a player can start, in the order the picker shows them. */
export const PLAYABLE_BUSINESSES: readonly BusinessProfile[] = [coffeeProfile, onlineStoreProfile];

/** A business the product plans but cannot yet be played: shown as "coming soon". */
export const COMING_SOON: readonly { id: string; title: string }[] = [
  { id: "restaurant", title: "Restaurant" },
  { id: "salon", title: "Salon" },
  { id: "cleaning", title: "Cleaning Service" },
  { id: "saas", title: "SaaS Startup" },
];

/** Unknown or missing types fall back to the coffee shop, which every older save is. */
export function profileFor(id: string | undefined): BusinessProfile {
  return PLAYABLE_BUSINESSES.find((b) => b.id === id) ?? coffeeProfile;
}
