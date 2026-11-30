# Business Simulation + Management App — Spec Pack

This folder contains the product, UX, design, and technical specification for a responsive web application that can operate in two modes:

- **Simulation Mode** — users run a simulated business, experience system-generated events, make their own decisions, and learn from the consequences.
- **Live Business Mode** — users manage a real business using actual business data, while the app applies the same analytics, heuristics, issue detection, and decision-support framework.

## Product principle

**The system creates conditions, detects issues, and explains trade-offs. The user makes the decision.**

## Files

1. `PRODUCT_SPEC.md` — vision, key assumptions to validate, users, scope, shared model, heuristics, health score, decision framework, delivery stages, roadmap, open questions.
2. `UX_SPEC.md` — information architecture, responsive layouts, onboarding, simulation flows (including Predict and Reflect), live-business flows, screen specifications, build order.
3. `DESIGN_SYSTEM.md` — visual language, tokens, typography, spacing, components (including decision and learning components), states, charts, accessibility.
4. `ENGINE_SPEC.md` — technical contract: Metric Store seam, simulation engine (pure, seeded, versioned, causal trace), heuristic engine, Live data ingestion, testing strategy.
5. `STAGE0_PLAN.md` — build plan for the Core Loop Slice: decisions to lock, milestones, the 10 proposed events, playtest plan, gate review, risks.
6. `PRIVACY_REVIEW.md` — a brief for whoever reviews the consent wording: what is collected, where it goes, and where the wording and the code disagree.
7. `spec-v1/` — the original versions of the four files before this revision, kept for reference.

## What changed in this revision

- Simulation and Live now share a **Metric Store seam** instead of a single "business engine".
- The simulation engine must produce a **causal trace**, so "here's what happened and why" is honest.
- Added a **Predict → Reflect** loop and counterfactual replays, so "no best answer" still teaches.
- Added a defined, explainable **Business Health Score** and a rule for showing confidence and estimates.
- Heuristics now declare **data requirements**; Live Mode has a tiered **minimum input schema**.
- Scope is **staged**: Stage 0 Core Loop Slice, Stage 1 Simulation MVP, Stage 2 Live Business Lite.
- Added **Key Assumptions** and a **Phase 0 Validation** step before heavy build.
- Fixed inconsistencies (founder levels and dimensions).
- Monetization is intentionally **not defined yet**; see Open Questions in `PRODUCT_SPEC.md`.

## Suggested build order

0. **Validate** (in parallel): concierge-test the heuristics on about 10 real owners' numbers; get realism feedback on Coffee Shop mechanics.
1. Build the **pure simulation engine** (seeded, versioned, causal trace) and the balance-testing harness.
2. Build the **Core Loop Slice**: onboarding, Home, Today queue, decision with Predict, consequence with drivers and Reflect.
3. Playtest with target users (the kit is in `playtest/`). Decide next step from evidence.
4. Stage 1: full 12-month run, health drill-down, charts, heuristics on simulation data, end-of-run debrief, founder profile (lite).
5. Stage 2: Live Business Lite using manual entry and CSV, shaped by the Phase 0 findings.
6. Integrations and more business types later.

## Commands

```bash
pnpm install        # install
pnpm dev            # run the web app (development)
pnpm playtest:serve # build the app with no upload address and serve it on http://localhost:4173 (what the playtest kit runs)
pnpm check          # lint, typecheck, tests, balance bands, format check
pnpm balance        # balance report for every business (coffee shop 5,040 games, online store 1,800; a few seconds)
pnpm balance:check  # same, but exits 1 if any balance band is violated for any business (runs in CI)
pnpm --filter @groundup/balance balance:profit --business online_store --summary --oracle   # goal reach, per business
pnpm --filter @groundup/balance balance:cash --seeds 20 --by budget                          # does the cash finding predict real trouble?
pnpm --filter @groundup/balance balance:findings --seeds 20 --by budget                      # how often does each finding show?
pnpm --filter @groundup/balance headless   # play one full game and print the weekly table
pnpm --filter @groundup/balance events     # how often each event is raised
pnpm playtest:summary playtest/exports     # measures from exported playtest runs
pnpm playtest:packet                       # regenerate the realism review packet
pnpm testers                               # 165 synthetic first-time players through the real screens (TESTERS=500, TESTERS_OUT=dir)
pnpm api:dev                               # run the run-database API (local PGlite unless DATABASE_URL is set)
pnpm db:migrate                            # apply database migrations
pnpm db:analytics                          # print aggregate analytics from the run database
pnpm db:import playtest/exports            # load facilitator export files into the run database
pnpm db:delete --label P03                 # what would be removed for one participant's label; add --yes to delete
pnpm db:smoke                              # try a running API: share, repeat, forge, remove
docker compose up --build -d               # run Postgres + the API in Docker (see apps/api/README.md)
```

## Working product names

Temporary names used in the specs:

- **My First Business**
- **Business MRI**
- **Founder OS**

The product name is intentionally not locked yet.
