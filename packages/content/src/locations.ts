import type { LocationDefinition } from "@groundup/engine";

/**
 * Locations (UX_SPEC.md §6). PROVISIONAL numbers; ratings follow the spec's example cards.
 * Monthly rent is in cents.
 */
export const locations: Record<string, LocationDefinition> = {
  downtown: {
    id: "downtown",
    name: "Downtown",
    basePotentialCustomers: 2400,
    monthlyRent: 520_000,
    growthPerWeek: 0.004,
    priceSensitivity: 1.0,
    capacityFactor: 1.0,
    ratings: { traffic: 5, rent: 5, competition: 4, growth: 5 },
  },
  residential: {
    id: "residential",
    name: "Residential",
    basePotentialCustomers: 1200,
    monthlyRent: 220_000,
    growthPerWeek: 0.002,
    priceSensitivity: 0.9,
    // Smaller premises: cheaper rent, but fewer customers can be served per staff hour.
    capacityFactor: 0.7,
    ratings: { traffic: 3, rent: 2, competition: 2, growth: 3 },
  },
  university: {
    id: "university",
    name: "University",
    basePotentialCustomers: 1900,
    monthlyRent: 320_000,
    growthPerWeek: 0.003,
    // Students are price-sensitive.
    priceSensitivity: 1.2,
    capacityFactor: 0.95,
    ratings: { traffic: 5, rent: 3, competition: 4, growth: 4 },
  },
};
