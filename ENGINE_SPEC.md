# Engine Specification

Technical contract for the simulation engine, metric store, heuristic engine, and Live data ingestion.

This document exists because the hardest parts of the product are not screens. They are:

1. a simulation that is believable and explainable;
2. heuristics that are correct on messy real data;
3. one model that serves both Simulation Mode and Live Business Mode without leaking.

---

# 1. Architecture Overview

Simulation and Live Mode do **not** share a single "business engine". A simulation is a **forward model** (state + decisions → next state). Live Mode is **observational** (data → inferences). Forcing one engine to do both leaks abstractions.

They share a **seam**: the Metric Store.

```text
 ┌──────────────────┐
 │ Simulation Engine │──┐   (synthetic data source)
 └──────────────────┘  │
                       ├──►  Metric Store  ──►  Heuristic Engine  ──►  Findings
 ┌──────────────────┐  │   (period snapshots)    Health Scoring        (issue cards)
 │  Live Ingestion   │──┘   (real data source)
 └──────────────────┘
                                          Findings ──► Decision / Issue UI
```

Rules:

- The Heuristic Engine, Health Scoring, analytics, and UI **read only from the Metric Store**. They never know whether data came from a simulation or a real business.
- Only the Simulation Engine may read or write hidden simulation state (morale, loyalty, etc.).
- Live Mode never exposes simulation-only concepts.

Benefits:

- Same findings, health score, and decision UI in both modes, by construction.
- The simulation can generate labeled test data for every heuristic (see §9).
- Live Mode can be developed and tested without finishing the simulation, and vice versa.

---

# 2. Canonical Data Contracts

## 2.1 Money

- Stored as **integer minor units** plus ISO currency code.
- No floating point for money anywhere in storage or engine state.
- Percentages and ratios are computed at read time.

## 2.2 Period

The product has one canonical period: the **week** (ISO week, Monday start).

- Simulation advances one week per turn.
- Live data uploaded monthly is stored as a **month period** and is flagged `granularity: "month"`.
- Heuristics declare which granularity they require (see §6.2). A weekly-only heuristic must not silently run on monthly data.
- Aggregation rules (week → month, month → quarter) are defined once, in the Metric Store, not per heuristic.

```ts
type Period = {
  id: string; // simulation: "W01", "W02", ... ; Live: "2026-W14" or "2026-04"
  index: number; // zero-based simulation period index
  start: string; // ISO date, inclusive
  end: string; // ISO date, inclusive
  granularity: "week" | "month";
};
```

Implemented in `packages/engine/src/period.ts` (UTC date arithmetic only; no wall clock).

## 2.3 Metric snapshot

```ts
type MetricSnapshot = {
  businessId: string;
  periodId: string;
  source: "simulation" | "live_manual" | "live_csv" | "integration";
  sourceVersion: string; // engine version or upload id
  currency: string; // ISO code for every money metric in this snapshot
  metrics: Partial<Record<MetricKey, number>>;
  completeness: Record<MetricKey, "provided" | "derived" | "missing">;
};
```

**Implementation note (M1):** metric values are plain numbers with a per-metric unit table (`METRIC_UNITS`: `cents`, `count`, `ratio`, `minutes`) and one `currency` per snapshot, instead of a `Money` object per value. This keeps heuristics simple, and money is still always integer cents.

`completeness` is how heuristics and the UI know what they can and cannot conclude.

## 2.4 Finding (heuristic output)

```ts
type Finding = {
  id: string;
  ruleId: string;
  ruleVersion: string;
  title: string;
  severity: "info" | "watch" | "important" | "critical";
  affectedMetrics: MetricKey[];
  explanation: string; // plain language, generated from templates
  evidence: Evidence[]; // references, not copied numbers
  likelyCauses: Cause[];
  estimatedImpact?: { amount: Money; per: "week" | "month"; basis: string };
  possibleActions: ActionOption[];
  confidence: { level: "low" | "medium" | "high"; reasons: string[] };
  dataRequirementsMet: boolean;
};

type Evidence = {
  metric: MetricKey;
  periodIds: string[];
  observed: number | Money;
  baseline?: {
    value: number | Money;
    basis: "own_history" | "benchmark" | "target";
  };
};
```

Evidence must be **references to metric/period data**, so the UI can drill down and the numbers cannot drift from the source.

## 2.5 Decision record

```ts
type DecisionRecord = {
  id: string;
  businessId: string;
  findingId?: string;
  eventId?: string;
  periodId: string;
  optionId: string;
  prediction?: Prediction; // user's expectation before outcome (see UX_SPEC)
  madeAt: string;
  outcomeRefs: string[]; // later periods/snapshots used to evaluate
};
```

---

# 3. Simulation Engine

## 3.1 Contract

The engine is a **pure function**:

```ts
step(input: {
  state: SimState;
  decisions: DecisionInput[];
  seed: string;
  engineVersion: string;
  model: ModelDefinition; // parameters, locations, event definitions (from @groundup/content)
}): {
  state: SimState;
  period: Period;
  snapshot: MetricSnapshot;
  trace: CausalTrace;
  applied: AppliedDecision[]; // decisions taken, including events that expired into their default
  newEvents: SimEvent[]; // events raised for the next period
}
```

The engine package defines the types and runtime. The **content** package supplies the `ModelDefinition`, so tuning content never changes engine code, and engine tests use their own fixture model so retuning never breaks golden tests.

Determinism rules:

- no `Date.now()`, `new Date()` (wall clock), `Math.random()`, network, or I/O inside the engine. ESLint enforces this in `engine`, `content` and `metrics`;
- all randomness comes from a seeded PRNG derived from `seed + periodId + stream name`. Every random consumer (each event, each effect, demand noise) has its own stream, so adding one never shifts another;
- the same `(initialState, decisions, seed, engineVersion, model)` must always produce identical output. `step()` throws if `engineVersion` differs from the running engine;
- `step()` never mutates its input state.

**Cross-engine floating point.** JavaScript engines may differ in the last digit of `Math.exp`, `Math.pow`, `Math.sin` and similar. To keep replays identical across browsers, the state path uses only `+ - * /`, `Math.sqrt` (exactly specified), rounding, and integer operations; the PRNG uses integer arithmetic only; hidden state is quantized to 4 decimals every step. `Math.log` is used only inside the causal trace (it never feeds back into state). A cross-browser replay test is still needed before shared replays (see Open Technical Decisions). **Observed 2026-11-30:** `Math.log` returns a different last digit on macOS than on Linux with the same Node version (22.16.0; Linux arm64 and x64 agreed with each other), which made the frozen-hash test fail on GitHub's runner after passing on a Mac. Whole numbers did not differ (what the server's replay check compares: cash, customers, revenue, profit), so the test now rounds fractions to 9 significant digits before hashing and still compares whole numbers exactly. A change as small as 1e-12 to a rule still fails it.

**Turn order inside `step()`:**

1. apply `onRaise` world changes for events raised at the start of this period;
2. apply the user's decisions (their effects are scheduled);
3. events left undecided past `expiresAt` apply their default option;
4. apply all effects that are due (delays of 0 or more periods);
5. simulate the week (demand → capacity → P&L → cash → hidden state);
6. advance the period, set status (`running`, `bankrupt`, `complete`);
7. sample events for the next period.

**Market fit (engine 0.2.0).** At creation each game draws a hidden `marketFit` of `1 ± marketFitSpread` from its own random stream (`W00/market_fit`). It multiplies both word-of-mouth and marketing awareness growth for the whole run, so identical play can end differently. It does not depend on decisions, and it never changes after creation. Without it, outcomes across seeds were too uniform for any budget to fail except by design.

## 3.2 Runs are event-sourced

Store the **inputs**, not just the state:

- `initialConditions` (business type, location, budget);
- `seed`;
- `engineVersion`;
- the ordered list of `DecisionInput`.

Any state can be rebuilt by replay. This gives free debugging, save/resume, and future shareable challenge replays.

## 3.3 Engine versioning

The model will change. A saved run is pinned to the `engineVersion` it started on.

- Minor tuning can ship as a new version for **new** runs only.
- In-progress runs continue on their pinned version until finished.
- Keep old engine versions runnable (bundled) until no active runs depend on them.

**Optional model blocks do not change the version.** A block that a model does not define (today `orderCosts`, `returns` and `inventory`, used only by the online store, and `cardFees`, used only by the coffee shop's newer releases) is simply not run, and it adds no keys to the state, the outcome or the trace of a model without it. Existing runs therefore replay to identical numbers, and `ENGINE_VERSION` stays put. This is enforced, not assumed: `packages/balance/src/coffee-regression.test.ts` hashes the full output (state, metrics, trace, decisions) of 36 real coffee runs, and `packages/engine/src/orderCosts.test.ts` checks the absent-block case directly. If that regression fails, either the change was a mistake, or it was deliberate: then bump `ENGINE_VERSION`, say what changed here, and re-record.

**Card fees and named fixed costs (coffee shop, 2026-11-30).** With `cardFees` (`rate` and `fixed`), every sale pays `round(rate × price + fixed)`, the same arithmetic as the payment fee in `orderCosts` but with no shipping, no `shippingUnit` field and no online-store wording: the cash line is `card_fees`, the trace note `profit.card_fees` (linked to the concept "What the card company takes"), and cost of goods includes it. It is a separate block because reusing `orderCosts` for a café made the online-store words (shipping, orders) appear in its debrief, which the word-leak tests caught. `otherFixedLines` is data only: it names the parts of `start.otherFixed` for display and for the realism review, the engine still uses the one number, and `validateModel` fails if the lines do not add up to it. Neither block changes the engine version: a model without them runs exactly as before, and the first coffee release (`m-04919e6893218a`, kept in the archive) is replayed in `coffee-regression.test.ts` and gives all 36 hashes it always had. The coffee shop's rules in use are the release `m-104abe72bf915d` (content 0.5.0): card fees of 2.6% plus 15 cents, and a serving rate of 16 customers per staff hour (it was 14: the fee alone made "always cheap" win 59% of scenarios against a 55% limit, and 16 restores 52% and a 30% goal share; that number is a design adjustment, not a sourced one).

**Per-order costs and returns (online store).** With `orderCosts`, the cost of each order is product cost + shipping + payment fee (`shippingCost` is an optional lever so events can change it; the fee is a share of the price plus a flat amount), and cost of goods includes all three. With `returns`, a share of orders is refunded out of revenue and cash; the rate is `baseRate + reputationSlope × (50 − reputation) / 100`, kept within `0..maxRate`, and is an expected value (no random draw, so no other random stream shifts). In this version a returned product is **not** resold, and the shipping and fee on the order are lost; stock arrives in a later slice. The trace explains all of it (`profit.shipping`, `profit.order_fees`, `profit.returns`, `revenue.returns` and the matching cash lines).

**Stock (online store).** With `inventory` the business holds items. Each week, after sales, it orders up to a target position of `demand × (lead time + buffer)` weeks, counting what is already on the way, and **pays for the order at once**; the goods arrive `lead time` weeks later. Sales cannot exceed what is on the shelf, so a demand spike or a late delivery loses orders (the trace says so: `customers.stock_limit`), and a large buffer means cash sitting on a shelf (`cash.stock_purchases` goes out long before the sale brings it back). Cost of goods is the **average cost** of the shelf, so a supplier's new price reaches profit only as the old stock is used up. Buffer and lead time are levers (`stockBuffer`, `leadTime`) that events change, and every temporary change is undone by a later effect. Money is conserved exactly: cash change = profit − change in (stock on the shelf + stock paid for and on its way) − change in receivables + change in payables, and a test checks it on twenty random games. Returned items are still not put back on the shelf. The model is deterministic: no extra random draw, so no other stream shifts.

**A model's numbers are pinned to a run.** A run's record carries `modelHash`, a fingerprint of the model it started on, worked out from the model's actual content (keys sorted, so only content matters; nobody has to bump a number). `pnpm models:release` keeps a copy of the model in use in `packages/content/src/archive.generated.ts`, and `resolveModel(business, hash)` finds the right one for a run:

| Status | Meaning | What happens |
| --- | --- | --- |
| `current` | played on the rules in use | replayed as usual |
| `archived` | played on an earlier release that was kept | replayed on that copy, so it is exactly what it was; carried on under those rules until it ends |
| `unpinned` | saved before runs were stamped | replayed on the rules in use, as it always was |
| `unavailable` | stamped with rules that are neither in use nor kept | cannot be replayed: the app says so (`old_rules`) instead of showing wrong numbers; the server accepts the upload unverified, like another engine version |

A stamp that belongs to the other business's rules is a contradiction and the server rejects it. The archive grows only on a release, not on every tuning change, so a run started on rules that were changed before being released is `unavailable`: run `pnpm models:check` before deploying (HOSTING.md). Exports and uploads carry `versions.model`. This does not pin the **engine**: `engineVersion` still has to match, and a new engine version still needs the old code kept (not done; nothing needs it yet).

## 3.4 Causal trace

Every state change must be attributable. The engine returns a trace so the Consequence screen is honest.

```ts
type CausalTrace = {
  periodId: string;
  effects: Effect[];
};

type Effect = {
  metric: MetricKey | HiddenKey;
  before: number;
  after: number;
  delta: number; // after - before, i.e. change versus the previous period
  drivers: {
    source: "decision" | "event" | "state" | "random" | "model";
    sourceId: string;
    contribution: number; // sums to delta exactly
    note: string; // template key, not free text
  }[];
};
```

**How drivers are computed (implemented):**

- _Multiplicative quantities_ (customers served = potential × awareness × reputation × loyalty × price × marketing × hours × season × event modifiers × noise × capacity limit; labor = headcount × hours × wage) use the **LMDI** method: each factor's contribution is `L(cur, prev) × ln(cur_i / prev_i)`, where `L` is the logarithmic mean. The parts sum exactly to the change and stay stable for small changes.
- _Additive quantities_ (profit, cash, hidden stats) are split term by term: revenue volume, price effect, cost-of-goods volume and unit cost, labor, rent, one-offs, and so on.
- Each driver's `source` comes from **provenance**: the engine remembers which decision or event last changed each lever (price, wage, headcount, and so on), so a customer drop from a price rise is attributed to that decision, not to "state".
- A driver with `sourceId: "rounding"` carries any remaining residual (integer rounding, clamping at 0 or 100). Tests require it to stay tiny, so it cannot hide a wrong driver.
- The trace currently covers `customers`, `revenue`, `profit`, `cash`, and the four hidden stats (`awareness`, `reputation`, `loyalty`, `morale`). Wait time and utilization are not yet attributed.

Example:

```text
customers: -3.8%
  decision  price_raise_latte        -4.6
  state     brand_loyalty (high)     +1.1
  event     competitor_promo         -0.3
```

The UI shows these drivers. Natural-language explanations are templated from the trace. An LLM may only reword template output, never invent drivers.

## 3.5 Data-driven events

Events are authored as data, validated by schema, and tested.

```ts
type EventDefinition = {
  id: string;
  version: number;
  category: EventCategory;
  severity: "info" | "watch" | "important" | "critical";
  titleKey: string;
  summaryKey: string;
  preconditions: Condition[]; // state/metric predicates
  baseProbability: number; // per period
  modifiers: { when: Condition; multiplier: number }[]; // state-dependent multipliers
  cooldownPeriods: number;
  maxOccurrences: number;
  guaranteedAt?: number; // always raised at this period (teaches core concepts early)
  expiresAfter: number; // extra periods the user may defer
  defaultOptionId: string; // applied if the event expires undecided ("do nothing")
  onRaise?: EffectDefinition[]; // world changes that happen regardless of the response
  options: {
    id: string;
    labelKey: string;
    effects: EffectDefinition[]; // immediate + delayed, each with uncertainty bands
    tradeoffs: string[]; // shown to user, e.g. "margin_up", "demand_risk"
  }[];
};

type EffectDefinition =
  | { kind: "stat"; target: StatTarget; mode: "add" | "multiply"; value: Range; delay?: number; note: string }
  | { kind: "demand_mod"; factor: Range; duration: number; delay?: number; note: string }
  | { kind: "sale"; revenue: Range; cost?: Range; cashDelay?: number; delay?: number; note: string }
  | { kind: "expense"; amount: Range; cashDelay?: number; delay?: number; note: string }
  | { kind: "cash"; amount: Range; delay?: number; note: string };
```

`sale` and `expense` with a `cashDelay` create a **receivable** or **payable**: profit is recognized now and cash moves later. This is what lets the product teach "profit and cash are different" with real mechanics.

An event's `onRaise` effects are the world changing (a supplier raises prices); its **options are responses**. This keeps the consequences of doing nothing honest: the cost rise applies whether or not the user acts.

**Implemented lint** (`packages/content/src/lint.ts`): each option's effects are converted to an estimated impact over the run on eight dimensions (profit, cash now, demand, capacity, reputation, loyalty, morale, awareness), using midpoints of ranges, over the run plus a 12-week valuation tail (the same horizon the balance score uses, so a permanent weekly cost is not under-weighted against a one-off cost). An option that is at least as good as another on every dimension and clearly better on one is reported, and the model fails validation. It catches free lunches and dud options; real strategic dominance is tested by simulation in the balance harness.

**Display text** lives in `packages/content/src/strings.ts` under the key families `event.*`, `option.*`, `tradeoff.*`, `note.*` and `concept.*`. The engine exports `TRACE_NOTE_KEYS` (every note it can emit), and tests fail if any of those, or any key an event references, lacks text.

**Location capacity.** `LocationDefinition.capacityFactor` (default 1) scales staffed capacity, so a smaller shop serves fewer customers per staff hour.

Guidelines:

- effects declare **delay** (immediate, 1–4 periods) and **uncertainty** (range), not point values;
- option `tradeoffs` are shown pre-decision; exact effect numbers are not;
- no option may be a strict improvement over another across all dimensions (checked by lint).

## 3.6 Model calibration

Numbers such as price elasticity, wage pressure, and seasonality are **assumptions**.

- Every parameter lives in a single parameter file with `source` and `confidence` fields (published benchmark, industry rule of thumb, or "designer estimate").
- "Designer estimate" parameters are acceptable for MVP but must be marked and reviewed before any claim of realism is made.
- Show users plain-language framing such as "simplified model", not claims of precise prediction.

---

# 4. Metric Store

- Append-only snapshots keyed by `(businessId, periodId, source)`.
- Corrections create a new snapshot version; old versions are retained for audit.
- Derived metrics (gross margin, labor % of revenue, cash cover) are computed by a single metrics library, not by individual heuristics.
- Provide a baseline service: trailing-N-period own history, if enough history exists; otherwise a named benchmark range (see §6.3).

---

# 5. Business Health Scoring

Defined in `PRODUCT_SPEC.md` §8.2. Implementation requirements:

- scoring is a pure function of Metric Store data;
- every dimension score returns `{ score, status, drivers[], dataQuality }`;
- the overall score is never shown without access to its drivers;
- weights and thresholds live in config and are versioned like rules.

---

# 6. Heuristic Engine

## 6.1 Rule interface

```ts
interface HeuristicRule {
  id: string;
  version: string;
  requires: DataRequirement[]; // metrics + granularity + minimum history
  evaluate(ctx: RuleContext): Finding | null;
}

type DataRequirement = {
  metric: MetricKey;
  minPeriods: number;
  granularity: "week" | "month" | "any";
  optional?: boolean;
};
```

## 6.2 Requirements gate

Before `evaluate` runs, the engine checks `requires` against `completeness`.

- Required data missing → rule is **skipped**, not guessed. The UI can show "We can't check inventory without inventory data. Add it to unlock this check."
- Optional data missing → the rule may run with lowered confidence.

## 6.3 Cold start

New businesses have no history.

- With enough own history (default: ≥ 3 periods), use own trailing baseline.
- Otherwise use a named benchmark range for the business type. Findings based on benchmarks are tagged `basis: "benchmark"` and capped at `confidence: "low"` or `"medium"`.
- Never present a benchmark-based finding with the same phrasing as an own-history finding.

## 6.4 Confidence

Confidence is computed, not asserted:

- data completeness (provided vs derived vs missing);
- number of periods;
- baseline basis (own history > benchmark);
- signal-to-noise (magnitude relative to normal variation).

`confidence.reasons` is shown to the user in plain language.

## 6.5 Impact estimates

- Always present as an estimate with the basis ("based on last 4 weeks").
- Show a range when uncertainty is material.
- No estimate is shown if the basis is missing.

## 6.6 Rules stay code, not a DSL (for now)

For MVP, rules are TypeScript modules with unit tests. Do not build a rule-authoring DSL until there are enough rules (rough threshold: 30+) that authoring friction is proven.

---

# 7. Live Data Ingestion

CSV is deceptively hard. Treat it as a major subsystem.

## 7.1 Pipeline

```text
upload → parse → detect format → column mapping → validate → normalize → reconcile → write snapshots → run heuristics
```

## 7.2 Requirements

- encodings (UTF-8, UTF-8 BOM, common Windows encodings);
- decimal and thousands separators by locale;
- multiple date formats, with explicit user confirmation when ambiguous;
- saved mapping templates per business;
- **idempotent re-upload:** uploading the same period again replaces that period's snapshot (versioned), never duplicates;
- validation messages in plain language (see UX_SPEC error states);
- a preview step showing parsed rows before commit;
- clear rule for mixed granularity (weekly and monthly data for the same range).

## 7.3 Accounting reality

Live data is usually cash-basis or messy accrual. The model must not assume clean accounting.

- Record whether a figure is cash or accrual if known; default "unknown".
- Heuristics that depend on the distinction (for example, Working Capital Issue) must declare it in `requires`.

## 7.4 Privacy and security

- Real financial data: encrypt at rest and in transit; scope strictly by business and user.
- Provide delete-my-data for a business, including snapshots and uploads.
- Log access to Live data (audit).
- Do not send raw Live data to any third-party LLM service. If an LLM is used, send only the minimum aggregate, pre-templated text.

---

# 8. LLM Usage Boundaries

Allowed:

- rewording template-generated explanations for tone or reading level;
- scenario flavor text and names;
- a user-facing "ask about this finding" feature that is grounded in the finding's evidence and trace.

Not allowed:

- generating or altering any number;
- inventing causes not present in the trace or finding;
- choosing the "right" option for the user.

All LLM output is optional: the product must be fully functional with templates only.

---

# 9. Testing Strategy

## 9.1 Unit and golden tests

- Engine: golden-file tests for fixed `(state, decisions, seed)` inputs.
- Metrics library: unit tests on all derived metrics, including edge cases (zero revenue, negative cash).
- Rules: each rule has fixtures for triggered, not triggered, insufficient data, and borderline cases.

## 9.2 Property-based tests

- cash conservation (changes reconcile to sources and uses);
- no negative inventory or headcount;
- trace contributions sum to each delta;
- same inputs always produce same outputs (determinism).

## 9.3 Monte Carlo balance testing

Implemented in `packages/balance` (`pnpm balance`, and `pnpm balance:check` in CI, about 4 seconds for 5,040 games).

Five scripted strategies (do-nothing, cheap, growth, balanced, random) play the same seeds across every location and budget. Score = final cash + 12 weeks of run-rate profit. The build fails when any of these bands is violated (`packages/balance/src/bands.ts`):

- **bankruptcy**: Hard 25-60%, Normal 0-10%, Easy 0-3% (all strategies pooled). Rebased from the illustrative "10-40% on Normal": with the fixed UX budgets and a 12-week run only Hard can plausibly fail. Revisit for the 52-week run;
- **decisions matter**: best minus worst strategy is at least 25% of the median strategy's score;
- **do-nothing is never the best strategy**;
- **no dominant strategy**, and **no strategy is best in more than 55% of scenarios**;
- **acting is not punished**: cheap, growth and balanced each beat do-nothing in at least 40% of paired games;
- **no runaway values** (non-finite results, final cash over 20 times the start, more than 5 times a location's customer potential);
- **no solved event**: no event has the same option as the clear winner in every location and budget.

Limits: the bots are crude archetypes, and a passing report shows the model has no obvious exploit, not that it is fun or realistic.

## 9.4 Simulation as heuristic test generator

Because the simulation writes the same Metric Store schema as Live Mode, scenarios can be authored to trigger each heuristic (for example, a growth-with-falling-margin scenario) and used as end-to-end fixtures for the Heuristic Engine and UI.

---

# 10. Persistence Sketch

Not final. Illustrates the event-sourced shape.

```text
user
business            (id, user_id, mode: simulation|live, type, currency, ...)
sim_run             (id, business_id, seed, engine_version, initial_conditions, status)
sim_decision        (run_id, period_id, event_id, option_id, prediction, created_at)
metric_snapshot     (business_id, period_id, source, version, metrics JSONB, completeness JSONB)
upload              (id, business_id, filename, mapping, status, created_at)
finding             (id, business_id, rule_id, rule_version, period_id, payload JSONB, status)
decision_record     (id, business_id, finding_id, option_id, prediction, outcome_refs)
```

Simulation hidden state is **derived by replay** or cached, never user-visible via the same API as Live Mode.

---

# 11. Suggested Technical Direction (non-binding)

- TypeScript throughout.
- Monorepo with a **pure `engine` package** (no framework or I/O dependencies) used by both server and client.
- `metrics`, `heuristics`, and `health` as separate pure packages that read Metric Store types only.
- Web app: React-based framework with server rendering for landing and onboarding; client-side for the interactive loop.
- Postgres for persistence.
- Server-authoritative for Live data; simulation may run client-side initially, and move to server-verified if leaderboards or shared challenges arrive (Phase 6).
- No LLM dependency in MVP.

---

# 12. Open Technical Decisions

1. Run the simulation client-side, server-side, or both? (Affects offline play, cheating, and versioning.)
2. Where do benchmark ranges for cold-start heuristics come from, and who owns updating them?
3. Anonymous play before account creation: how long can a run persist without an account?
4. How will model parameters be reviewed for realism (domain expert review, public data)?
5. Single currency per business, or multi-currency from the start? (Recommendation: single currency, ISO code stored.)
6. **Cross-browser replay.** The state path avoids transcendental math (see §3.1), but this is not yet verified. Run the replay and golden tests in Chromium, Firefox, and WebKit before shipping shared replays or leaderboards.
7. **Calibration of the capacity cliff.** In the provisional model, wait time rises sharply once utilization passes about 90% (downtown reaches the 20-minute cap by week 11 with the default staffing). Decide in M2/M3 whether that shape is the intended teaching moment or too punishing.
