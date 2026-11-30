/**
 * The realism review packet for the online store (ONLINE_STORE_PLAN.md O8): one document,
 * generated from the model, that someone who sells handmade or home goods online can read in
 * about 20 minutes and mark up. Like the coffee packet it is generated, so it cannot drift from
 * what the simulation really does. The coffee packet is `packet.ts` and does not change.
 */
import { GOAL_COST_COVERAGE, onlineStoreBudgets, textFor } from "@groundup/content";
import { defaultOptionPolicy, runGame } from "@groundup/engine";
import type { ModelDefinition, StatTarget } from "@groundup/engine";
import { breakEvenCoverage } from "@groundup/metrics";
import { LEVER_NAMES, describeCondition, dollars, eventSection, percent } from "./packet";
import type { EventDefinition } from "@groundup/engine";

const NAMES: Record<StatTarget, string> = {
  ...LEVER_NAMES,
  price: "price",
  ingredientCost: "materials cost per item",
  employees: "number of people making and packing",
  hoursPerEmployee: "hours per person",
  wage: "hourly wage",
  marketing: "weekly ad spend",
  otherFixed: "other fixed costs",
  rent: "channel fee",
  shippingCost: "shipping cost per order",
  stockBuffer: "weeks of stock kept as a buffer",
  leadTime: "weeks for an order of stock to arrive",
  throughput: "orders made and packed per working hour",
  awareness: "awareness (how many shoppers know about you)",
  reputation: "reputation (reviews)",
  loyalty: "loyalty (customers who order again)",
  morale: "morale of the people making and packing",
};

const text = (key: string): string => textFor("online_store", key);

/** A precondition in a seller's words: dollars and orders, never cents or engine names. */
function condition(c: EventDefinition["preconditions"][number]): string {
  if (c.stat === "marketing" && c.op === ">=")
    return `ad spend is at least ${dollars(c.value)} a week`;
  if (c.stat === "customers" && c.op === ">=") return `there are at least ${c.value} orders a week`;
  return describeCondition(c);
}

/** "a marketplace takes about 9.5% plus 45 cents in all", from the channel's own numbers. */
function channelFees(model: ModelDefinition, id: string): string {
  const c = model.locations[id];
  const fees = model.params.orderCosts!;
  const rate = c?.paymentFeeRate ?? fees.paymentFeeRate;
  const fixed = c?.paymentFeeFixed ?? fees.paymentFeeFixed;
  return `${(c?.name ?? id).toLowerCase()} takes about ${(rate * 100).toFixed(1).replace(/\.0$/, "")}% plus ${fixed} cents in all`;
}

/** What a first quarter looks like for a store that makes no decisions at all. Deterministic. */
function firstQuarter(model: ModelDefinition, channelId: string) {
  const p = model.params;
  const channel = model.locations[channelId]!;
  const normal = onlineStoreBudgets.find((b) => b.id === "normal") ?? onlineStoreBudgets[0]!;
  const game = runGame({
    initial: {
      businessName: "Packet",
      businessType: "online_store",
      locationId: channelId,
      startingCash: normal.startingCash,
      startDate: "2026-01-05",
    },
    seed: "realism-packet-store",
    model,
    policy: defaultOptionPolicy(model),
    maxPeriods: p.runLengthWeeks,
  });
  const orders = game.results.map((r) => r.snapshot.metrics.customers ?? 0);
  const fees = p.orderCosts!;
  const fee = Math.round(
    (channel.paymentFeeRate ?? fees.paymentFeeRate) * p.start.price +
      (channel.paymentFeeFixed ?? fees.paymentFeeFixed),
  );
  const returnShare = p.returns?.baseRate ?? 0;
  // What one order leaves, at the start, before fixed costs: the price less the share refunded,
  // less materials, shipping and the channel's payment fee.
  const perOrder =
    p.start.price * (1 - returnShare) - p.start.ingredientCost - fees.shippingPerOrder - fee;
  const weeklyFixed =
    p.start.employees * p.start.hoursPerEmployee * p.start.wage * (1 + p.finance.payrollTaxRate) +
    (channel.monthlyRent * 12) / 52 +
    p.start.otherFixed +
    p.start.marketing;
  return {
    first: orders[0] ?? 0,
    last: orders[orders.length - 1] ?? 0,
    perOrder,
    fee,
    weeklyFixed,
    breakEven: weeklyFixed / perOrder,
    coverage: breakEvenCoverage(game.results.map((r) => r.snapshot)) ?? 0,
  };
}

export function buildStoreRealismPacket(model: ModelDefinition): string {
  const p = model.params;
  const fees = p.orderCosts!;
  const inventory = p.inventory!;
  const out: string[] = [];
  const push = (...lines: string[]) => out.push(...lines);
  const channels = Object.values(model.locations);
  const sampleId = Object.keys(model.locations).find((id) => id === "website") ?? channels[0]!.id;
  const sample = firstQuarter(model, sampleId);
  const sampleName = model.locations[sampleId]?.name ?? sampleId;

  push(
    "# Realism Review Packet: Online Store (handmade home goods)",
    "",
    "_Generated from the simulation by `pnpm playtest:packet`. Do not edit by hand._",
    "",
    "## What we are asking",
    "",
    "You sell, or have sold, things you make or source online (candles, mugs, prints, home goods and the like). This packet describes how our online-store simulation works, in plain language. We want to know **where it would mislead a first-time seller**. You do not need to check the arithmetic.",
    "",
    "For each section, mark anything that is:",
    "",
    "- **Blocking**: a beginner would learn the wrong lesson from it.",
    "- **Worth fixing**: believable, but off in size or direction.",
    "- **Fine**.",
    "",
    "Every number below is a designer's estimate, tuned so the game is playable. Some come from published fee and shipping pages, and many have no source at all (the average order value, how much of the price is materials, how fast a new store grows, how much stock a small seller holds). None is calibrated to real data. That is what we are asking you to help with.",
    "",
    "## The questions we most need answered",
    "",
    `We tell players that the ${p.runLengthWeeks} weeks are **a first quarter**, and ask them to bring sales up to ${percent(GOAL_COST_COVERAGE)} of break-even sales (the sales that just cover the cost of running the store; 100% is break-even). We would like your view on whether the picture below is believable.`,
    "",
    "What the simulation does for a store that makes no decisions at all (one example game per sales channel):",
    "",
    "| Channel | Orders a week, week 1 | Orders a week, week 12 | Orders a week needed to break even | Sales at week 12, as a share of break-even |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const channel of channels) {
    const q = firstQuarter(model, channel.id);
    push(
      `| ${channel.name} | ${Math.round(q.first)} | ${Math.round(q.last)} | ${Math.round(q.breakEven)} | ${percent(q.coverage)} |`,
    );
  }
  push(
    "",
    "Please answer from your own experience (rough numbers are fine; we would rather have yours than the figures we found online, which come mostly from software, shipping and ad companies):",
    "",
    `1. **The first weeks.** Is it believable that a new store on ${sampleName.toLowerCase()} gets about ${Math.round(sample.first)} orders in its first week and about ${Math.round(sample.last)} a week by week ${p.runLengthWeeks}? How many did yours get in the first month and in month three?`,
    `2. **Time to break even.** In the simulation the same store reaches about ${percent(sample.coverage)} of break-even sales by week ${p.runLengthWeeks}. How long did your store (or one you know) take to cover its costs, and when did it first make a profit?`,
    `3. **What an order is worth.** We use ${dollars(p.start.price)} an order, with about ${percent(p.start.ingredientCost / p.start.price)} of it going on materials (${dollars(p.start.ingredientCost)}). Is that a typical order for handmade home goods? What is yours, and what share of the price is materials?`,
    `4. **Shipping.** We charge the seller about ${dollars(fees.shippingPerOrder)} to send a small parcel, and ignore anything the customer pays. What does a parcel really cost you after what customers pay, and does it vary a lot with where it goes?`,
    `5. **Fees.** Your own website pays the card processor ${(fees.paymentFeeRate * 100).toFixed(1).replace(/\.0$/, "")}% plus ${dollars(fees.paymentFeeFixed)} an order; ${channelFees(model, "marketplace")}; ${channelFees(model, "social")}. A website also costs about ${dollars(model.locations["website"]?.monthlyRent ?? 0)} a month. Are these about right for what you have paid?`,
    `6. **Other fixed costs and ads.** We use ${dollars(p.start.otherFixed)} a week (about ${dollars(Math.round((p.start.otherFixed * 52) / 12))} a month) for everything that is not pay, the channel fee, ads or materials (software, packaging supplies, tools, insurance), plus ${dollars(p.start.marketing)} a week of ads. Too high, too low, or about right?`,
    `7. **Pay.** We assume ${p.start.employees} person making and packing about ${p.start.hoursPerEmployee} hours a week at ${dollars(p.start.wage)} an hour plus ${percent(p.finance.payrollTaxRate)} for payroll costs, and about ${p.capacity.customersPerStaffHour} orders made and packed per working hour. Is that a believable way to count your own time and a helper's?`,
    `8. **Returns.** About ${percent(p.returns?.baseRate ?? 0)} of orders come back for a refund in the simulation (more when reviews are poor, up to ${percent(p.returns?.maxRate ?? 0)}), and the item is not resold. What is your return rate, and can a returned handmade item be resold?`,
    `9. **Stock.** The store starts with about ${inventory.startUnits} items on the shelf, keeps about ${inventory.startBuffer} week of extra stock, and an order of materials takes about ${inventory.leadTimeWeeks} week to arrive. Materials are paid for when ordered, so a fast-growing store can run short of cash while its shelf fills. How much stock do you hold, and how long do your materials take to arrive?`,
    `10. **The goal.** Is "bring sales up to ${percent(GOAL_COST_COVERAGE)} of break-even in the first three months" a fair first-quarter target for a store that is doing reasonably well? Too easy, too hard?`,
    "11. **Anything else** a beginner would be badly misled by.",
    "",
    "Notes: ______________________________________________",
    "",
  );
  push(
    "## How a week works",
    "",
    `A run is ${p.runLengthWeeks} weeks. Each week the store gets orders, pays its costs, and the owner decides on whatever has come up. Cash can go slightly negative (down to ${dollars(p.bankruptcyCashFloor)}); below that the business fails.`,
    "",
    "1. **Orders.** The sales channel sets how many shoppers could find you. The share who order depends on awareness (how many shoppers know about you), reviews, repeat customers, price, ad spend and the season (home goods sell most in the gift season, and least in January).",
    `2. **Price.** Demand is elastic: raising price by 6% loses about ${percent(1 - Math.pow(1.06, -p.demand.priceSensitivity))} of orders at average sensitivity. Channels differ (marketplace shoppers compare listings side by side; your own website's customers chose you).`,
    `3. **Making and packing.** Each working hour makes and packs about ${p.capacity.customersPerStaffHour} orders. When the store is busy, orders take longer to ship; long waits lose orders and hurt reviews.`,
    "4. **What each order costs.** Materials, shipping and the payment fee come off every order. The cost of materials is the average cost of what is on the shelf, so a supplier's price rise reaches your profit only as the old stock is used up.",
    "5. **Returns.** Some orders are refunded. A poor reputation means more of them.",
    `6. **Stock.** After each week's sales the store orders enough materials for about ${inventory.leadTimeWeeks + inventory.startBuffer} weeks of orders, counting what is already on its way, and pays for them at once. They arrive about ${inventory.leadTimeWeeks} week later. If orders outrun the shelf, orders are lost; if too much is held, cash sits on a shelf.`,
    `7. **Reviews and repeat customers.** Reviews move toward how fast and reliably orders arrive (${percent(p.reputation.serviceWeight)}) and how the price feels (${percent(p.reputation.valueWeight)}). Repeat customers follow reviews more slowly.`,
    '8. **Luck.** Each game has a hidden "how well the products suit this channel" factor, and each week has a small random swing in demand.',
    "",
    "### Questions for you",
    "",
    `1. Is a 6% price rise losing about ${percent(1 - Math.pow(1.06, -p.demand.priceSensitivity))} of orders plausible for handmade goods? Too sensitive, too forgiving?`,
    "2. Do the starting costs look right (materials about a third of the price, one maker working part-time, a small monthly channel fee)?",
    "3. How quickly should a new store build awareness? The simulation takes several weeks to fill up, and a store that does nothing about it sells only a few dozen orders a week by week 12.",
    "4. Is the link between a busy week, late parcels and poor reviews believable?",
    "5. Is it believable that holding stock ties up so much cash early on?",
    "6. Anything a first-time seller needs to learn about money that this leaves out?",
    "",
    "## Starting position",
    "",
    "| Channel | Monthly fee | Shoppers who could find you per week | Price sensitivity | Payment fee per order at the starting price |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const channel of channels) {
    const q = firstQuarter(model, channel.id);
    push(
      `| ${channel.name} | ${dollars(channel.monthlyRent)} | ${channel.basePotentialCustomers.toLocaleString("en-US")} | x${channel.priceSensitivity} | ${dollars(q.fee)} |`,
    );
  }
  push(
    "",
    `Starting levers: price ${dollars(p.start.price)}, materials ${dollars(p.start.ingredientCost)} an item, shipping ${dollars(fees.shippingPerOrder)} an order, ${p.start.employees} person at ${p.start.hoursPerEmployee} hours a week, wage ${dollars(p.start.wage)} an hour, ads ${dollars(p.start.marketing)} a week, other fixed costs ${dollars(p.start.otherFixed)} a week, ${inventory.startUnits} items on the shelf.`,
    "",
    `What one order leaves at the start, before fixed costs (price, less refunds, less materials, shipping and the payment fee): ${channels.map((c) => `${c.name} ${dollars(Math.round(firstQuarter(model, c.id).perOrder))}`).join(", ")}.`,
    "",
    `Starting cash by difficulty: ${onlineStoreBudgets.map((b) => `${b.label} ${dollars(b.startingCash)}`).join(", ")}.`,
    "",
    "Notes: ______________________________________________",
    "",
    `## The ${model.events.length} events`,
    "",
    "Each is something that happens to the seller, with a few possible responses. Tell us whether the responses are the ones a real seller would consider, and whether the effects are the right size and direction. Where a change is followed later by its opposite (for example price ×1.08, then ×0.926 three weeks later), it is a temporary change that goes back to normal.",
    "",
  );
  model.events.forEach((event, i) =>
    push(
      ...eventSection(event, i + 1, { text, names: NAMES, demandWord: "order demand", condition }),
    ),
  );

  push(
    "## Overall",
    "",
    "1. Which single thing here would most mislead a beginner? ______________________",
    "2. What common event or decision for an online seller is missing? ______________________",
    "3. Would you trust the game to teach someone how an online business really behaves? Why or why not? ______________________",
    "",
  );
  return out.join("\n");
}
