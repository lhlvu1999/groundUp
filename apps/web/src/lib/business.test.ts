import { archivedModels, coffeeShopModel } from "@groundup/content";
import type { SimState } from "@groundup/engine";
import { describe, expect, it } from "vitest";
import { coffeeProfile } from "./business";

/** Only the two figures the margin reads. */
const at = (price: number, ingredientCost: number) =>
  ({ stats: { price, ingredientCost } }) as unknown as SimState;

const FIRST_RELEASE = "m-04919e6893218a";

describe("what a cup leaves before other costs (coffee shop)", () => {
  it("takes the card fee off the sale as well as the ingredients", () => {
    const fees = coffeeShopModel.params.cardFees;
    if (!fees) throw new Error("the coffee model should charge card fees");
    const fee = Math.round(fees.rate * 500 + fees.fixed);
    expect(coffeeProfile.marginPerSale(at(500, 162))).toBe(500 - 162 - fee);
    expect(fee).toBeGreaterThan(0);
  });

  it("follows the price, because the fee is a share of it", () => {
    const low = coffeeProfile.marginPerSale(at(400, 162));
    const high = coffeeProfile.marginPerSale(at(600, 162));
    // A $2 higher price adds less than $2 to what is left: the card company takes a share.
    expect(high - low).toBeLessThan(200);
    expect(high).toBeGreaterThan(low);
  });

  it("uses the rules the run was played under: the first release had no card fee", () => {
    const first = archivedModels().find((m) => m.hash === FIRST_RELEASE);
    if (!first) throw new Error("the first coffee release should be kept");
    expect(first.model.params.cardFees).toBeUndefined();
    expect(coffeeProfile.marginPerSale(at(500, 162), first.model)).toBe(500 - 162);
  });
});
