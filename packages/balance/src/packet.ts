/**
 * The realism review packet (STAGE0_PLAN.md M6): one document, generated from the model
 * itself, that an experienced owner can read in about 20 minutes and mark up. Because it is
 * generated, it cannot drift from what the simulation really does.
 */
import { GOAL_COST_COVERAGE, budgets, text } from "@groundup/content";
import { defaultOptionPolicy, runGame } from "@groundup/engine";
import { breakEvenCoverage } from "@groundup/metrics";
import type {
  EffectDefinition,
  EventDefinition,
  ModelDefinition,
  ModelParams,
  Range,
  StatTarget,
} from "@groundup/engine";

export const dollars = (cents: number): string => {
  const whole = cents % 100 === 0;
  const value = (Math.abs(cents) / 100).toLocaleString("en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${cents < 0 ? "-" : ""}$${value}`;
};

export const percent = (x: number): string => `${Math.round(x * 100)}%`;

/** The card fee on one sale at the starting price, in cents; zero for a model with no card fees. */
const cardFeeAt = (p: ModelParams): number =>
  p.cardFees ? Math.round(p.cardFees.rate * p.start.price + p.cardFees.fixed) : 0;

/** The named lines of the "other fixed costs", for the review question; nothing when the model has none. */
const fixedLinesSentence = (p: ModelParams): string =>
  p.otherFixedLines
    ? ` We split it into: ${p.otherFixedLines
        .map((line) => `${text(`fixedline.${line.id}`).toLowerCase()} ${dollars(line.cents)}`)
        .join("; ")}. Which of these are off, and what is missing?`
    : "";

/** One sentence on card fees for the "Costs" line, or nothing when the model has none. */
const cardFeeSentence = (p: ModelParams): string =>
  p.cardFees
    ? ` Each sale also pays card fees of ${(p.cardFees.rate * 100).toFixed(1)}% plus ${p.cardFees.fixed} cents (${dollars(cardFeeAt(p))} on a ${dollars(p.start.price)} drink).`
    : "";

const range = (r: Range, fmt: (n: number) => string): string =>
  typeof r === "number" ? fmt(r) : `${fmt(r.min)} to ${fmt(r.max)}`;

const multiplier = (n: number): string => `x${Number(n.toFixed(3))}`;
const signed = (n: number): string => `${n > 0 ? "+" : ""}${Number(n.toFixed(2))}`;

export const LEVER_NAMES: Record<StatTarget, string> = {
  price: "price",
  ingredientCost: "ingredient cost per drink",
  employees: "number of employees",
  hoursPerEmployee: "hours per employee",
  wage: "hourly wage",
  openHours: "opening hours",
  marketing: "weekly marketing spend",
  otherFixed: "other fixed costs",
  rent: "rent",
  shippingCost: "shipping cost per order",
  stockBuffer: "weeks of stock kept as a buffer",
  leadTime: "weeks for an order of stock to arrive",
  throughput: "customers served per staff hour",
  awareness: "awareness (how many locals know the shop)",
  reputation: "reputation",
  loyalty: "loyalty (regulars)",
  morale: "staff morale",
};

const MONEY_TARGETS = new Set<StatTarget>([
  "price",
  "ingredientCost",
  "wage",
  "marketing",
  "otherFixed",
  "rent",
  "shippingCost",
]);

const delayText = (delay?: number): string =>
  delay && delay > 0 ? ` (starts ${delay} week${delay === 1 ? "" : "s"} later)` : "";

/**
 * One effect in plain words. `names` and `demandWord` re-word it for another business
 * (default: the coffee shop, whose packet must not change).
 */
export function describeEffect(
  effect: EffectDefinition,
  names: Record<StatTarget, string> = LEVER_NAMES,
  demandWord = "customer demand",
): string {
  switch (effect.kind) {
    case "stat": {
      const name = names[effect.target];
      if (effect.mode === "multiply") {
        return `${name} ${range(effect.value, multiplier)}${delayText(effect.delay)}`;
      }
      const fmt = MONEY_TARGETS.has(effect.target)
        ? (n: number) => `${n < 0 ? "-" : "+"}${dollars(Math.abs(n))}`
        : signed;
      return `${name} ${range(effect.value, fmt)}${delayText(effect.delay)}`;
    }
    case "demand_mod":
      return `${demandWord} ${range(effect.factor, multiplier)} for ${effect.duration} week${effect.duration === 1 ? "" : "s"}${delayText(effect.delay)}`;
    case "sale": {
      const cost = effect.cost ? `, costing ${range(effect.cost, dollars)}` : "";
      const cash = effect.cashDelay
        ? `; the cash arrives ${effect.cashDelay} week${effect.cashDelay === 1 ? "" : "s"} later`
        : "; paid straight away";
      return `a sale worth ${range(effect.revenue, dollars)}${cost}${cash}${delayText(effect.delay)}`;
    }
    case "expense": {
      const cash = effect.cashDelay
        ? `; paid ${effect.cashDelay} week${effect.cashDelay === 1 ? "" : "s"} later`
        : "";
      return `a cost of ${range(effect.amount, dollars)}${cash}${delayText(effect.delay)}`;
    }
    case "cash":
      return `cash ${range(effect.amount, (n) => `${n < 0 ? "-" : "+"}${dollars(Math.abs(n))}`)}${delayText(effect.delay)}`;
  }
}

export function describeCondition(c: EventDefinition["preconditions"][number]): string {
  if (c.stat === "periodIndex" && c.op === ">=") return `it is week ${c.value + 1} or later`;
  const stat = c.stat === "periodIndex" ? "the week" : c.stat;
  const value = c.stat === "periodIndex" ? c.value + 1 : c.value;
  const op = c.op === ">=" ? "at least" : c.op === "<=" ? "at most" : c.op;
  return `${stat} is ${op} ${value}`;
}

export function eventSection(
  event: EventDefinition,
  number: number,
  words: {
    text: (key: string) => string;
    names?: Record<StatTarget, string>;
    demandWord?: string;
    /** Re-words one precondition (default: the coffee shop's wording). */
    condition?: (c: EventDefinition["preconditions"][number]) => string;
  } = { text },
): string[] {
  const text = words.text;
  const describe = (effect: EffectDefinition) =>
    describeEffect(effect, words.names, words.demandWord);
  const lines: string[] = [];
  const when =
    event.guaranteedAt !== undefined
      ? `always raised in week ${event.guaranteedAt + 1}`
      : `about ${percent(event.baseProbability)} chance each week once ${event.preconditions.map(words.condition ?? describeCondition).join(" and ") || "the run starts"}`;
  lines.push(`### ${number}. ${text(event.titleKey)}`);
  lines.push("");
  lines.push(`*${event.category}, ${event.severity}. ${when}.*`);
  lines.push("");
  lines.push(`> ${text(event.summaryKey)}`);
  lines.push("");
  if (event.onRaise && event.onRaise.length > 0) {
    lines.push(`Happens regardless of the choice: ${event.onRaise.map(describe).join("; ")}.`);
    lines.push("");
  }
  lines.push("| Option | What the simulation does | Is this believable? Notes |");
  lines.push("| --- | --- | --- |");
  for (const option of event.options) {
    const label = text(option.labelKey);
    const isDefault = option.id === event.defaultOptionId ? " (default if ignored)" : "";
    const effects = option.effects.length > 0 ? option.effects.map(describe).join("; ") : "nothing";
    lines.push(`| ${label}${isDefault} | ${effects} | |`);
  }
  lines.push("");
  return lines;
}

/** What a first quarter looks like in the model, for a player who decides nothing. Deterministic. */
function firstQuarter(model: ModelDefinition, locationId: string) {
  const p = model.params;
  const normal = budgets.find((b) => b.id === "normal") ?? budgets[0]!;
  const location = model.locations[locationId]!;
  const game = runGame({
    initial: {
      businessName: "Packet",
      businessType: "coffee_shop",
      locationId,
      startingCash: normal.startingCash,
      startDate: "2026-01-05",
    },
    seed: "realism-packet",
    model,
    policy: defaultOptionPolicy(model),
    maxPeriods: p.runLengthWeeks,
  });
  const customers = game.results.map((r) => r.snapshot.metrics.customers ?? 0);
  const weeklyFixed =
    p.start.employees * p.start.hoursPerEmployee * p.start.wage * (1 + p.finance.payrollTaxRate) +
    (location.monthlyRent * 12) / 52 +
    p.start.otherFixed +
    p.start.marketing;
  const breakEvenPerWeek = weeklyFixed / (p.start.price - p.start.ingredientCost - cardFeeAt(p));
  return {
    first: (customers[0] ?? 0) / 7,
    last: (customers[customers.length - 1] ?? 0) / 7,
    breakEven: breakEvenPerWeek / 7,
    coverage: breakEvenCoverage(game.results.map((r) => r.snapshot)) ?? 0,
    weeklyFixed,
  };
}

export function buildRealismPacket(model: ModelDefinition): string {
  const p = model.params;
  const out: string[] = [];
  const push = (...lines: string[]) => out.push(...lines);

  push(
    "# Realism Review Packet: Coffee Shop",
    "",
    "_Generated from the simulation by `pnpm playtest:packet`. Do not edit by hand._",
    "",
    "## What we are asking",
    "",
    "You run, or have run, a small business. This packet describes how our coffee shop simulation works, in plain language. We want to know **where it would mislead a first-time owner**. You do not need to check the arithmetic.",
    "",
    "For each section, mark anything that is:",
    "",
    "- **Blocking**: a beginner would learn the wrong lesson from it.",
    "- **Worth fixing**: believable, but off in size or direction.",
    "- **Fine**.",
    "",
    "Every number below is a designer's estimate, tuned so the game is playable. None is calibrated to real data yet. That is what we are asking you to help with.",
    "",
    "## The questions we most need answered",
    "",
    `We tell players that the ${p.runLengthWeeks} weeks are **a first quarter**, and ask them to bring sales up to ${percent(GOAL_COST_COVERAGE)} of break-even sales (the sales that just cover the cost of running the shop; 100% is break-even). Published guides say new shops often take many months to turn a profit, so the game does not ask for one. We would like your view on whether the picture below is believable.`,
    "",
    "What the simulation does for a shop that makes no decisions at all (one example game per place):",
    "",
    "| Place | Customers a day, week 1 | Customers a day, week 12 | Customers a day needed to break even | Sales at week 12, as a share of break-even |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const location of Object.values(model.locations)) {
    const q = firstQuarter(model, location.id);
    push(
      `| ${location.name} | ${Math.round(q.first)} | ${Math.round(q.last)} | ${Math.round(q.breakEven)} | ${percent(q.coverage)} |`,
    );
  }
  const sampleId = Object.keys(model.locations)[0] as string;
  const sampleName = model.locations[sampleId]?.name ?? sampleId;
  const sample = firstQuarter(model, sampleId);
  push(
    "",
    "Please answer from your own experience (rough numbers are fine; we would rather have yours than the figures we found in published guides, which come mostly from software and supply companies):",
    "",
    `1. **The first weeks.** Is it believable that a new ${sampleName} shop serves about ${Math.round(sample.first)} customers a day in its first week and about ${Math.round(sample.last)} by week ${p.runLengthWeeks}? How many did yours serve in week 1 and in month 3?`,
    `2. **Time to break even.** In the simulation a ${sampleName} shop reaches about ${percent(sample.coverage)} of break-even sales by week ${p.runLengthWeeks}. How long did your shop (or one you know) take to cover its costs, and when did it first make a profit?`,
    `3. **Other fixed costs.** We use ${dollars(p.start.otherFixed)} a week (about ${dollars(Math.round((p.start.otherFixed * 52) / 12))} a month) for everything that is not payroll, rent, marketing or ingredients, plus ${dollars(p.start.marketing)} a week of marketing.${fixedLinesSentence(p)} Too high, too low, or about right?`,
    `4. **Wages.** We use ${dollars(p.start.wage)} an hour plus ${percent(p.finance.payrollTaxRate)} for payroll costs. What do you pay baristas, and in which area?`,
    `5. **What a customer spends.** We use ${dollars(p.start.price)} per customer, with about ${percent(p.start.ingredientCost / p.start.price)} of that going on ingredients. Is that a drink-only visit? What is a typical total including food?`,
    `6. **The goal.** Is "bring sales up to ${percent(GOAL_COST_COVERAGE)} of break-even in the first three months" a fair first-quarter target for a shop that is doing reasonably well? Too easy, too hard?`,
    "7. **Anything else** a beginner would be badly misled by.",
    "",
    "Notes: ______________________________________________",
    "",
  );
  push(
    "## How a week works",
    "",
    `A run is ${p.runLengthWeeks} weeks. Each week the shop earns sales, pays its costs, and the owner decides on whatever has come up. Cash can go slightly negative (down to ${dollars(p.bankruptcyCashFloor)}); below that the business fails.`,
    "",
    "1. **Customers.** The place sets how many people could visit. The share who actually do depends on awareness (how many locals know about you), reputation, loyalty, price, marketing, and the season.",
    `2. **Price.** Demand is elastic: raising price by 6% loses about ${percent(1 - Math.pow(1.06, -p.demand.priceSensitivity))} of customers at average sensitivity. Locations differ (students are more price-sensitive).`,
    `3. **Capacity.** Each staff hour serves about ${p.capacity.customersPerStaffHour} customers. When the shop gets busy, waits get longer; long waits lose customers and hurt reputation.`,
    `4. **Reputation and loyalty.** Reputation moves toward the quality of service and value for money (${percent(p.reputation.serviceWeight)} service, ${percent(p.reputation.valueWeight)} value). Loyalty follows reputation more slowly, and brings regulars.`,
    `5. **Morale.** Staff morale responds to pay and to workload. Low morale lowers how many customers the team can serve.`,
    `6. **Costs.** Each drink costs ${dollars(p.start.ingredientCost)} in ingredients (at a ${dollars(p.start.price)} price).${cardFeeSentence(p)} Wages carry ${percent(p.finance.payrollTaxRate)} on top for payroll costs. Rent, marketing and other fixed costs are paid every week.`,
    '7. **Luck.** Each game has a hidden "how well the concept suits this place" factor, and each week has a small random swing in demand.',
    "",
    "### Questions for you",
    "",
    `1. Is a 6% price rise losing about ${percent(1 - Math.pow(1.06, -p.demand.priceSensitivity))} of customers plausible for a neighbourhood coffee shop? Too sensitive, too forgiving?`,
    "2. Do the starting costs look right (ingredients about a third of the price, three part-time baristas, rent by location)?",
    "3. How quickly should a new shop build awareness? The simulation takes several weeks to fill up.",
    "4. Is the link between busy shops, waits and reputation believable?",
    "5. Anything a first-time owner needs to learn about money that this leaves out?",
    "",
    "## Starting position",
    "",
    "| Place | Rent per month | Customers who could visit per week | Price sensitivity | Serving capacity |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const location of Object.values(model.locations)) {
    push(
      `| ${location.name} | ${dollars(location.monthlyRent)} | ${location.basePotentialCustomers.toLocaleString("en-US")} | x${location.priceSensitivity} | x${location.capacityFactor ?? 1} |`,
    );
  }
  push(
    "",
    `Starting levers: price ${dollars(p.start.price)}, ${p.start.employees} employees at ${p.start.hoursPerEmployee} hours a week, wage ${dollars(p.start.wage)} an hour, open ${p.start.openHours} hours a week, marketing ${dollars(p.start.marketing)} a week, other fixed costs ${dollars(p.start.otherFixed)} a week.`,
    "",
    `Starting cash by difficulty: ${budgets.map((b) => `${b.label} ${dollars(b.startingCash)}`).join(", ")}.`,
    "",
    "Notes: ______________________________________________",
    "",
    `## The ${model.events.length} events`,
    "",
    "Each is something that happens to the owner, with a few possible responses. Tell us whether the responses are the ones a real owner would consider, and whether the effects are the right size and direction.",
    "",
  );
  model.events.forEach((event, i) => push(...eventSection(event, i + 1)));

  push(
    "## Overall",
    "",
    "1. Which single thing here would most mislead a beginner? ______________________",
    "2. What common event or decision for a coffee shop is missing? ______________________",
    "3. Would you trust the game to teach someone how a business really behaves? Why or why not? ______________________",
    "",
  );
  return out.join("\n");
}
