# Product Specification

## 1. Product Summary

### Working concept

A responsive web application that helps people:

1. learn how to run a business through simulation;
2. understand the consequences of business decisions;
3. transition from simulation into managing a real business;
4. detect operational and financial problems;
5. understand why those problems are happening;
6. evaluate possible actions before making a decision.

The same underlying business model powers both Simulation Mode and Live Business Mode.

### Core product loop

**Observe → Diagnose → Decide → Act → Learn**

In Simulation Mode:

- the system generates business conditions and events;
- the user decides how to react;
- the simulation engine calculates consequences.

In Live Business Mode:

- real business data creates the observations;
- the heuristic engine detects issues;
- the app explains possible causes and options;
- the business owner decides what to do;
- the app monitors the result over time.

### Core product principle

> The system creates conditions, detects issues, and explains trade-offs. The user makes the decision.

The app should never feel like an autopilot that runs the business without the owner.

---

# 2. Product Vision

## Vision

Create a product that starts as an approachable business simulation and can grow into a real business operating and decision-support system.

The product should sit between four categories:

- business simulation;
- business education;
- business analytics;
- business management.

The long-term lifecycle is:

**Play → Learn → Start → Manage → Improve**

## Main positioning

### For beginners

> Learn to run a business before risking your money.

### For real business owners

> Know what is happening in your business, why it is happening, and what you can do next.

## 2.1 Key Assumptions to Validate

The product combines two experiences. Each rests on assumptions that must be tested before heavy investment. Monetization is intentionally deferred until these hold.

| #   | Assumption                                                                     | How to test                                                                                         | Early signal of success (proposed)                                                                       |
| --- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| A1  | People will keep making decisions in a simulation when consequences are clear. | Playtest the Core Loop Slice (§12) with 8–10 target users.                                          | ≥ 70% finish 8 simulated weeks in one sitting or two.                                                    |
| A2  | Users actually learn business concepts (profit vs cash, margin, capacity).     | Predict-then-reveal accuracy over time; short concept checks.                                       | Prediction accuracy improves between early and late events; users can explain profit vs cash after play. |
| A3  | Heuristic findings on real (minimal) data are correct and useful to owners.    | Concierge test: run the rules by hand on ~10 owners' monthly numbers and review findings with them. | ≥ 60% of findings rated "true and worth acting on".                                                      |
| A4  | Simulation users are interested in applying the system to a real business.     | Intent signal at end of a run ("Use this on a real business").                                      | Measurable click-through; qualitative interviews.                                                        |
| A5  | The simulation is believable enough that experienced people don't dismiss it.  | Review by 3–5 people who have run a small business.                                                 | No "this is unrealistic" blockers on core mechanics.                                                     |

Which assumptions are most uncertain decides what to build first (see Roadmap, Phase 0).

---

# 3. Target Users

## Primary Persona A — Aspiring Founder

Characteristics:

- has little or no business-management experience;
- may have an idea but does not understand business fundamentals;
- finds accounting and finance terminology intimidating;
- enjoys interactive learning more than courses;
- wants to experiment without losing real money.

Primary goals:

- understand how businesses work;
- test business decisions;
- learn finance and operations naturally;
- gain confidence before starting a real business.

## Primary Persona B — New Small-Business Owner

Characteristics:

- already started a business;
- handles many things personally;
- has sales but is not sure why profit is low;
- may rely heavily on spreadsheets;
- may know revenue but not unit economics, margin, or cash flow.

Primary goals:

- understand whether the business is healthy;
- spot problems quickly;
- know what to investigate;
- make better decisions;
- avoid running out of cash.

## Secondary Persona — Small-Business Manager

Characteristics:

- responsible for a location, department, or small company;
- understands basic business concepts;
- wants simple issue detection without a complex BI system.

Primary goals:

- monitor performance;
- detect operational issues;
- compare actual vs expected;
- evaluate decisions.

---

# 4. Product Modes

## 4.1 Simulation Mode

The app creates a simulated business environment.

The user:

- chooses a business type;
- chooses starting conditions;
- receives system-generated events;
- decides how to respond;
- advances time;
- experiences consequences;
- learns business concepts through outcomes.

The system must not expose a single “correct” answer for most decisions.

Each decision should create trade-offs.

Example:

**Decision:** reduce staffing.

Possible immediate effects:

- labor cost decreases;
- short-term profit improves.

Possible delayed effects:

- wait time increases;
- employee morale decreases;
- customer satisfaction decreases;
- turnover risk increases.

## 4.2 Live Business Mode

The app uses real business data.

Initial MVP inputs:

- manual entry;
- CSV;
- spreadsheet uploads.

Later integrations:

- accounting;
- POS;
- banking;
- payroll;
- e-commerce;
- marketing;
- inventory.

The system:

- monitors key metrics;
- applies business heuristics;
- detects anomalies and issues;
- explains likely causes;
- estimates impact;
- offers possible actions;
- tracks decisions and outcomes.

---

# 5. Product Architecture

## Shared Metrics Seam

Both modes share the same **conceptual business model** and the same **Metric Store**, but not a single engine.

- Simulation is a _forward model_: state and decisions produce the next state.
- Live Mode is _observational_: real data is ingested and interpreted.
- Both write period snapshots into the same Metric Store.
- Heuristics, health scoring, analytics, and decision UI read only from the Metric Store, so they behave identically in both modes.

See `ENGINE_SPEC.md` for the technical contract.

### Core entities (full model; implement only the MVP subset below)

- Business

- Business
- Location
- Product / Service
- Employee
- Supplier
- Customer segment
- Marketing channel
- Cash account
- Loan / debt
- Inventory item
- Decision
- Event
- Metric
- Heuristic
- Goal
- Period
- Scenario

### Core dimensions

- revenue;
- units / customers;
- price;
- variable cost;
- fixed cost;
- labor;
- cash;
- capacity;
- inventory;
- marketing;
- customer satisfaction;
- employee satisfaction;
- reputation;
- debt;
- profitability.

### MVP entity subset

Implement only what the Coffee Shop loop needs:

- Business, Location, Product, Employee, Supplier;
- Cash account;
- Event, Decision, Metric, Heuristic, Goal, Period.

Add other entities (Customer segment, Marketing channel, Loan, Inventory item, Scenario) only when a feature requires them.

---

# 6. Simulation Engine

## Design principle

The simulation should be deterministic enough to be explainable, but variable enough to feel alive.

Do not use an LLM as the source of numerical truth.

Use a rules / model-driven simulation engine.

AI may explain outcomes, summarize issues, or generate scenario flavor text, but the underlying calculations should come from the simulation model.

## Engine requirements

1. **Pure and deterministic.** Same starting conditions, decisions, seed, and engine version always produce the same result.
2. **Explainable.** Every change in a metric carries a _causal trace_ (which decision, event, or state contributed how much). The Consequence screen is built from this trace, not from generated prose.
3. **Replayable.** A run is stored as starting conditions + seed + decisions, so any point can be reconstructed.
4. **Versioned.** A run stays on the engine version it started with.
5. **Uncertain, not arbitrary.** Option effects have delays and ranges. Users see trade-off tags before deciding, not exact numbers.
6. **No dominant strategy.** Balance is tested by simulating thousands of seeded runs with scripted strategies; a strategy that wins everywhere is a bug.
7. **Calibrated and honest.** Model parameters record their source ("benchmark", "rule of thumb", "designer estimate"). The product describes itself as a simplified model, not a prediction.

Details: `ENGINE_SPEC.md` §3.

## Example state variables

Visible:

- cash;
- revenue;
- profit;
- customers;
- employees;
- average order value;
- gross margin;
- debt.

Hidden or partially hidden:

- customer loyalty;
- employee morale;
- brand reputation;
- supplier reliability;
- capacity utilization;
- demand elasticity;
- product quality;
- operational stress.

## Event generation

Events should use:

**Probability × Business context × Current state**

Example:

If staffing is low and demand is high:

- burnout probability increases;
- slow service probability increases;
- negative review probability increases.

If inventory is cut aggressively:

- stockout probability increases.

If marketing spend rises:

- traffic may increase;
- capacity pressure may increase.

## Event categories

- Market
- Supplier
- Customer
- Employee
- Operations
- Economy
- Opportunity
- Finance
- Regulation
- Seasonal

## Example event

**Supplier price increase**

Context:

- coffee bean supplier raises price by 11%.

Possible decisions:

1. keep current price;
2. increase customer price;
3. switch supplier;
4. reduce portion;
5. monitor and wait.

The engine calculates different consequences for each choice.

---

# 7. Heuristic Engine

## Purpose

The heuristic engine should detect business patterns using transparent and testable rules.

The first version should prioritize heuristic knowledge over machine learning.

## Example rules

### Unprofitable growth

IF:

- revenue growth > 10%;
- profit growth < 0%;

THEN:

- flag: `Unprofitable Growth`.

### Labor efficiency deterioration

IF:

- labor cost / revenue > 115% of baseline;
  - baseline = the business's own trailing average when at least 3 periods exist;
  - otherwise a named benchmark range for the business type (lower confidence, labeled as a benchmark);

THEN:

- flag: `Labor Efficiency Deterioration`.

### High-volume low-margin product

IF:

- product volume is high;
- contribution margin is below threshold;

THEN:

- flag: `High-Volume Low-Margin Product`.

### Cash runway risk

IF:

- cash cover is below 2 months (cash ÷ average monthly fixed cost); OR
- the business is burning cash and runway is below 3 months (cash ÷ average monthly net cash burn);

THEN:

- flag: `Low Cash Runway`.

Note: _cash cover_ and _runway_ are different measures. Cash cover assumes no revenue; runway uses actual net burn. The explanation shown to the user must say which one triggered the flag.

### Working capital issue

IF:

- accounting profit is positive;
- cash is declining materially;

THEN:

- flag: `Possible Working Capital Issue`.

### Inventory overstock

IF:

- inventory increases;
- sales remain flat;

THEN:

- flag: `Potential Overstock`.

## Heuristic output

Every triggered heuristic should return:

- title;
- severity;
- affected metric;
- explanation;
- evidence;
- likely causes;
- estimated impact;
- possible actions;
- confidence;
- related metrics.

## Data requirements per rule

A rule only runs when the data it needs exists. Missing data means the rule is **skipped and the user is told what to add**, never guessed.

| Rule                           | Required data                      | Optional (raises confidence)     |
| ------------------------------ | ---------------------------------- | -------------------------------- |
| Unprofitable Growth            | revenue, profit (≥ 2 periods)      | customer count, order count      |
| Labor Efficiency Deterioration | labor cost, revenue                | hours worked, headcount          |
| High-Volume Low-Margin Product | per-product volume and cost/price  | —                                |
| Low Cash Runway                | cash balance, fixed costs          | net burn history (≥ 3 periods)   |
| Possible Working Capital Issue | profit, cash balance (≥ 3 periods) | receivables, payables, inventory |
| Potential Overstock            | inventory value, sales             | per-item inventory               |

This table drives the Live Business minimum input schema (§13).

## Cold start and confidence

- New businesses have little history. Without own history, rules fall back to named benchmarks and report lower confidence.
- Confidence is computed from data completeness, number of periods, baseline type (own history beats benchmark), and signal strength.
- The UI explains _why_ confidence is what it is.
- Estimated impact is always labeled an estimate with its basis (for example, "based on the last 4 weeks"). No estimate is shown without a basis.

## Quality bar for every rule

- written with fixtures for: triggered, not triggered, insufficient data, borderline;
- states its required data and granularity;
- reviewed for false-positive cost: an alarming wrong finding is worse than a missed minor one.

See `ENGINE_SPEC.md` §6.

---

# 8. Analytics Model

The analytics layer should answer:

1. What changed?
2. Why did it change?
3. What is the financial or operational impact?
4. What could the owner do next?

## Core business-health dimensions

- Sales
- Profitability
- Cash
- Operations
- Customers
- People
- Inventory
- Growth

For MVP, start with:

- Sales
- Profitability
- Cash
- Operations
- People

## Example Business Health view

- Sales: Strong
- Profitability: Improving
- Cash: Healthy
- Operations: Needs Attention
- People: Good

The app should avoid overwhelming users with dozens of metrics.

## 8.2 Business Health Score

The score must be explainable. A number nobody can interrogate erodes trust.

### Dimension scores

Each MVP dimension gets a 0–100 score from a small set of defined metrics.

| Dimension     | MVP inputs                                                                                         |
| ------------- | -------------------------------------------------------------------------------------------------- |
| Sales         | revenue trend vs baseline; customer / order count trend                                            |
| Profitability | net margin level; gross margin trend                                                               |
| Cash          | cash cover (months); cash trend                                                                    |
| Operations    | capacity utilization and service signals (Simulation); cost-per-order trend (Live, if data exists) |
| People        | labor cost as % of revenue vs baseline; staffing load                                              |

### Status labels

Label = level band + optional trend.

- 80–100: **Strong**
- 60–79: **Good**
- 40–59: **Needs Attention**
- 0–39: **At Risk**
- Trend marker: improving / steady / worsening (shown as text and icon, not color alone).

### Overall score

- Weighted average. Starting weights (tunable): Cash 30%, Profitability 25%, Sales 20%, Operations 15%, People 10%.
- **Floor rules:** if Cash < 25, overall is capped at 49; if any other dimension < 40, overall is capped at 69. A business can be sales-strong and still be one payroll away from failing.

### Transparency rules

- Every score is tappable: it shows its drivers and the metrics behind them ("How is this calculated?").
- A dimension without enough data shows **Not enough data**, is excluded from the average, and the overall score displays its data coverage (for example, "based on 4 of 5 areas").
- Weights and thresholds are configuration, versioned like rules.

---

# 9. Decision Framework

Every issue or event should follow the same interaction pattern.

## Step 1 — Context

Explain what happened.

## Step 2 — Evidence

Show the relevant numbers.

## Step 3 — Impact

Estimate what happens if the user does nothing.

## Step 4 — Options

Show multiple possible actions.

## Step 5 — User decision

The user chooses.

## Step 6 — Outcome

Simulation Mode:

- engine calculates consequences.

Live Mode:

- system records the decision;
- app monitors subsequent data.

## Step 4b — Predict (optional, encouraged)

Before choosing, the user may record what they expect to happen (for example: "profit up, customers down slightly"). Prediction is quick (a few taps), never blocks the decision, and is stored with the decision.

It supports learning, because comparing expectation to result is how intuition improves, and it keeps the product from handing out answers.

## Step 7 — Reflect

After the outcome:

- show prediction vs actual;
- show _why_ it happened, from the causal trace (Simulation) or from subsequent data (Live);
- allow the user to note what they would do differently.

"No best answer" does not mean "no feedback". The product never labels an option correct or wrong, but it always shows what happened and why.

**Counterfactuals (Simulation only).** Because runs are deterministic, the engine can replay the same seed with a different option and show "what would have happened if you had chosen B". Offer this after the outcome, or in the end-of-run debrief, never before the user has decided.

---

# 10. Learning Model

The app should teach business concepts at the moment they become relevant.

Do not present a large up-front business course.

## Progressive unlock examples

Start:

- Sales
- Costs
- Profit
- Cash

Later unlock:

- Gross Margin
- Contribution Margin
- Labor Efficiency
- Customer Acquisition Cost
- Inventory Turnover
- Cash Runway
- Working Capital

## Beginner explanation example

> Gross Margin shows how much money remains after the direct cost of the product or service.

## Manager explanation

> Gross Margin: 31%, down from 36%.

## Expert explanation

> GM: 31.2%, MoM -480 bps.

## Learning objectives and measurement

Each teachable concept has:

- a trigger (the moment it becomes relevant in the user's own business);
- a plain explanation at three levels (beginner, manager, expert);
- a predict-then-reveal moment;
- a lightweight check.

MVP concepts:

| Concept                      | Natural trigger                     |
| ---------------------------- | ----------------------------------- |
| Profit vs cash               | Profitable but cannot cover payroll |
| Gross margin                 | First supplier price change         |
| Fixed vs variable cost       | First slow week, rent still due     |
| Capacity and service quality | Busy period with low staffing       |
| Price vs demand trade-off    | First price change                  |
| Staffing trade-off           | Cutting or adding hours             |

Measured through:

- prediction accuracy per concept over time;
- "explain this" taps (a signal of unfamiliarity);
- optional end-of-run recap questions.

The product claim "you learn business by doing" should be backed by these measures (see Product Metrics).

---

# 11. Founder Progression

Simulation Mode should include progression without becoming childish.

## Founder profile dimensions

- Finance
- Operations
- Marketing
- People
- Growth
- Strategy

## Example achievements

- First Profitable Month
- $100K Revenue
- Survived a Cash Crisis
- 90% Customer Satisfaction
- First Expansion
- Paid Off a Loan

## Founder levels

Example:

1. Starter
2. Operator
3. Builder
4. Manager
5. Strategist
6. Owner
7. Multi-Business Operator

---

# 12. MVP Scope

## Initial business type

**Coffee Shop**

Reason:

- universally understandable;
- simple transaction model;
- supports pricing, labor, rent, inventory, marketing, customer satisfaction, and cash flow;
- allows many useful scenarios.

## MVP simulation length

Full MVP (Stage 1):

- 12 simulated months;
- 1 turn = 1 week;
- approximately 30 meaningful decision events;
- approximately 20 random / conditional events.

Core Loop Slice (Stage 0): 8–12 weeks and about 10 authored events (see Delivery stages).

## MVP metrics

- Cash
- Revenue
- Profit
- Customers
- Employees
- Business Health

## Delivery stages

The earlier "Must Have" list mixed two products and 19 features. Scope is now staged so each stage tests a specific assumption (see §2.1).

### Stage 0 — Core Loop Slice (build first)

**Goal:** prove that the Observe → Decide → Consequence → Reflect loop is engaging (A1), teaches (A2), and is believable (A5).

In scope:

1. minimal responsive shell (Home, Today, Decisions);
2. Coffee Shop onboarding (location, budget, name), no account required; progress stored locally or anonymously;
3. Home with the four beginner metrics (Cash, Revenue, Profit, Customers) and a basic Business Health summary;
4. Today queue, event detail, decision screen with the optional **Predict** step;
5. consequence screen with **causal drivers** and a reflect prompt;
6. the simulation engine (pure, seeded, versioned) with about 10 authored events over 8–12 weeks;
7. the Monte Carlo balance harness;
8. simple decision history.

Out of scope: accounts, founder profile, achievements, advanced charts, Live Mode.

**Exit criteria:** users complete the slice, can explain what happened and why, prediction accuracy improves over the run, and experienced business people do not reject the core mechanics as unrealistic.

### Stage 1 — Simulation MVP

1. full 12-month run (about 30 decision events and 20 conditional events);
2. account creation, save and resume;
3. business-health drill-down (see §8.2);
4. basic charts (revenue, profit, cash);
5. heuristic engine running on simulation data, with findings shown in Insights;
6. end-of-run debrief: summary, counterfactual replays, and "play again with a different seed or location";
7. founder profile (lite): levels and dimension scores, about 6 achievements;
8. decision history with outcomes.

### Stage 2 — Live Business Lite

Starts only after the concierge validation (Phase 0, assumption A3) shows the findings are useful on real data.

1. choose Simulation or Live Business;
2. manual data entry;
3. CSV upload with column mapping, preview, and idempotent re-upload;
4. data-sufficiency feedback ("what we can and cannot check with this data");
5. issue detection and suggested actions, with confidence and estimate labels;
6. decision log with expected vs actual outcome.

### Not MVP

- multi-player;
- large marketplace;
- deep accounting;
- automated bookkeeping;
- multiple industries;
- complex AI agents;
- automatic business decisions;
- tax filing;
- payroll execution;
- banking transactions;
- investor marketplace.

---

# 13. Live Business MVP

The first Live Mode does not need many integrations.

## Inputs

Allow:

- revenue;
- variable costs;
- payroll / labor;
- rent;
- marketing;
- other operating expenses;
- cash balance;
- customer count;
- units / orders.

Possible methods:

- manual form;
- monthly CSV;
- weekly CSV.

## Minimum input schema

What the user provides determines which checks can run. Group inputs into tiers so users can start small and unlock more.

**Tier 1 — minimum for core findings** (per period):

- period (week or month);
- revenue;
- variable / cost of goods costs;
- labor cost;
- rent and other fixed costs;
- cash balance at period end.

Unlocks: Unprofitable Growth, Labor Efficiency, Low Cash Runway, basic Working Capital check, Sales / Profitability / Cash / People health dimensions.

**Tier 2 — richer operations:**

- customer or order count;
- marketing spend.

Unlocks: per-order economics, marketing efficiency, Customers dimension, better Operations signals.

**Tier 3 — deeper diagnosis:**

- inventory value;
- receivables and payables;
- per-product sales and cost.

Unlocks: Potential Overstock, Working Capital cause attribution, High-Volume Low-Margin Product.

Rules:

- Recommend at least 3 periods of history (6+ for trend-based checks). Fewer periods still produce a report, with lower confidence.
- Ask whether figures are cash-basis or accrual (default "not sure").
- A check that cannot run says what data would unlock it.
- Monthly and weekly data are stored at their own granularity; checks declare which they need (see `ENGINE_SPEC.md` §2.2).

## Output

- Business Health
- issue detection
- metric trends
- simple diagnostic explanations
- estimated financial impact
- suggested actions
- decision log

---

# 14. Responsive Product Strategy

The product is a web app suitable for:

- desktop;
- tablet;
- mobile.

## Desktop

Primary use:

- detailed analytics;
- management;
- configuration;
- scenario analysis.

## Tablet

Primary use:

- dashboard;
- review;
- management;
- simulation.

## Mobile

Primary use:

- Today queue;
- events;
- decisions;
- quick business health;
- alerts;
- simple analytics.

The experience should not rely on desktop-only interaction patterns.

---

# 15. Navigation

Primary navigation:

- Home
- Business
- Decisions
- Insights
- More

Desktop may render this as a sidebar.

Mobile should use a bottom navigation bar.

## Home

Purpose:

- current state;
- most important numbers;
- items needing attention;
- current goals.

## Business

Purpose:

- products;
- people;
- suppliers;
- locations;
- operational details.

## Decisions

Purpose:

- active decisions;
- pending decisions;
- decision history;
- outcome tracking.

## Insights

Purpose:

- business health;
- metrics;
- trends;
- heuristic findings;
- scenario analysis.

## More

Purpose:

- profile;
- settings;
- integrations;
- simulation configuration;
- founder profile;
- help.

---

# 16. Product Metrics

## Activation

A new simulation user should:

- create a business;
- make first decision;
- see first consequence.

Target activation event:

`first_decision_outcome_viewed`

## Retention

Potential retention drivers:

- weekly simulated periods;
- new events;
- goals;
- founder progression;
- achievements;
- scenario challenges;
- ongoing Live Business monitoring.

A 12-month run is finite, so retention beyond the first run needs deliberate design:

- replay with a different location, budget, or seed;
- counterfactual replays ("what if I had chosen B?");
- scenario challenges with fixed seeds;
- a second business type (later phase);
- a path into Live Mode.

## Key product metrics

- simulation started;
- first decision completed;
- first consequence viewed;
- week-1 retention;
- simulation completion rate;
- Live Mode conversion;
- issues viewed;
- suggested actions viewed;
- decisions recorded;
- weekly active businesses.

## Learning metrics

Engagement alone does not show the product teaches.

- prediction accuracy over a run (early vs late);
- share of users who make at least one prediction;
- "explain this" taps per concept, trending down over time;
- recap-question correctness (optional end-of-run);
- decisions where the user later revisits or changes strategy after a bad outcome.

## Trust metrics (Live Mode)

- findings rated "true" vs "not true" by the owner;
- findings rated "useful" vs "not useful";
- suggested actions taken, and whether the outcome improved;
- share of findings skipped for insufficient data (a data-input quality signal).

---

# 17. Roadmap

## Phase 0 — Validation (before heavy build)

Run in parallel with Stage 0:

- **Concierge test (A3):** collect monthly numbers from about 10 small-business owners, run the heuristic rules by hand, and review findings with them. Record which findings were true, useful, or wrong, and what data was missing.
- **Realism review (A5):** show the planned Coffee Shop mechanics and event list to 3–5 people who have run a small business.
- Decide the Live minimum input schema from what owners can actually provide.

## Phase 1 — Simulation MVP

Staged (see Delivery stages in §12):

- **Stage 0 — Core Loop Slice:** Coffee Shop, pure deterministic engine, ~10 events, decisions with Predict, consequences with causal drivers, balance harness.
- **Stage 1 — Simulation MVP:** full 12-month run, accounts, health drill-down, charts, heuristics on simulation data, end-of-run debrief, founder profile (lite).

If Phase 0 shows stronger evidence for Live (A3) than for simulation (A1), Phase 2 may move ahead of Stage 1. The Metric Store seam makes that reordering cheap.

## Phase 2 — Live Business Lite

- manual data;
- CSV;
- heuristics;
- business health;
- action suggestions;
- decision log.

## Phase 3 — Scenario Intelligence

- What-if simulator;
- price change simulation;
- hiring simulation;
- cost shock simulation;
- growth simulation.

## Phase 4 — Integrations

Potential categories:

- accounting;
- bank;
- POS;
- payroll;
- e-commerce;
- marketing.

## Phase 5 — More Business Types

Possible:

- restaurant;
- salon;
- online store;
- cleaning service;
- retail shop;
- SaaS startup.

## Phase 6 — Community / Challenges

- weekly scenario;
- leaderboard;
- challenge replay;
- friend comparison;
- business scenario sharing.

---

# 18. Non-Goals

The product should not become:

- a full ERP;
- bookkeeping software;
- generic BI software;
- a business-course platform;
- a fully automated AI CEO;
- a traditional tycoon game.

The unique product value is the combination of:

**Simulation + Management + Heuristics + Analytics + Decision Support**

---

# 19. Open Questions

Decisions intentionally not made yet.

1. **Business model.** Deliberately deferred until the product loop (A1, A2) and the Live findings (A3) are validated. Candidates to evaluate later include education and institutional use, subscription for Live Mode, and others.
2. **First audience.** Is the first group learners (Persona A) or small-business owners (Persona B)? Phase 0 evidence should decide the order of Stage 1 and Stage 2.
3. **Model realism.** Who reviews simulation parameters, and against which sources?
4. **Benchmarks.** Where do cold-start benchmark ranges come from, and who maintains them?
5. **Anonymous play.** How long can a run persist before account creation?
6. **Success definition for learning.** What level of prediction improvement or concept recall counts as "teaches"?
7. **Naming.** The product name is still open.
