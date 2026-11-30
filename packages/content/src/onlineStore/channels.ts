import type { LocationDefinition } from "@groundup/engine";

/**
 * Sales channels for the online store. They play the part locations play for the coffee
 * shop, so they use the same shape: `monthlyRent` is the channel's monthly fee for its tools,
 * and `ratings.rent` is how much the channel costs you in all (the monthly fee plus the cut it
 * takes from each sale), not a street rent. A marketplace has the smallest monthly fee and the
 * biggest total. PROVISIONAL numbers (O2 first cut).
 *
 * The three differ in what they teach:
 *   marketplace  lots of shoppers already there, but high fees and price comparison
 *   website      few visitors at first, low fees, you pay to be found, customers come back
 *   social       cheap to start, slow to scale
 */
export const channels: Record<string, LocationDefinition> = {
  marketplace: {
    id: "marketplace",
    name: "Craft marketplace",
    basePotentialCustomers: 480,
    monthlyRent: 1_000,
    growthPerWeek: 0.003,
    // Shoppers compare listings side by side.
    priceSensitivity: 1.35,
    capacityFactor: 1,
    // Etsy-style: about 6.5% transaction plus 3% processing, and a per-item fee (bench: about 9.5% + 45 cents).
    paymentFeeRate: 0.095,
    paymentFeeFixed: 45,
    ratings: { traffic: 5, rent: 5, competition: 5, growth: 3 },
  },
  website: {
    id: "website",
    name: "Your own website",
    basePotentialCustomers: 320,
    monthlyRent: 3_500,
    growthPerWeek: 0.006,
    // A brand people chose, not one they compared.
    priceSensitivity: 0.85,
    capacityFactor: 1,
    ratings: { traffic: 2, rent: 2, competition: 2, growth: 5 },
  },
  social: {
    id: "social",
    name: "Social media shop",
    basePotentialCustomers: 390,
    monthlyRent: 1_500,
    growthPerWeek: 0.002,
    priceSensitivity: 1.1,
    capacityFactor: 1,
    // A selling fee on top of card processing.
    paymentFeeRate: 0.05,
    paymentFeeFixed: 40,
    ratings: { traffic: 3, rent: 3, competition: 3, growth: 3 },
  },
};
