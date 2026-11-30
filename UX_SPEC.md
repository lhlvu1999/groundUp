# UI/UX Specification

## 1. UX Direction

The product should feel:

- approachable enough for a first-time founder;
- serious enough for a real business owner;
- playful without becoming childish;
- analytical without becoming intimidating;
- responsive across desktop, tablet, and mobile.

Reference feeling:

**modern fintech + management simulation + progressive learning**

Avoid:

- enterprise-dashboard overload;
- cartoon-heavy game UI;
- dense accounting screens;
- excessive jargon;
- hidden consequences;
- “AI says this is the correct answer” interactions.

---

# 2. UX Principles

## 2.1 Decision First

The product should focus on decisions, not raw data.

Bad:

> 42 charts on the home screen.

Better:

> Three things need your attention today.

## 2.2 Progressive Complexity

Beginner users should initially see:

- Cash
- Sales
- Profit
- Customers

Advanced metrics unlock or appear only when relevant.

## 2.3 Explain in Context

Teach concepts when the user experiences them.

Example:

The user becomes profitable but cannot pay payroll.

That is when the product explains:

> Profit and cash are different.

## 2.4 No Forced Correct Answer

Simulation decisions should present trade-offs.

The user must choose.

**No best answer does not mean no feedback.** Options are never labeled correct or wrong, but after every decision the product shows what happened and why (see Consequence Screen) and invites the user to reflect.

## 2.6 Honest Uncertainty

Estimates are estimates.

- Impact figures are labeled "Estimate" and state their basis ("based on the last 4 weeks").
- Findings show a confidence level and a plain-language reason for it.
- When data is insufficient, say so and say what would unlock the check, rather than guessing.
- Simulation shows trade-off tags before a decision, not exact outcomes.

## 2.5 Same Mental Model Across Modes

Simulation Mode and Live Business Mode should share:

- navigation;
- business-health model;
- event / issue cards;
- decision screens;
- analytics patterns.

---

# 3. Responsive Layout Strategy

## Breakpoints

Suggested breakpoints:

- Mobile: 0–639px
- Large mobile / small tablet: 640–767px
- Tablet: 768–1023px
- Desktop: 1024–1439px
- Large desktop: 1440px+

## Desktop shell

Use:

- fixed / sticky left sidebar;
- top context bar;
- scrollable main content;
- optional secondary insight rail on wide screens.

Suggested width:

- sidebar: 240px;
- content max width: 1280px.

## Tablet shell

Use:

- compact sidebar or top navigation;
- 2-column cards where appropriate.

## Mobile shell

Use:

- top app bar;
- bottom navigation;
- single-column cards;
- full-screen event / decision flows.

---

# 4. Primary Navigation

## Home

Dashboard and Today queue.

The Business Health card has a "How is this calculated?" link that opens a sheet explaining the five areas, their weights, the two caps and what each word means. Its numbers are read from the scoring code, never typed in. Key figures size themselves from their card, so none is ever cut off.

## Business

Business structure and operations.

## Decisions

Current and previous decisions.

## Insights

Health, metrics, trends, heuristics. Built (Stage 1): overview, six trend charts and findings; scenarios are not.

## More

Settings, profile, integrations, founder progress.

---

# 5. Entry Experience

## Landing Screen

Headline:

**Build it. Run it. Grow it.**

Subheading:

> Practice running a business through simulation, or use the same system to manage a real one.

Primary choices:

### Start a Business

Simulation Mode

> Start with virtual money. Make decisions. See what happens.

CTA:

**Start Simulation**

### I Already Have a Business

Live Business Mode

> Track performance. Spot problems. Make better decisions.

CTA:

**Add My Business**

---

# 6. Simulation Onboarding

## Step 1 — Choose Business

Title:

**What kind of business do you want to run?**

Cards:

- Coffee Shop
- Restaurant
- Online Store
- Salon
- Cleaning Service
- SaaS Startup

MVP:

Only Coffee Shop is active.

Others can show:

**Coming soon**

## Step 2 — Choose Location

Title:

**Where do you want to start?**

Example cards:

### Downtown

- Traffic: ★★★★★
- Rent: $$$$$
- Competition: ★★★★☆
- Growth: ★★★★★

### Residential

- Traffic: ★★★☆☆
- Rent: $$☆☆☆
- Competition: ★★☆☆☆
- Growth: ★★★☆☆

### University

- Traffic: ★★★★★
- Rent: $$$☆☆
- Competition: ★★★★☆
- Growth: ★★★★☆

## Step 3 — Starting Budget

Example options:

- $25,000 — Hard
- $50,000 — Normal
- $100,000 — Easy

## Step 4 — Name Business

Input:

**Business Name**

Optional generated suggestions.

## Step 5 — Meet Your Business

Example:

**NORTHSTAR COFFEE**

Starting Cash: $50,000  
Monthly Rent: $3,200  
Employees: 3  
Customers / Day: 0  
Business Value: $50,000

Goal:

> Survive the first year and reach $2,000 monthly profit.

_(Stage 0 runs 12 weeks and treats them as a first quarter. The goal shown is a progress goal: "bring your sales up to 80% of what the shop needs to cover its costs", where 100% is break-even. It replaced "$10,000 a month in profit" because no player could reach that in 12 weeks (`playtest/PROFIT_ANALYSIS.md`) and published benchmarks say a real new café takes many months to turn a profit (`playtest/BENCHMARKS.md`). The value is `GOAL_COST_COVERAGE` in `@groundup/content`. The profit goal above is for the 52-week run.)_

CTA:

**Open the Doors**

---

# 7. Home Screen

## Purpose

Home should answer:

1. How is my business doing?
2. What needs attention?
3. What should I look at next?

## Mobile layout

```text
┌────────────────────────────┐
│ Northstar Coffee       ☰   │
│ Simulation · Month 4       │
│                            │
│ Business Health       76   │
│ ███████████████░░░          │
│                            │
│ $38,420                    │
│ Cash                       │
│                            │
│ Revenue        Profit      │
│ $22.8k         $3.2k       │
│ ↑12%           ↑7%         │
│                            │
│ Needs your attention       │
│                            │
│ ⚠ Supplier price +11%      │
│ Impact: -$780/mo       ›   │
│                            │
│ 👥 Saturday wait time      │
│ 8.2 min                ›   │
│                            │
│ Monthly goal               │
│ $5,000 profit              │
│ ██████████░░ 64%           │
│                            │
│ Home  Business  Decisions  │
└────────────────────────────┘
```

## Desktop layout

Suggested:

- top summary strip;
- left: primary KPI + health;
- center: Needs Attention;
- right: goal / founder progress;
- lower section: trends and recent decisions.

---

# 8. Today Queue

This should be one of the product's signature experiences.

## Entry

Card on Home:

**Today**

> 3 things need your attention.

CTA:

**Start Your Day**

## Sequential flow

Each item is shown individually.

Example:

### Supplier Cost Increase

> Your coffee supplier increased bean prices by 11%.

Impact if you do nothing:

**-$780/month profit**

CTA:

**Review**

After the user resolves or defers the item, continue to the next.

This interaction should reduce cognitive overload.

## Queue rules

- Items are ordered by estimated impact, then urgency.
- Show at most 5 items per day; any more wait in **Decisions → Needs Decision**.
- **Deferring is allowed but not free.** A deferred item stays in Needs Decision, shows a "cost of waiting" line when it can be estimated, and some events expire. When an item expires, the "no action" outcome applies and the user is told so plainly.
- When the queue is cleared or deferred, show a **Done for today** state.

## Advancing time (Simulation)

Time never advances on its own. After the queue, the user chooses:

**Finish Week**

A short narrative transition plays ("A week passes..."), then the Consequence screen shows what happened. Without this explicit step users cannot tell when consequences are triggered.

---

# 9. Event / Issue Detail

## Screen structure

### Header

- category;
- severity;
- date / period;
- simulation or live badge.

### Event summary

Example:

**Coffee costs are increasing**

> Your supplier increased coffee bean prices by 11%.

### Evidence

Current:

- selling price: $5.00
- cost: $1.62
- gross profit: $3.38

New:

- cost: $1.78
- gross profit: $3.22

### Estimated impact

If no action is taken:

- gross margin: -3.2 pts;
- monthly profit: -$780.

### CTA

**Choose a Response**

---

# 10. Decision Screen

## Structure

Title:

**What do you want to do?**

Decision options should be cards.

### Option A — Keep Current Price

Potential effects:

- profit ↓
- customer sentiment unchanged

### Option B — Raise Price to $5.30

Potential effects:

- margin ↑
- demand may decrease

### Option C — Find Another Supplier

Potential effects:

- possible lower cost
- quality / reliability risk

### Option D — Wait

Potential effects:

- no immediate disruption
- lower profit continues

## UX rule

Do not label options as:

- Correct
- Wrong
- Best

In Simulation Mode.

Live Business Mode may show:

- estimated impact;
- confidence;
- supporting evidence.

But the owner still decides.

## Trade-off tags (Simulation)

Each option shows qualitative trade-off tags, not exact numbers.

Example, Option B — Raise Price to $5.30:

`Margin ↑` `Demand risk` `Customer sentiment: watch`

## Predict step (optional)

After the user selects an option and before confirming:

**What do you expect to happen?**

Three quick selectors, skippable in one tap:

- Profit: lower / about the same / higher
- Customers: fewer / about the same / more

Should take under 10 seconds. It never blocks the decision. The answer is stored with the decision and revealed on the Consequence screen.

---

# 11. Consequence Screen

After time advances:

Headline:

**Here’s what happened**

Example:

Decision:

> Raised latte price from $5.00 to $5.30.

Results:

- Customers: -9%
- Revenue: -3.5%
- Gross Profit: -1%
- Customer Rating: 4.6 → 4.5

Explanation:

> The price increase added margin on every cup, but more price-sensitive customers stayed away than expected, so profit did not improve.

_Why this example:_ the model is tuned so that a price rise is a real trade-off, not a free win (see `STAGE0_PLAN.md` M3). Many first-time owners expect a price rise to raise profit.

## Why it happened

Show the top drivers behind each change, taken from the engine's causal trace (not generated prose).

Example, Customers: -9%

- Higher latte price: -9.6 pts
- Loyal regulars stayed: +1.0 pts
- Competitor promotion nearby: -0.4 pts

Each driver has a plain-language note and an "explain this" link for the underlying concept (for example, price vs demand).

## You expected

If the user made a prediction, show it next to the result:

> You expected: profit ↑, customers slightly ↓.
> Result: profit ↓ 1%, customers ↓ 9%. More customers left than you expected.

Keep the tone neutral. This is for learning, not grading.

## Reflect (optional)

**Would you do anything differently?**

Quick chips: Nothing / A smaller change / Wait longer / A different option / Not sure.

Stage 1 and later: **See what else could have happened** opens a counterfactual replay of an option the user did not choose, shown only after the outcome.

CTA:

- Continue
- View Business
- Review Decision

---

# 12. Business Health

## Summary

Use a simple health score.

Example:

**Business Health — 76 / 100**

Dimensions:

- Sales — Strong
- Profitability — Improving
- Cash — Healthy
- Operations — Needs Attention
- People — Good

## Drill-down

Example:

### Operations — Needs Attention

Reasons:

1. Saturday wait time increased.
2. Capacity utilization is above 92%.
3. Customer complaints increased 16%.

Possible actions:

- schedule one additional employee;
- adjust hours;
- improve workflow;
- monitor another week.

## How is this calculated?

Every score and dimension is tappable and opens a sheet showing:

- the metrics that feed it, with current values;
- how the dimension rolls into the overall score;
- any cap that applies (for example, "Low cash limits the overall score").

If a dimension lacks data it shows **Not enough data yet** with what to add, and the overall score states its coverage ("based on 4 of 5 areas").

---

# 13. Insights

## Core views

### Overview

- health score;
- top changes;
- biggest risks;
- biggest opportunities.

### Trends

Charts:

- revenue;
- profit;
- cash;
- customers;
- labor;
- margin.

### Findings

Heuristic findings.

Example:

**Unprofitable Growth**

> Revenue increased 18%, but profit fell 9%.

### Scenarios

Future feature:

- price +5%;
- hire employee;
- reduce marketing;
- open second location.

---

# 14. Business Screen

## Purpose

This is the operational model of the business.

Possible tabs:

- Overview
- Products
- People
- Suppliers
- Locations
- Marketing
- Finance

MVP can limit this to:

- Overview
- Products
- People
- Suppliers

---

# 15. Decisions Screen

Sections:

## Needs Decision

Open issues.

## In Progress

Decisions already made but waiting for outcome.

## History

Previous decisions and results.

Example card:

**Raised latte price by 6%**

Decision date:

Month 4, Week 2

Outcome:

- Profit -1%
- Customers -9%

---

# 16. Founder Profile

## Example

**Founder Level 5 — Strategist**

Scores:

- Finance — 72
- Operations — 89
- Marketing — 61
- People — 55
- Growth — 78
- Strategy — 66

Strength:

**Operations**

Development Area:

**People Management**

Achievements:

- First Profitable Month
- Survived Cash Crisis
- 90% Customer Satisfaction

---

# 17. Live Business Onboarding

## Step 1

**Tell us about your business**

Fields:

- business name;
- industry;
- currency;
- country;
- number of locations;
- number of employees.

## Step 2

**How do you want to add data?**

Options:

- Enter manually
- Upload CSV
- Connect an integration — later

## Step 3

Map data.

Example:

- Revenue
- Labor
- Product Cost
- Rent
- Marketing
- Other Expenses
- Cash

## Step 4

Initial analysis.

Screen:

**Your first Business Health report is ready.**

Before the report, show **what we can check with your data**:

- ✓ available checks (for example, Cash runway, Labor efficiency);
- ○ locked checks with how to unlock ("Add inventory to check for overstock");
- a banner if history is short ("Based on 2 months of data. Results will be more reliable with more history.").

The report labels benchmark-based findings as such and does not present them as certain.

---

# 18. Live Business Home

Should look almost identical to Simulation Mode.

Difference:

Badge:

**LIVE**

Example alert:

**Cost anomaly detected**

> Milk cost increased 18% this month.

Estimated impact:

**-$1,240/month**

Shown as:

`Estimate · based on the last 4 weeks · Medium confidence ⓘ`

The info icon explains why confidence is what it is (for example, "Based on 4 weeks of your own data; milk is a large share of your costs").

CTA:

**Review**

---

# 19. Empty States

Every empty state should teach the next action.

Bad:

> No data.

Better:

> No decisions yet.

> Decisions will appear here after you respond to business events.

CTA:

**View Today**

---

# 20. Loading States

Prefer skeletons.

For simulation transitions, use short narrative transitions:

> A week passes...

> Your team gets to work...

Avoid overly long blocking animations.

---

# 21. Error States

Errors should be:

- plain-language;
- actionable;
- non-technical.

Example:

> We could not read the Revenue column from your file.

CTA:

**Map Column Manually**

---

# 22. Accessibility

Requirements:

- WCAG AA minimum;
- minimum 4.5:1 text contrast;
- keyboard navigation;
- visible focus rings;
- semantic headings;
- ARIA labels for icon buttons;
- charts must have text summaries;
- no state communicated by color alone;
- minimum touch target: 44×44px.

---

# 23. Responsive Behavior

## KPI cards

Desktop:

4 across.

Tablet:

2 across.

Mobile:

2 small cards or horizontal scroll for secondary metrics.

## Tables

Desktop:

full table.

Tablet:

reduced columns.

Mobile:

convert rows into cards.

## Decision options

Desktop:

2-column grid.

Mobile:

single column.

## Charts

Desktop:

large.

Mobile:

simplified line / bar chart with key values.

---

# 24. Out of Cash and End-of-Run Debrief

## Out of cash

Running out of cash is a learning moment, not a game-over screen.

Headline:

**Your business ran out of cash.**

Show:

- what led up to it (timeline of the last several weeks, from the causal trace);
- the profit-vs-cash explanation if it applies;
- **Rewind to Week N** (offered because runs are replayable; built: see `STAGE0_PLAN.md` "Rewind"), **Start Over**, and **See Debrief**.

## End-of-run debrief

Shown after the 12-month run (or when the business closes).

Sections:

1. **Result:** headline outcome against the starting goal, without a letter grade.
2. **Key numbers:** cash, revenue, profit, customers, Business Health over time.
3. **Turning points:** the 3–5 most influential decisions, each with its outcome.
4. **What you learned:** concepts that came up, with a short recap and prediction accuracy over the run.
5. **What else could have happened:** counterfactual replay of one or two pivotal decisions.
6. **What next:** Play Again (different location, budget, or seed), Try a Challenge, or **Use This on a Real Business** (Live Mode).

---

# 25. Build Order

## Stage 0 — Core Loop Slice

1. Landing (the Live option shows an interest / waitlist action)
2. Simulation onboarding
3. Meet Your Business
4. Home
5. Today Queue, including Finish Week
6. Event Detail
7. Decision, with trade-off tags and the Predict step
8. Consequence, with Why it happened and Reflect
9. Business Health (basic) and Decisions History (simple)

## Stage 1 — Simulation MVP

10. Business Health drill-down and "How is this calculated?"
11. Insights: trends and findings
12. Out of cash, with Rewind
13. End-of-run debrief (built: see `STAGE0_PLAN.md` "End-of-run debrief")
14. Founder Profile (lite)
15. Account creation and save / resume

## Stage 2 — Live Business Lite

16. Live Business onboarding, with the data-sufficiency screen
17. Live Business dashboard
18. Decision log with expected vs actual outcome
