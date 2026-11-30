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

## Shared Business Engine

Both modes should share the same conceptual business model.

### Core entities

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

---

# 6. Simulation Engine

## Design principle

The simulation should be deterministic enough to be explainable, but variable enough to feel alive.

Do not use an LLM as the source of numerical truth.

Use a rules / model-driven simulation engine.

AI may explain outcomes, summarize issues, or generate scenario flavor text, but the underlying calculations should come from the simulation model.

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

- labor cost / revenue > 115% of historical average;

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

- cash < 2 × monthly fixed cost;

THEN:

- flag: `Low Cash Runway`.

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

- 12 simulated months;
- 1 turn = 1 week;
- approximately 30 meaningful decision events;
- approximately 20 random / conditional events.

## MVP metrics

- Cash
- Revenue
- Profit
- Customers
- Employees
- Business Health

## MVP features

### Must Have

1. responsive app shell;
2. account creation;
3. choose Simulation or Live Business;
4. coffee-shop simulation onboarding;
5. business dashboard;
6. event feed / Today queue;
7. event detail;
8. decision selection;
9. simulation engine;
10. consequences;
11. business-health summary;
12. basic charts;
13. founder profile;
14. heuristic engine;
15. manual Live Business data entry;
16. CSV upload for Live Mode;
17. issue detection;
18. suggested actions;
19. decision history.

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

---

# 17. Roadmap

## Phase 1 — Simulation MVP

- Coffee Shop
- deterministic engine
- events
- decisions
- consequences
- dashboard
- founder progression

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
