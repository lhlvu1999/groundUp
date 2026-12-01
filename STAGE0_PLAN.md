# Stage 0 Build Plan — Core Loop Slice

Plan for building the first playable slice described in `PRODUCT_SPEC.md` §12. This is a greenfield build: the folder currently contains specs only.

Effort figures are rough planning estimates, not commitments. They assume **two people** (one engineer-heavy, one engineering plus design). A solo builder should expect roughly 1.7–2× the calendar time.

---

# 1. Goal and Exit Criteria

**Goal:** prove the Observe → Decide → Consequence → Reflect loop is engaging (A1), teaches (A2), and is believable (A5).

**The slice is done when** it can be handed to a playtester with no explanation, and:

| Assumption    | Exit criterion                                                                                                                                                                                                        |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A1 Engaging   | ≥ 70% of playtesters finish 8 simulated weeks                                                                                                                                                                         |
| A2 Teaches    | Most playtesters can explain "profit vs cash" and "price vs demand" in their own words afterwards (teach-back). Prediction accuracy trend is recorded, but see §9: with ~10 decisions it is supporting evidence only. |
| A5 Believable | 3–5 experienced small-business people raise no blocking realism objection to core mechanics                                                                                                                           |

---

# 2. Decisions to Lock Before Starting

These keep Stage 0 small. Each is a recommendation; change them deliberately, not by drift.

| #   | Decision                       | Recommendation                                                                                                        | Why                                                                                         |
| --- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| D1  | Where does the simulation run? | **Client-side**, in a pure `engine` package                                                                           | No backend needed for Stage 0. Server verification matters only for leaderboards (Phase 6). |
| D2  | Persistence                    | **Event-sourced local storage**: save `initialConditions + seed + engineVersion + decisions`, rebuild state by replay | Matches `ENGINE_SPEC.md` §3.2. No accounts needed.                                          |
| D3  | Backend                        | **None** in Stage 0                                                                                                   | Playtests are moderated; export run JSON instead of building analytics infra.               |
| D4  | Stack                          | **TypeScript monorepo**; React + Vite SPA; plain CSS variables from `DESIGN_SYSTEM.md` §28; Vitest for tests          | Fast to iterate; no SSR needed for the slice.                                               |
| D5  | Instrumentation                | **Local event log + "Export run" button**                                                                             | Enough to compute completion and prediction accuracy for 8–10 playtesters.                  |
| D6  | LLM use                        | **None**                                                                                                              | Everything is template-driven (`ENGINE_SPEC.md` §8).                                        |
| D7  | Live Mode                      | Landing shows **"Notify me"** only                                                                                    | Keeps the two-mode landing from the UX spec without building Live.                          |

---

# 3. Repository Layout

```text
/packages
  /engine        pure TS: types, PRNG, step(), state model, causal trace, events runtime
  /content       event definitions, location definitions, parameter file (with sources)
  /metrics       derived metrics + Business Health scoring (pure)
  /balance       Monte Carlo CLI + bot strategies
/apps
  /web           React app (screens, design-system components, storage, instrumentation)
/docs            (existing spec files)
```

Rules:

- `engine`, `content`, `metrics` have **no** dependency on React, DOM, storage, or time.
- `web` depends on them; never the reverse.
- All money is integer minor units (`ENGINE_SPEC.md` §2.1).

---

# 4. Milestones

Overview (two people):

| Milestone | What                                     | Rough duration                         |
| --------- | ---------------------------------------- | -------------------------------------- |
| M0        | Foundations                              | 2–3 days                               |
| M1        | Engine core and contracts                | ~1.5 weeks (critical path)             |
| M2        | Content: locations and 10 events         | ~1 week (parallel with M1 late and M3) |
| M3        | Balance harness                          | ~3–4 days                              |
| M4        | Design primitives and app shell          | ~1 week (parallel with M1)             |
| M5        | Screens wired to the real engine         | ~2 weeks                               |
| M6        | Instrumentation and playtest kit         | ~3–4 days                              |
| M7        | Dogfood, realism review, playtests, gate | ~1.5 weeks                             |

Approximate total: **6–7 weeks** with two people, since M1/M4 and M2/M3 overlap.

## M0 — Foundations

- [x] Monorepo (pnpm workspaces or similar), TypeScript strict, lint, format, Vitest.
- [x] CI: typecheck, lint, unit tests on every push.
- [x] `web` app boots with CSS tokens from `DESIGN_SYSTEM.md` §28 and a chosen font.
- [x] Skeleton packages with empty exports and one passing test each.

**Done when:** a fresh clone installs, builds, and tests green in CI.

## M1 — Engine Core (critical path)

Contract first, so UI work can start against fixtures.

- [x] **Types:** `Money`, `Period`, `MetricSnapshot`, `CausalTrace`, `Effect`, `SimState`, `DecisionInput`, `EventDefinition` (see `ENGINE_SPEC.md` §2–3).
- [x] **Seeded PRNG** with named streams derived from `seed + periodId + stream`.
- [x] **`step()`** as a pure function returning `{ state, snapshot, trace, newEvents }`.
- [x] **State model (Coffee Shop, MVP subset):**
  - visible: cash, revenue, profit, customers, employees, price, gross margin;
  - hidden: customer loyalty, employee morale, reputation, capacity utilization;
  - pending cash flows (needed for the profit-vs-cash event, see §6).
- [x] **Weekly demand model:** location base traffic × seasonality × reputation × price elasticity × noise. Every multiplier writes to the trace.
- [x] **Cost model:** COGS from supplier cost, labor from headcount and hours, rent and fixed costs.
- [x] **Capacity and service:** utilization from demand vs staffed capacity; wait time and complaints as outputs; morale and turnover effects.
- [x] **Event runtime:** preconditions, probability with state modifiers, cooldowns, option effects with delay and uncertainty bands (`ENGINE_SPEC.md` §3.5).
- [x] **Persistence helpers:** replay from `initialConditions + seed + decisions`.
- [x] **Tests:** determinism (same inputs, same output), golden files, property tests (cash reconciles; trace contributions sum to each delta; no negative headcount).

**Done when:** a script can run a full 12-week game headlessly, produce a trace for every metric change, and replay identically from stored inputs.

**Status: done.** Run it with `pnpm --filter @groundup/balance headless [location] [startingCash] [seed]`. Notes: wait time and utilization are not yet attributed in the trace; the content package holds provisional parameters and only events 1 and 2 (M2 adds the rest).

## M2 — Content

- [x] **Location definitions:** Downtown, Residential, University with traffic, rent, competition, growth (`UX_SPEC.md` §6).
- [x] **Starting budgets:** $25k / $50k / $100k.
- [x] **Parameter file** with `source` and `confidence` for every number (benchmark / rule of thumb / designer estimate). Be honest: most will start as "designer estimate".
- [x] **10 authored events** (§5) with 3–4 options each, trade-off tags, delayed effects and uncertainty ranges.
- [x] **Template strings** for all titles, summaries, driver notes and explanations (no free text from an LLM).
- [x] **Event lint:** schema validation plus "no option is a strict improvement" check.

**Done when:** all 10 events load, validate, and can fire in a headless run.

**Status: done.**

- All 10 events are in `packages/content/src/events/`; every option of every event is run through a full game in `packages/balance/src/events.test.ts`.
- The dominance lint (`packages/content/src/lint.ts`) found three flaws in the first draft of the events (a free-lunch reply to the viral review, a strictly better catering option, and a strictly better supplier option). All three were redesigned, not waved through.
- Display text is in `packages/content/src/strings.ts`, with a test that every key an event or the engine can emit has text, and no orphaned strings.
- Pacing (`pnpm --filter @groundup/balance events`): about 8 events per game; the four guaranteed events (supplier price @2, catering @4, Saturday rush @7, slow week @9) appear in every game; chance events appear in 50-70% of games.
- Small engine additions made for content: per-location `capacityFactor` (smaller premises, fewer customers per staff hour) and `TRACE_NOTE_KEYS`.
- Parameters are still designer estimates (each tagged with source and confidence). They have not been reviewed against real data; that is the realism review's job.


## M3 — Balance Harness

- [x] CLI that runs N seeded games with scripted strategies.
- [x] Bots: **do-nothing, always-cheap, always-growth (spend and hire), random, balanced**.
- [x] Report: outcome distribution, bankruptcy rate, which options each bot picked, dominance check.
- [x] CI job (nightly or on content changes) that fails on the bands in `ENGINE_SPEC.md` §9.3: no dominant strategy, do-nothing is not best, no runaway values, bankruptcy share in target band (start with 10–40% on Normal).

**Done when:** harness runs 5,000 games in a few minutes and its report drives at least one tuning pass.

**Status: done.** Run it with `pnpm balance` (full report) or `pnpm balance:check` (exits 1 if any band fails; this also runs in CI). 5,040 games plus event analysis take about 4 seconds.

**What the harness is**

- Five bots in `packages/balance/src/strategies.ts`: do-nothing, cheap, growth (invests only what it can afford), balanced, and random. They score each event's options with the same impact estimate the content lint uses, so they are independent of how any event is authored.
- Every strategy plays the same seeds in every location and budget, so they are compared on identical luck.
- One outcome number: score = final cash + 12 weeks of run-rate profit.
- A per-event analysis forces each event, plays every option on identical luck, and reports the best option per location and budget.

**Bands** (`packages/balance/src/bands.ts`, all passing on the full run):

| Rule | Target | Now |
|------|--------|-----|
| Hard-budget bankruptcy | 25-60% | 48% |
| Normal / Easy bankruptcy | 0-10% / 0-3% | 0% / 0% |
| Decisions matter (best minus worst strategy, as a share of the median strategy score) | at least 25% | 33% |
| No strategy best in more than | 55% of scenarios | 52% (cheap) |
| Each active style beats doing nothing in | at least 40% of paired games | growth 49% |
| Do-nothing is never the best strategy | - | pass |
| No dominant strategy, no runaway values | - | pass |
| No "solved" event (same option clearly best in every location and budget) | - | pass |

**Bands changed from the spec, deliberately.** `ENGINE_SPEC.md` gave an illustrative 10-40% bankruptcy on Normal. With the fixed $25k / $50k / $100k budgets from the UX spec and a 12-week run, only Hard can plausibly fail: a $50k budget would need to burn about four times faster than a real coffee shop. The bands were rebased and the reason is recorded in `bands.ts`. Revisit for the 52-week run in Stage 1, where Normal should fail sometimes. Two other rules were also reworked while tuning, and for the same reason (the first version measured the wrong thing): "decisions matter" is now relative to a typical score rather than to the fixed budget, and "no dead style" became "acting is not worse than doing nothing".

**What tuning found and changed**

1. **My M2 finding "decisions barely matter" was wrong.** It came from final cash and crude "first/last option" bots. Under the real score, strategies differed by about 30% of the budget from the start.
2. **Pricing was a free lunch.** With price sensitivity 0.65, demand was inelastic, so raising prices always paid and the "cheap" bot won about 70% of scenarios. Sensitivity is now 1.5 (a +6% price loses about 9% of customers), which makes price a real trade-off. This changed the spec's worked example (see `UX_SPEC.md` §11).
3. **Games were too uniform.** Added a hidden per-game market fit (engine 0.2.0): a multiplier on word of mouth and marketing, so identical play can end differently.
4. **Cheap choices won because the shop was overstaffed.** Capacity per staff hour was lowered (22 to 14) so capacity binds, which makes staffing cuts and hiring genuine trade-offs.
5. **Events were too small to matter.** Catering, repair and slow-week money was scaled to realistic size.
6. **The first "growth" bot was a strawman** that spent until it went bankrupt. It now invests only up to 15% of cash on hand.
7. Parameters were found by a random search against the bands, then a local search for comfortable margins, then baked into `packages/content`. They remain designer estimates, now tuned to hit design targets, not calibrated to real data.

**Caveats to carry into the playtests**

- The bots are crude archetypes. The bands show the model has no obvious exploit, not that it is fun.
- "Cheap" is still the best single style (52% of scenarios). Watch whether playtesters find that "just avoid spending" works.
- The catering order is a clear win at Normal and Easy budgets (accept in full, every location); it only flips to deposit or partial on Hard, where cash is tight. The profit-versus-cash lesson therefore depends on the Hard budget, or on the slow-week event later in the run.
- Operating costs are now high relative to revenue early on (about $750 a week of other fixed costs and a $20.50 hourly wage). Worth a realism review (A5).


## M4 — Design Primitives and App Shell

Runs in parallel with M1, using fixtures shaped like the M1 types.

- [x] Tokens, typography, spacing, radii, elevation, focus ring, reduced-motion handling.
- [x] Responsive shell: desktop sidebar, tablet compact nav, mobile bottom nav (Home, Decisions; Business, Insights, More present but minimal or disabled in Stage 0).
- [x] Components: Button, Card (standard, metric, event, decision option, health), Badge (`SIMULATION`), Progress, Input, Bottom sheet / modal.
- [x] New learning components: **Trade-off Tag**, **Prediction Input**, **Cause Breakdown**, **Narrative Transition** (`DESIGN_SYSTEM.md` §29).
- [x] Accessibility baseline: keyboard navigation, focus rings, 44px targets, text summaries for any chart.

**Done when:** a Storybook-style gallery page (or simple `/kit` route) shows every component at mobile, tablet, desktop, with keyboard and reduced-motion checked.

**Status: done.** Run `pnpm dev` and open `http://localhost:5173/#/kit`.

- **Gallery:** `apps/web/src/pages/KitPage.tsx`. It uses real content strings and a real simulated week (a 6% price rise), so the cause breakdown shows the engine's actual explanation. Checked in a browser at mobile (375), tablet (768) and desktop (1280): bottom navigation, icon rail and labelled sidebar respectively; no horizontal scroll; no console errors.
- **Shell:** one navigation markup restyled by breakpoint. Home and Decisions are live; Business, Insights and More are present but inert and announced as "coming soon".
- **Tests:** 116 in the web app, with a real DOM: axe on every page and on the open sheet; keyboard (Tab, Shift+Tab, arrows, Enter, Space, Escape); focus management; reduced motion (OS and forced); contrast read from the real CSS; touch-target sizes read from the real CSS. A mutation check confirmed these fail when the behaviour is broken.
- **Stack decisions:** Inter variable font self-hosted (`@fontsource-variable/inter`), Lucide icons, a small hash router (no router dependency), plain CSS with the design tokens.

**What building it found**

1. **The spec's own colours failed WCAG AA** in four places (primary button text 4.17:1, success and warning text, form borders at 1.19:1). Fixed with new tokens, documented in `DESIGN_SYSTEM.md`.
2. **Real engine data exposed copy problems** that invented samples would have hidden: some driver labels are clauses ("More people know about you"), so a "mostly because of ..." sentence was ungrammatical. The summary now reads "Biggest driver: ...", which works for any label. Ambiguous labels such as "More or fewer customers" were reworded.
3. **Heading levels:** a default level of 3 produced skipped heading levels on the real placeholder pages (axe caught it). The level is now a required prop.
4. **Accessible names:** hidden text with a leading space produced "Skipprediction". Replaced with `aria-label`.
5. **Layout:** cause-breakdown rows were cramped inside narrow cards at desktop width because they followed the viewport. They now follow the card's own width (container query).

**Caveats**

- Visual quality was judged by looking at screenshots in the browser pane; there is no automated visual regression test.
- Screen-reader behaviour was verified through the accessibility tree and axe, not with a real screen reader (VoiceOver or NVDA). Do a manual pass before the playtests.
- The dark theme is not built (the design system does not define one).


## M5 — Screens Wired to the Real Engine

Order follows `UX_SPEC.md` §25, Stage 0.

- [x] **1. Landing** with "Start Simulation" and Live "Notify me".
- [x] **2. Onboarding:** business (Coffee Shop active, others "Coming soon"), location, budget, name (with suggestions).
- [x] **3. Meet Your Business.**
- [x] **4. Home:** Business Health, Cash, Revenue and Profit with change, Needs Attention, goal progress.
- [x] **5. Today queue and Finish Week:** ordering, deferral with cost-of-waiting, Done for today, narrative transition.
- [x] **6. Event detail:** category, severity, context, evidence, impact if nothing is done.
- [x] **7. Decision:** option cards with trade-off tags, then the optional Predict step.
- [x] **8. Consequence:** results, **Why it happened** from the trace, **You expected**, **Reflect** chips.
- [x] **9. Business Health (basic)** on Home, with its main drivers visible.
- [x] **10. Decisions history (simple list).**
- [x] **Persistence:** save and resume via local storage (D2).
- [x] **End-of-slice screen** (minimal, see §7): summary, and what happens when cash runs out.

**Done when:** a new user can play from landing to end-of-slice on a phone and on desktop without help, and closing the tab mid-run resumes correctly.

**Status: built; not yet tried by a first-time user.** Run `pnpm dev` and open `http://localhost:5173/`. Every screen above is built on the real engine, with save and resume in local storage (key `groundup:run:v1`). A run is stored as its seed, starting conditions and decisions, and the screens are rebuilt from it by replay. `pnpm check` passes (web: 205 tests, including a full landing-to-end play-through and a close-and-resume test), and the app builds.

- **Impact if you do nothing** is the engine's own forecast: simulate forward twice with the same seed (event left versus removed) and show the difference. No second set of formulas to drift out of date.
- **"You expected" is judged against the decision's own contribution** in the causal trace, not the whole week's change, so an unrelated event cannot make a correct prediction look wrong. Tolerance is 2% (floors: $15 profit, 5 customers).
- **Business Health** is a pure function of the metric snapshots (five dimensions, weights, caps, provisional state under 4 periods), so it will work the same on live data later.
- **Browser-checked** at desktop and phone widths: setup, Home, Today, event, decision with Predict, result, history and end screen.

**What building it found**

1. **A broken save was written straight back.** The save effect rewrote a save that failed to replay right after it was cleared, so the next load hit the same problem. Fixed; a test now covers it and a mutation check confirmed it fails without the guard.
2. **The first prediction check was too strict on small numbers.** Tolerance was based on last week's profit, which was a loss, so a +$62 change was judged "about the same". It now scales with last week's revenue.
3. **Test queries found real duplicate text** (starting cash and business value both show $50,000), and the end screen's first "Profit fell" wording was confusing because the effects are totals; it now states where you ended instead.
4. **The M4 placeholder route tests went stale** once Home and Decisions needed a business; rewritten against a seeded run, with a test that a player with no business lands on the welcome page.

**Caveats**

- No real screen-reader pass yet (axe and the accessibility tree only), and no first-time-user test. Both belong before M7.
- Left for later by design: the in-progress section, rewind and run export (M6 / Stage 1).
- "Notify me" on the landing page stores interest in the browser only; nothing is sent anywhere.


## M6 — Instrumentation and Playtest Kit

- [x] Local event log: run started, week finished, event viewed, option chosen, prediction made or skipped, prediction vs result, reflect chosen, "explain this" tapped, session length, run completed.
- [x] **Export run** button (JSON) and a small script that computes: completion rate, predictions made, prediction accuracy per decision, decisions per session.
- [x] Playtest script (§9), consent note, and teach-back questions.
- [x] Realism review packet: one page listing mechanics, formulas in plain language, and the 10 events, for experienced owners to mark up.

**Done when:** a facilitator can run a session using only the kit and get exportable data.

**Status: built; not yet used in a real session.** The kit is in `playtest/` (start with `playtest/README.md`). `pnpm check` passes (web 223 tests, metrics 38, balance 80), and I exported a real run from the browser and checked the file.

- **Activity log:** every entry now carries a session id and, once a business is open, the run it belongs to. New entries: `session_started`, `session_ended` (page hidden) and `run_exported`.
- **Prediction versus result is not in the log.** The export rebuilds it by replaying the saved run, so it is exact and survives the log's 2,000-entry cap. Each decision has what was predicted, what the engine's trace says happened, the verdict, whether it was automatic, and the reflection.
- **Export:** `#/export` (linked from the landing page, the end screen and the "Start over" confirmation). The facilitator types a label such as P03, then saves a JSON file or copies it. Nothing is sent anywhere.
- **Summary script:** `pnpm playtest:summary playtest/exports` prints completion against the 70% target, prediction accuracy (overall, first half, second half), time at the screen, decisions per session, and a row per participant. The format and measures live in `@groundup/metrics` (`playtest.ts`), so the browser tests and the script use the same code.
- **Kit:** facilitator script, consent note, teach-back questions with a 0 to 2 rubric and an observer sheet, and the realism packet.

**What building it found**

1. **Session length needed a rule.** A tab left open overnight would make a 20-minute session look like 14 hours. Time at the screen now counts any gap over 5 minutes as 5.
2. **The packet is generated, not written.** It is built from the model by `pnpm playtest:packet`, and a test fails if the committed file is out of date, so reviewers always see what the game really does. Writing out each option's effects showed a wording gap (the catering deposit option mixed a paid-now sale with a paid-later one), which now reads clearly.
3. **A mutation check found an untested path:** nothing checked that decisions applied automatically (time ran out) are marked as such. Added.

**Caveats**

- The realism packet is about 200 lines, not one page. Each of the 10 events has its own table; the mechanics part is short. Check with a real reviewer whether that is the right length.
- The formulas are described in plain language and with the actual numbers, but not as equations. If reviewers want the equations, add them from `ENGINE_SPEC.md`.
- Session length is time at the screen, so a participant who plays over several visits is counted by visit.
- Export is a manual step. If the browser data is cleared before export, the session is lost (the consent note and kit say to export before closing).


## Run database (added after M7 prep)

Requested after M6: a database that stores each run, for general analysis. Built in `apps/api` (see its `README.md`).

- **Postgres + a small API** (Hono). Runs locally on PGlite with no install. Schema in `apps/api/migrations/001_init.sql`: `runs`, `run_weeks`, `run_decisions`, `run_events`. Simulation and live share the tables; the live half is provisional because there is no live model.
- **Opt-in, at the end of a run.** The end screen shows what is shared and what is not, and sends nothing until the player taps "Share this run". They can remove it again from the same browser (delete token, only its hash stored). Hidden unless the web build has `VITE_API_URL`. This **changes the "nothing leaves the device" promise**, so the playtest consent note now covers storing the file in a private database.
- **Trustworthy numbers.** The server replays the engine record and rejects a run whose weeks or outcome do not match. A run from another engine version is accepted but marked `verified = false`.
- **Same definitions as the playtest summary.** Completion, accuracy (early and late), and time at the screen come from the same rules; a test fills the database with runs and checks it agrees with `summarizeExports`.
- **Playtest exports** load with `pnpm db:import playtest/exports` (source `playtest`, label kept, business name removed).
- **Runs in Docker:** `docker compose up --build -d` starts Postgres 16 and the API; `pnpm db:smoke` checks the whole path against it. The API tests also run on real Postgres (`TEST_DATABASE_URL`). Running it there found a crash: a database restart killed the API because dropped pool connections were not handled (fixed, tested, and checked by restarting the database under a running API).
- Found on the way: the export counted earlier, unrelated visits in the same browser as sessions and time at the screen. Fixed, with a test. This also affected the M6 playtest export.

**Open before collecting from the public:** hosting, a data-retention period (and wording for it in the consent text), a privacy review of the consent copy (`PRIVACY_REVIEW.md` is the brief for the reviewer), whether to add a live-business client, and whether the rate limiter needs a shared store.


## Synthetic testers (added during M7 prep)

Requested because one person cannot test every path. Eleven kinds of simulated first-time player (`apps/web/src/testers`, described in `playtest/SYNTHETIC_TESTERS.md`) play the **real screens** with no knowledge: random, always-first, always-last, never deciding, never opening events, changing their mind, reloading, odd names. One of each runs in `pnpm test`; `pnpm testers` plays hundreds and can write each run as an export file.

**First results (330 runs, all reached the end screen, no UI problems):**

- No crash, dead end, nonsense text, console error or accessibility violation on any path, including reload mid-decision and markup typed as the business name.
- All 330 runs, made through the real UI, passed the server's schema and replay check (`verified`), so the screen, export and database agree.
- **On the Hard budget about half of novices run out of cash (67 of 146); on Normal and Easy none do (0 of 184).** A tester who always takes the first option listed, always on Downtown, ran out of cash 23 of 30 times; always-last 2 of 9. Location matters a lot on Hard: Downtown 47 of 88 out of cash, University 7 of 33. This is consistent with the balance bands (Hard is meant to be hard) but is worth knowing before putting first-timers on Hard.
- A tester who never decides anything still finished 60% of Hard runs and every Normal and Easy run.

**What building them found:** the first version of the text check could not see `Customersundefined` (element text is glued together), found by deliberately breaking a screen. Fixed, and the check was re-proved. After a reload during setup the player's choices are lost and the screen offers "Continue setup" (works, but they must re-enter them).

**Limits:** they cannot judge clarity, realism or fun, so they do not count towards A1, A2 or A5. Synthetic runs go into the database with source `synthetic` and are excluded from reports unless asked for (migration 002).

## Profit analysis (before the playtests)

Done at the request "start with the profit question". Full write-up and numbers in `playtest/PROFIT_ANALYSIS.md`; the tool is `pnpm --filter @groundup/balance balance:profit` (bots, a hindsight best-play search, and `--set` to try a changed parameter without saving it).

- **No player can reach the goal.** Best play with hindsight reaches $10,000 a month in 0% of games and is still, on average, losing money in week 12; typical bots are at about -$1,170 a week. It is the model, not skill: the goal needs about 1,700 customers a week and a 3-person team serves at most about 1,260, and at the model's own revenue it would be a 31% margin.
- **Week 1 serves 45 customers** (4% awareness) against $3,400 of weekly costs, so most of the 12 weeks is a loss by construction.
- **Done, then superseded:** (1) the shown goal was changed to $2,000 a month, then to a first-quarter progress goal (below). **Still open:** (2) run the realism review before the playtests, with three specific questions about week-1 volume, time to break-even and fixed costs; change the ramp and fixed costs only after, and before the playtests, because a model change afterwards discards their results. Changing them also removes most of Hard's difficulty and breaks the M3 bands.

## Benchmarks (web search, before the playtests)

`playtest/BENCHMARKS.md`: what published sources say about running a coffee shop, set against the model. The figures come from search summaries and mostly from vendor blogs, so they are questions for the realism reviewers, not calibration. Nothing in the model changed.

- **Realistic:** ingredient cost (32%), mature margins (about 13% at capacity), and the budgets (Hard is about 1.7 months of fixed costs, the "under-capitalised" start sources warn about).
- **High:** the base wage ($20.50 is the 90th percentile of the closest US wage group; median $15.00).
- **Wrong shape:** week 1 is far too low (month 1 at 8% to 15% of break-even revenue, against about 40% to 60% in the one guide that says), and the climb is far too fast (break-even in about 10 weeks against 6 to 18 months everywhere).
- **Changes the profit advice:** a real new café is not profitable after 12 weeks, so speeding the ramp up would be less realistic. Options (reframe 12 weeks as a first quarter with a progress goal, fix the curve and lengthen the run, or wait for the realism review) are in the document. Decide before the playtests.

## First-quarter goal (decided after the benchmarks)

The 12-week run is now framed as **a first quarter**, and the goal is a progress goal: **bring sales up to 80% of break-even sales** by the end (100% = sales cover the cost of running the shop). It replaces "$10,000 a month in profit", which no player could reach, and the interim $2,000 a month, which still needed a profit that real new cafés do not make in 12 weeks.

- **Measure:** `breakEvenCoverage` in `@groundup/metrics` = gross profit ÷ fixed costs over the last four weeks (the same as sales ÷ break-even sales). It uses only figures any business has, so it works for a real business later. Shown on Home (goal card), on the end screen ("Sales vs break-even"), and in the setup summary.
- **Target:** `GOAL_COST_COVERAGE = 0.8` in `@groundup/content`. At the Normal budget about 31% of typical bots and 53% of best play (which knows the luck) reach it; the typical bot's median is 72%. It is a first question for the realism reviewers.
- **Copy:** says plainly that new shops usually lose money at first and that the direction matters most. The end screen says "New shops often take many months to get all the way there".
- **Not changed:** the model's economics. `pnpm --filter @groundup/balance balance:profit` now reports this measure (`--goal-coverage`, `--summary`, `--oracle`). 110 synthetic tester runs found no problems on the new screens.

## Realism review: outreach kit

`playtest/REALISM_OUTREACH.md`: who to ask, the message (long, short, nudge, thank-you), a call guide, a record sheet, a tracking table, and a table of which parameter each answer would change. Nothing has been sent. The realism packet now opens with "The questions we most need answered": the goal, what a no-decision shop does in each place, and seven questions (first weeks, time to break even, other fixed costs, wages, spend per customer, the goal, anything else), all generated from the model. For one or two reviewers, ask on a call before showing the packet, so our numbers do not anchor them.

## Rewind (built after the second business)

Offered on the end screen, for a finished run and for one that ran out of cash: **"Try a different path"** goes back to the start of any week that was played and carries on from there. It is the UX spec's "Rewind to Week N" (§ Out of cash), built early because the run is its own record: going back is just cutting the record short, so the weeks before the chosen one stay exactly as they were and nothing has to be stored twice.

- **Same game, same luck.** The seed is kept, so the same events come at the same times. Choosing the same again ends exactly where the first run did (tested), and a different choice changes only what the choice causes. That is the point of it, and the reason a rewound run is not evidence of how people play.
- **A rewound run is practice, so it is not offered for sharing.** The end screen says why. The sharing code refuses it too, so nothing is sent even if something else calls it. A run shared before the first rewind can still be removed. The run is marked with how many times it was rewound (`rewinds` in the saved run); the activity log records each rewind (`rewound`, with the week and how many weeks had been played), so a playtest export shows it.
- **Both businesses, and a failed run.** The saved-run format did not change except for the optional count, so older saves open as before.
- **Not built:** rewinding in the middle of a run (only from the end screen), seeing the first run and the second side by side, and a way to compare the two paths. Those are the UX spec's debrief.
- **Tests:** 23 for the rewind itself (cuts at the right week, same luck on replay, a different choice changes the outcome, reflections and staged decisions dropped, the original untouched, bad weeks refused, both businesses, a bankrupt run) and 13 on the screens (offered with the right weeks, goes back, plays on to the end again, accessibility, the sharing rule in both places); each rule was broken on purpose and a test failed. A twelfth synthetic tester rewinds twice per run; 240 runs across both businesses found no problems.

## End-of-run debrief (built after rewind)

`#/debrief`, reached from "See your debrief" on the end screen (and linked from "What next"). It is the UX spec's debrief (§24) without the parts that need things not built yet (the "Use this on a real business" step, and a Challenge). Sections:

- **Where you ended**: how it ended, cash, sales against break-even, the goal. No grade.
- **Your attempts** (only after going back): each time through the same game side by side (how it ended, cash, sales against break-even). A rewound run now remembers its earlier attempts (the last three; `paths` in the saved run, validated on load) so they can be compared. This is the "compare the two paths" that rewind left out.
- **Turning points**: the three choices that changed the most. For each choice the player made, the engine **replays the same game with every other option** (same seed, so the same luck; the choice changed at the same moment; later answers kept where the event still exists; anything unanswered goes ahead on its default) and the choices whose alternatives lead furthest apart come first, if they clear $50. Each is a table of every option **in the order the game listed them** with the player's own marked, where it led, and the difference in cash. The screen never says which option was best, and it explains the limits (later events can come out differently).
- **What you learned**: the business ideas that explained the most of the run (counted from the causal trace's driver labels), in the business's own words, and the player's predictions: how many they made, how many could be checked, how many turned out as expected, and the two halves of the run if there are enough.
- **What next**: play again, go back to an earlier week, review decisions.

**Tests:** 27 on the analysis (the replay with nothing changed ends exactly where the run did; an alternative equals an independent replay made by editing the record; options in game order with one marked; ranking and threshold; automatic decisions never count; attempts match what each really led to; damaged attempts refused) and 20 on the screen (reached from the end screen, sections, options marked, no "best", the other business's words absent, accessibility, a run with no choices, a failed run, predictions, redirects, attempts shown only after going back). Each rule was broken on purpose and a test failed. The curious testers and the rewinder now read the debrief; 240 runs across both businesses found no problems.

## Narrow windows and "How is this calculated?" (built after the debrief)

- **Big figures no longer clip.** A key number on Home (cash, profit, revenue) could be cut off in a narrow window, and in a desktop window narrow enough to make cards small, because its size followed the window (a fixed 28px under 768px) instead of the card. Each figure now sizes itself from its card's own width and from how many characters it has (`container-type: inline-size` on the list, `--chars` set by `MetricCard`, `clamp(14px, 100cqw / (chars × 0.62), 40px)`, never wrapping). Checked in the browser at 375, 1024 and 1280 wide with the longest figure the game produces. Two tests: `MetricCard` passes its length, and the stylesheet has the container rule and no fixed size per window width (removing the rule fails it).
- **Business health, explained.** A "How is this calculated?" link under the health score on Home opens a sheet: the five areas and what each looks at, each area's weight (cash 30%, profitability 25%, sales 20%, operations 15%, people 10%), the two safety rules (cash below 25 caps the overall at 49; any area below 40 caps it at 69), what Strong/Good/Needs attention/At risk mean, and how big a change makes an arrow. **Every number on it is read from `@groundup/metrics`** (`HEALTH_WEIGHTS`, `CASH_CAP`, `DIMENSION_CAP`, `TREND_THRESHOLD`, and the score bands found by asking `statusForScore`), so the sheet cannot say something the score does not do. The sentence for each area is the business's own wording (the store says days to ship and orders; the shop says waits and customers). The scoring thresholds inside each area (for example the weeks of cash cover) are deliberately not repeated as numbers: they are design targets that live in one file and would drift.
- **Tests:** 14 (opens, names the five areas once each, weights match the scoring code and add to 100 and are listed biggest first, both caps and the trend step quoted with the real numbers, no word from the other business, no unfilled placeholder, accessibility, available before the first week, the bands cover 0-100 once and agree with `statusForScore`, shop and store word operations differently). Changing a number in the wording fails the cap test. The curious testers now open and read every sheet on Home, Today, Result and the end screen, checking each for stray keys and foreign words; one tester per business must have opened the health sheet.

## Runs pinned to their rules (built after the health explanation)

Closes the gap in ENGINE_SPEC §3.3: a run was replayed on whatever the model is today, so any later tuning changed what an old run, a shared run or a debrief "what if" meant.

- **Stamp.** A new run records `modelHash`, a fingerprint of its model's content (`modelFingerprint`, in `@groundup/content`). Going back to an earlier week, saving, exporting and uploading keep it; the export carries `versions.model`.
- **Kept releases.** `pnpm models:release` stores the model in use (both businesses) in `packages/content/src/archive.generated.ts`; `pnpm models:check` fails if the one in use is not kept (before deploying, HOSTING.md). Baseline released now: coffee `m-04919e6893218a`, store `m-01ea2878cc84ac` (content 0.4.0). It is not part of `pnpm check`, so tuning does not add a copy each time.
- **Replay.** `deriveView` replays a run under the rules it was stamped with (`GameView.modelStatus`: current, archived or unpinned); finishing a week and going back stay on those rules; the Business screens' margin figure takes the run's own model. A run with no stamp replays on the rules in use, as before. A run whose rules are not kept is refused on load with its own message ("played under rules that have since changed") instead of showing wrong numbers.
- **Server.** The replay check uses the run's own rules. Rules not kept: accepted unverified (like another engine version). A stamp that belongs to the other business: rejected. A stamped run whose weeks do not match: rejected.
- **Not done:** pinning the **engine** (an old `engineVersion` is still refused, since the old engine code is not kept); the stamp is not stored in its own database column (it travels inside the stored record); the debrief and share screens do not mention which release a run was played on.
- **Tests:** 12 on the fingerprint and archive (same content and any key order give one name; any number changed gives another; kept entries match their hashes and run; an old run replays to exactly what it was and the rules in use would not reproduce it), 11 on the app (stamped at the start, per business, survives going back and export; an earlier-rules run opens and continues on those rules; lost rules refused; unstamped still opens; a malformed stamp refused), 1 on the message, 3 on the server. Each rule was broken on purpose and a test failed.

## Insights screen (built after version pinning)

`#/insights`, the fourth live tab in the navigation. The UX spec's Insights (§13) without Scenarios, which the spec itself marks as a future feature. Three sections:

- **Overview:** the health score (with a link to the five areas on Home), what changed last week (the biggest moves among revenue, profit, cash and customers, ranked relative to where they started; moves that barely happened are left out; a figure that crosses zero is described as a swing with no percentage, because "down 2176%" from $15 means nothing), the biggest risks and the biggest opportunities (the top findings of each kind).
- **Trends:** six small line charts: revenue, profit, cash, customers or orders, team cost, and profit margin. Each has a title, the weeks it covers, its unit, the latest value, a sentence saying where it started, where it is and its highest and lowest, a readout for any week (pointer, or left and right arrow keys once focused, Home and End), and the same figures as a table. The charts follow the dataviz rules: one line, one axis, hairline grid, a zero line only when the figure goes below zero, drawn at real size so the axis text is as readable as other text. The margin chart starts at week 4 (over four whole weeks) so a launch week's loss against almost no sales does not flatten everything after it.
- **Findings:** the spec's heuristic engine (PRODUCT_SPEC §7, ENGINE_SPEC §6), in `packages/metrics/src/heuristics.ts`. Five rules over the weekly figures: *unprofitable growth* (sales up more than 10% on the weeks before while profit before one-off costs fell by at least 5% of sales), *labor efficiency* (team cost a larger share of sales than the business's own earlier average, by 15% and 3 points), *cash runway* (the business has been losing money, on average over the last 3 weeks, at a rate that would use up its cash in under 8 weeks, or in under 4 for a high-priority one; also raised when cash is below zero; see "Cash finding, checked against simulated runs" below), *possible working capital issue* (profit positive, cash down 10% or more over two weeks; the gap is the estimate) and *lost sales* (an opportunity: 3% or more of people left unserved over three weeks, valued at the average sale). Each finding has its evidence, likely causes seen in the figures, an estimate with its basis in weeks (or none), things worth looking at, and a confidence computed from the weeks seen and how clear the signal is, with its reasons. A rule that does not have the weeks it needs is **skipped and the screen says so** ("Team cost against sales needs 6 weeks of figures. There are 3 so far."); it never guesses. **Own history only:** the spec allows named benchmark ranges for new businesses, but there are no sourced ranges yet, so a rule that needs a baseline waits. A finding says what it saw and what might be worth a look; it never says what to decide. Wording lives in content (`finding.<rule>.…`), in each business's own words (a store says orders and stock where a shop says customers).
- **Not built:** Scenarios; the spec's "high-volume low-margin product" and "potential overstock" rules (they need per-product figures and stock levels the weekly figures do not carry); benchmarks; findings for a live business (the rules read only the Metric Store, so they will run there unchanged).
- **Tests:** 52 on the rules (each: found with its numbers, not found, borderline at the exact line, too few weeks, causes; confidence; the lists of keys match exactly what the rules emit), 32 on the data layer (trends, summaries, what changed, wording for both businesses with no gaps, no foreign words, no placeholders left), 10 on the chart (ticks, table, arrow keys, accessibility), 20 on the screen (both businesses, an opportunity, an empty state, waiting checks, accessibility). Each rule was broken on purpose and a test failed, which found three gaps that were then closed (a minimum count, a swing across zero, listing opportunities). The curious testers open Insights every few weeks and read a chart by keyboard; 24 runs found nothing.
- **Honest limits:** the cash and growth rules have been checked against simulated runs and changed (next two sections); the thresholds of the other three are design targets that were measured for how often they show but not for what follows them.

## Cash finding, checked against simulated runs (after the Insights screen)

The Insights screen's first honest limit was that the cash finding appeared from week 3 in nearly every run. `pnpm --filter @groundup/balance balance:cash [--business online_store] [--seeds 30] [--by strategy|budget|location]` now measures it: it replays each simulated run week by week, asks the finding what it would have shown at the end of each week, and compares with what happened next. The bots do not react to the warning, so it measures how well the finding *reads the situation*, not how well a player does with it.

**What the first version did** (20 seeds, 900 runs per business, all five bots, three locations, three budgets): it warned about every bankruptcy at least two weeks ahead (100%), but it also showed in **every Normal-budget run** (a high one in 26% of coffee runs and 90% of store runs), and while it was only "medium" a bankruptcy followed within four weeks about 0% of the time. A warning in every run, bankrupt or not, tells nobody anything.

**What changed.** The rule now judges by the weekly *loss* (the profit, averaged over the last three weeks): it warns when that loss would use up the cash in under 8 weeks (medium), or under 4 (high), or when cash is already below zero. The two measures it replaced were cash cover (cash against fixed costs, which assumes no sales at all and is already on the Business Health sheet) and the change in cash (which counts stock bought for later as burn, so a store that was only restocking was warned). The wording says it looks ahead from the last few weeks and is not a forecast; below zero it states the loss without a "lasts about 0 weeks". It needs 3 weeks of figures instead of 1.

| | Coffee shop, before | after | Online store, before | after |
|---|---|---|---|---|
| Bankruptcies warned 2+ weeks ahead | 100% | 100% | 100% | 100% |
| Median lead | 8 weeks | 6 | 10 | 8 |
| Normal budget: runs that saw any warning | 100% | 31% | 100% | 63% |
| Normal budget: runs that saw a high warning | 26% | 3% | 90% | 20% |
| Solvent runs that saw a high warning (all budgets) | 31% | 21% | 62% | 30% |
| Bankruptcy within 4 weeks of a high warning | 24% | 35% | 14% | 28% |
| Bankruptcy within 4 weeks of a medium warning | 0% | 1% | 1% | 4% |
| Easy budget: runs that saw any warning | 9% | 0% | 50% | 0% |

Alternatives tried on the same runs, so the choice is not arbitrary: the old cash-change measure at 8 and 4 weeks warned 62% of the store's never-short runs (against 38% for the loss) at lower precision; a 13-week loss threshold still warned every Normal run; cover alone at 4 weeks warned 40% of never-short store runs.

**What is still not right, so it is not hidden:**
- **The online store's Normal budget still sees a warning in 63% of runs** (a high one in 20%), though only 1 in 300 of those runs goes bankrupt and most never go below zero. Its launch weeks lose money against almost no sales, and the finding sees only the last three weeks. That may be the true state of that start (the Normal budget is $10,000), or a sign that the store's early cash is tighter than intended: it is a question for the balance bands and the seller review, not for the finding.
- **A warning is not a bankruptcy.** Even when high, about 3 in 10 are followed by one within four weeks (the rest are runs that recovered, or did not get that far in 12 weeks).
- **Bots are not players.** They do not act on the warning. Whether it changes what a player does, and whether it reads as help or as alarm, is for the playtests.
- The other four findings have not been checked against outcomes this way.

**Tests:** 8 on the scoring (every number worked out by hand on eight made-up runs; a week sees only the weeks played so far), 10 on the real finding across simulated runs of both businesses (bands: nearly every bankruptcy warned 2+ weeks ahead with a median lead of at least 4 weeks; no more than 35% of solvent Normal runs see a high warning and no more than 80% any warning; Easy runs are left alone; a high warning is followed by a bankruptcy within four weeks at least 20% of the time, against at most 2% when nothing shows), and 11 on the rule itself, 5 more than before (the 8 and 4 week lines at, just under and just over; averaging over three weeks; no warning for a profitable business however little cash it holds; no warning when cash only falls; below zero is urgent; waits for three weeks). Each was broken on purpose and a test failed; that found 5 gaps in the first draft of the rule's tests (cash exactly at zero, a profit reported as a negative loss, and the exact 8 and 4 week lines) and 1 in the scoring (a run whose cash touched zero), all closed. The coarse bands do not pin the 8- and 4-week lines or the three-week window: the rule's own tests do.

## The other four findings, checked (after the cash check)

`pnpm --filter @groundup/balance balance:findings [--business online_store] [--seeds 20] [--by budget|strategy|location]` counts, for each rule, in how many simulated runs it shows, from which week, for how long, and at its top level (same 900 runs per business as the cash check; the bots do not react to findings). The point is the same as for cash: a finding that shows in nearly every run tells a player nothing, and one that never shows is dead weight.

| Share of runs where it showed | Coffee shop | Online store |
|---|---|---|
| Growth against profit, first version | 12% | 37% |
| Growth against profit, now | 2% | 0% |
| Team cost against sales | 10% | 16% |
| Cash (after the cash check) | 44% | 55% |
| Cash against profit (working capital) | 1% | 4% |
| Lost sales (an opportunity) | 57% | 70% |

**Growth against profit was noise, and is changed.** It showed in over a third of online store runs, in 296 of the store's 329 first showings in week 4, and for one week, and three weeks later profit was lower than before in only 4% (coffee) and 7% (store) of showings. Nearly all of it was one-off costs in the latest weeks (a repair, a refund) against a launch that had none, with the finding itself listing "one-off costs" as the cause. The rule now compares profit **before one-off costs**, which say nothing about growth, and needs the fall to be at least 5% of the latest weeks' sales (so $45 on $1,170 of sales is not a finding). Its priority now follows the size of the fall (a tenth of sales or more is high) instead of "high whenever the business is losing money", which was every start-up. "One-off costs" is no longer a listed cause, because they are set aside before the comparison. **In this simulation the rule now almost never shows, and that is not a defect to tune away**: once one-off costs are set aside, growth here nearly always pays for itself (in the runs I printed, materials stay about a third of sales and team cost rises in steps, so more sales leaves more profit), and where the rule did show, the fall did not last either (0 of 18 coffee showings still lower three weeks on). It is there for a real business, whose costs do rise with growth, and it cannot be validated on simulated data. Tried on the same runs: profit before one-off costs alone brought it to 3% (coffee) and 2% (store) of runs; adding the 5% floor, to 2% and 0%.

**Left unchanged, and why:**
- **Team cost against sales** shows in 10% (coffee) and 16% (store) of runs, from week 8, for about a week. It is true when it shows (the share of sales is higher than in the business's earlier weeks), but it is mostly a dip in a week's sales: three weeks on, the share was still raised in 21% (coffee) and 7% (store) of showings, and the cause given is "sales fell" in nearly all of them. Its priority is always high, because in a start-up team cost is above 60% of sales for most of 12 weeks (median 157% in the coffee shop and 138% in the store, in the weeks it shows), which is the absolute scale the line was set for. Quiet enough not to be noise; a candidate for a smarter baseline if playtesters mention it.
- **Cash against profit (working capital)** shows in 1% and 4% of runs, so it is nearly silent here. The simulation has no customers who pay late and no supplier terms, so it can only ever say "money was spent ahead", and when it showed (10 and 8 weeks in 900 runs each), cash never went below zero in the next six weeks (against 8% and 13% of weeks overall): it marks a healthy business whose cash is moving, not trouble. It cannot be judged until there are real businesses with receivables and payables.
- **Lost sales** shows in 57% (coffee) and 70% (store) of runs, from week 9 and week 7, for about four weeks, and at its top level (8% or more of people lost) in 53% and 70%. It is a true statement every time (it counts people the business could not serve), but it is not rare. **When it shows, the median share of would-be customers lost is 20% in the coffee shop and 32% in the store, and a quarter of the time over 30% and 44%.** That is a property of the model, not of the finding: in most runs demand outgrows what the business can serve. Whether a real coffee shop turns away a fifth of its customers, and a store a third of its orders, is a question for the seller realism review. In the store, 46% of the weeks it shows have no cause given (the weekly figures carry no stock level, so it cannot say "you ran out"); in the coffee shop, 2%.

**Tests:** 9 on the counting (a rule shows from the week it has the weeks it needs and no earlier; no week sees the weeks after it; runs too short are not counted; the top level of an opportunity is medium; every figure worked out by hand on five made-up runs) and 8 on the real findings across simulated runs of both businesses (bands: every rule runs on nearly every run, none shows in 85% or more, growth against profit shows in under 10%, team cost in under 30%, working capital in under 15%), plus 5 more on the growth rule itself (the 5% and 10% lines at, just under and just over; one-off costs set aside in the latest weeks and in the earlier ones). Each was broken on purpose and a test failed, which found one gap (one-off costs in the earlier weeks) that was closed, and one change that was redundant and removed. Putting the old growth rule or an always-on cash rule back fails the bands.

## What the playtest records about Insights (after the findings checks)

The playtest kit and the activity log were written at M6, before the debrief, the health explanation and Insights, so a session would have shown what a player did but not what they were shown. Now:

- **Four new log events**, each once per visit (also in development mode, where React runs effects twice, which is how the playtest runs the app): `insights_viewed` (the week count and the findings on the page, as rule ids and priorities), `chart_table_opened` (which chart, when its table opens and not when it closes), `health_sheet_opened` (the week count) and `debrief_viewed` (how the run ended and for how many weeks). Never the wording of a finding and never anything the player typed; the server accepts at most 500 characters of data per entry and the widest entry (all five findings) is under 350.
- **The export carries, for every week, which findings were showing** (`weeks[].findings`: id and priority). It is rebuilt by replaying the run, like the rest of the export, so it is exact and cannot be lost when the log is trimmed. An export made before this has none, and every consumer copes. The server's schema accepts it (it would otherwise have been silently dropped on the way in); the database keeps the replayable record, from which the per-week findings can be rebuilt, rather than a column for them.
- **`pnpm playtest:summary`** now says how many participants opened Insights, a chart's table, the health explanation and the debrief, and for each finding that showed to anyone, how many had it showing at the end of some week and how many had it on screen when they opened Insights. The gap is the people who were never told. Each participant's row has an `insights` and a `debrief` column. Opening the page is not reading it; the kit says so.
- **The kit** (`playtest/README.md`, `TEACHBACK.md`, `TEAM_DOGFOOD.md`) now says: do not point at these screens; on Hard the cash finding shows to everyone from about week 3 and is true there, so do not comment on it; follow-up questions about a finding the participant opened themselves (what did it tell you, what would you do, help or alarm or noise), what each kind of answer means, an observer-sheet block for it, and a team dogfood section (20 minutes) for people to try these screens before participants do.
- **Consent:** the consent text already says the game keeps "a log of which screens you opened and what you chose", which covers this; it needed no change, and it still awaits the privacy review.
- **Tests:** 9 on the summary (screens counted by the right event, findings shown and seen kept apart, a file that holds garbage, an export from before findings, the group counts, the printed lines), 5 on the export (rebuilt by replay for each week, own priority including an opportunity, no wording, reaches the summary), 5 on what is logged (ids and priorities only, an opportunity included, risks before opportunities, under the server's limit), 10 on the screens (once per visit even in development mode, once per opening, no wording and nothing typed, a chart table logged on open and not on close, nothing for a run that has not ended) and 4 on the server's schema (kept not stripped, an older export, a bad priority or id or too many, the widest log entry stored). Each was broken on purpose and a test failed; that found three gaps (a fixed priority in the export, opportunities dropped from the log, the order of risks and opportunities), all closed.

## Money detail: card fees and named fixed costs (after the realism question)

Asked whether the coffee shop is realistic enough and for more detail; money first. The honest answer was that it is a plausible teaching model, not a calibrated one, and no owner has reviewed it (the outreach is written, nothing sent), so more detail means more designer estimates until they do. Two things were added, each with its sources in `playtest/BENCHMARKS.md`:

- **Card fees.** Every sale now pays 2.6% plus 15 cents (28 cents, 5.6%, on a $5 drink): Square's listed in-person rate; Stripe and Toast list close figures. It is a new optional `cardFees` block in the engine, not `orderCosts`: reusing that made online-store words (shipping, orders) appear in the café's debrief, which the word-leak tests caught. It sits in cost of goods, so gross margin, break-even coverage and the weekly "why" lines include it, the app's "profit per cup" subtracts it, and it has its own line ("Card fees") and its own explain-this concept ("What the card company takes"). All sales are treated as card sales, which overstates it for a shop with cash customers (no source found).
- **Named fixed costs.** The $750 a week is six named lines that add up to it exactly: utilities $210, insurance $80, till system and internet $60, accounting, licences and permits $70, repairs and cleaning $140, everything else $190. Data only: the engine still uses one number, `validateModel` fails if the lines stop adding up, and the realism packet lists them so owners can correct them line by line. Only the first three have a published range (all inside it); "everything else" is the least supported.
- **Rebalance.** The fee alone took "always cheap" from 52% to 59% of scenarios (limit 55%) and typical bots reaching the goal from 30% to 18%. A sweep of single and combined nudges found one change that restores both: serving capacity 14 to 16 customers per staff hour (52% and 30% again). **That number has no source**; it is a design adjustment, written as such in `params.ts`, and a question for owners. All bands pass (Hard bankruptcy 53%, goal 30%); the profit summary gives a typical bot a median 73% of break-even sales at Normal and 34% reaching 80%.
- **Old runs stay safe.** No engine change for a model without the new blocks, and the first coffee release (`m-04919e6893218a`) still replays to all 36 hashes it had, now a permanent test (`coffee-regression.test.ts`) next to the one for the rules in use. The new rules are kept as `m-104abe72bf915d` (`pnpm models:release`, `models:check` passes), content 0.5.0.
- **Checked.** Engine 8 new tests (each of three deliberate breaks made one fail), content 3 (lines add up and each has a label, a broken sum or duplicate or zero is refused, coffee uses card fees and no shipping), app 3 (the margin takes the fee off, follows the price, and is unchanged on the first release). Whole CI sequence passes on a Mac and on Linux in Docker; the realism packet is regenerated (break-even coverage at week 12 now 43%, 25% and 38% for the three places).
- **Where the money went (the part players see).** The result screen has a new section between "How the week went" and "Why it happened": a folded table of last week's profit, line by line, from what the engine worked out for that week. Coffee shop: sales, ingredients, card fees, wages and payroll costs, rent, the six named fixed lines, marketing, profit. Online store: sales, refunds, materials, shipping, payment fees, wages, channel fee, other fixed costs, ads, profit. Lines that only exist sometimes (refunds, one-off sales and costs, a change events made to fixed costs) show only when they are not zero. It also shows each line as a share of sales, which is where a learner sees that wages were 154% of sales in week 6. Money out is a negative number, so nothing rests on colour, and amounts show cents, because whole-dollar rounding made the store's lines add up to $650 under a total of $649 (the test that found it compares the amounts on screen with the total on screen, to the cent, in six weeks of each business). A run played on the first coffee release shows one "other fixed costs" line and no fee line, as it was played. It says this is profit, not cash.
- **Checked.** 37 tests on the logic and the page, plus two on the playtest counter (the lines add up to the week's profit in every week of every run of all three rule sets; money in is never negative and money out never positive; each business uses only its own words; the component is a real table with row headers and passes the accessibility check; it logs when opened, once, even in StrictMode); ten deliberate breaks (a wrong sign, a dropped line, rounding to dollars, a counter reading the wrong event, and more) each failed a test; a real browser at 375 and 320 pixels (no sideways scroll, nothing clipped, the summary is 44 pixels tall) and on a desktop width. Not checked: a screen reader, and dark mode beyond one desktop screenshot where the page itself stayed light.
- **Playtest log.** Opening the table is logged as `money_table_opened`, counted per participant, and printed as "the money table" in `pnpm playtest:summary` (an export from before it existed has none); `playtest/README.md` tells the facilitator not to point at it.
- **Not done.** Menu mix and day-parts wait for the owners. Not pushed or committed.

## Hosting (researched, not set up)

`HOSTING.md` compares six ways to host the web app, the API and the database for a pilot, from search summaries (verify prices before deciding). **Recommended: Render on paid tiers, about $13 a month** (free static web app, $7 always-on API container, $6 Postgres), (Render's docs say paid databases include point-in-time recovery; confirm before relying on it); otherwise Railway, or Neon plus Fly.io at about a quarter of the cost. Free tiers that sleep, expire or pause (Render free, Supabase free) must not hold participants' data. Needs from you: an account, payment, the region, a data-retention period, and a privacy review of the consent wording. Render was chosen, and `render.yaml` (a Blueprint for the database, API and web app, validated against Render's published schema but not yet run on an account) is written; `HOSTING.md` "First deploy" lists the steps, starting with putting the code on a git host. One change made: **the API now refuses to start in production without `DATABASE_URL`**, so a misconfigured host cannot quietly keep runs on a disk that is lost at the next deploy (tested and shown in the Docker image).

**A brief for the privacy review.** `PRIVACY_REVIEW.md` tells a reviewer what the software collects, where it goes and who can reach it, and sets the consent wording against the code line by line. Writing it found seven places where they disagree, and three were fixed straight away (a later check found an eighth, below). (1) The server did not itself blank the typed business name: an upload that skipped the app's redaction got a typed name and a line of free text stored, checked on a throwaway database. The server now blanks the name before storing (tested for both businesses and over the API, and checked by breaking the fix). It still cannot tell typed text from ids inside a log entry's data, so that promise rests on the app and the size limits; an allowlist of event names and keys would close it. (2) Nothing deleted a participant's run by its code, although the consent promises it: `pnpm db:delete --label P03` now reports what it would remove and, with `--yes`, removes it. It matches the whole label ignoring capitals, never touches a player's shared run (no label), and has 8 tests, each checked by breaking the rule. (3) `.gitignore` did not exclude `playtest/exports/`, so the first push to a git host would have committed participants' files; it now does (checked in a scratch repository). The other four are wording or process points for the reviewer: the playtest file keeps the typed business name, backups can hold a removed run for a few days, a player who clears their browser loses the removal token, and nothing schedules retention. The brief also corrected a wrong statement here: `render.yaml` sets a region in two places (database and API), not three. `pnpm check` passes (api 63 tests, up from 53). The share path was then watched in a real browser against a scratch API and database: the captured upload held no typed text (name and label blank, every text value an id or a timestamp), the database held the same with the replay check passed, and "Remove my shared run" left no rows in any table (details in `PRIVACY_REVIEW.md`).

**The playtest kit now runs the built app, not the development server.** Until now every browser check, and the kit's instructions, used `pnpm dev`. The built app is what players get and what Render would serve, and it had not been opened in a browser. `pnpm playtest:serve` builds it in a `playtest` mode (`apps/web/.env.playtest`, an empty upload address) and serves it on `http://localhost:4173`. Played end to end as the online store on the Hard budget (the first browser run of that business): no console messages, nothing in the built files but the standard namespace strings and React's error-help link, no sharing offered on the end screen, and every screen's event written once, where the development server wrote `session_started` and `event_viewed` twice. The export and `playtest:summary` matched what was clicked (2 Insights visits, a chart table, the health explanation, the debrief, 1 deferral, 7 automatic decisions, `cash_runway` from week 3 and `lost_sales` from week 9). It also found that `apps/web/.env.local`, created while trying sharing and documented in `apps/api/README.md`, had been making `pnpm dev` offer "Share this run" to anyone playing, uploading to whatever listens on port 8787. The playtest build ignores that file. The kit (`README.md`, `RECRUITING.md`, `TEAM_DOGFOOD.md`) and the READMEs now say so; the file itself is for you to remove. **Phone widths, the screens added after the first check.** Insights (with a finding and an opened chart table), the debrief, end, export, the health explanation, the online store's Home, event and decision with Predict, and the other routes were measured in the playtest build at 375px, and the main ones at 320px: no sideways scrolling, no clipped text, nothing behind the bottom navigation. It found three controls under the 44px baseline that the 44px test did not cover (the six chart-table toggles at 24px, \"How is this calculated?\" at 20px, the Insights link at 17px). Fixed with a `.gu-hit` hit area and the two selectors added to the test, which fails if either is removed. The debrief and end screens were checked at 375px only, because rewinding a run to look at the decision screens meant the finished run was no longer there at 320px. The internal design-kit page (`#/kit`) has small controls by design and is not shown to participants. **Keyboard only, in the browser.** The newer screens had only been tested by keyboard in jsdom. Driven by Tab, Shift+Tab, Enter, Space, the arrows and Escape in the playtest build: every control has a visible 2px focus ring; the Tab order on Home, Insights, the result, the event and the decision is logical; the health explanation takes focus on open, keeps it inside (forwards and backwards), scrolls with the arrow keys, closes on Escape, returns focus to its button and releases the page; each route change focuses the main region and sets the title; the \"week passes\" transition focuses a Skip button and announces its two lines; the table toggles open and close with Enter and Space and log once per open; a whole week, an event and a decision with Predict can be played without the mouse; and the skip link, which points at `#main`, leaves the address alone in a hash-routed app. One real gap: the chart's arrow keys changed the figure above it but nothing a screen reader would announce. Each chart now has a status region filled only by the keys (`$360 in week 2`), with 1 new test (web 471) and five removals that each fail it. Two older tests that found the figure by text were pointed at the figure itself.

**The kit's "no engineer needed" was not true of its first step.** `playtest/README.md` promised a facilitator needs no engineer, but step 1 was `pnpm playtest:serve`, and nothing said how to get Node, pnpm and the project onto a laptop; on a machine that is not already set up it fails with "command not found: pnpm". The kit now has a one-time setup (Node 22, `corepack enable`, `pnpm install`, then a check that the app starts), a table of the failures a facilitator is likely to meet with the messages quoted, and a pointer from the recruiting checklist and the team dogfood page to do it the day before. The steps were run from a copy of the folder with only Node installed, a fresh home folder and a fresh package store: pnpm 8.15.4 arrived through corepack, `pnpm install` finished in about 6 seconds, and the app built and served on port 4173 with no upload address in it. The messages for a missing pnpm, an old Node (a warning only: it still started on Node 18) and a port already in use were taken from real runs. Not tried: Windows, a Node installer that needs `sudo`, and Node 24. Decided 2026-11-30: the person running the sessions is technical and can install Node and pnpm, so sessions use the local build (`pnpm playtest:serve`) and no hosted playtest build is needed. If that changes (someone without a developer setup facilitates), a hosted no-upload build opened by URL is the route, and needs the repository and a host account.

**The code is on GitHub (2026-11-30).** The repository `lhlvu1999/groundUp` is public; commits carry the account's no-reply address. The first push failed CI at one test (`Math.log` differs in its last digit between macOS and Linux; the frozen-hash test now rounds fractions, see `ENGINE_SPEC.md`), and the next push passed every step on GitHub's own runner. Dependencies were brought to `pnpm audit` clean the same day: vitest 4 and vite 6 for the test and build tooling, then zod 4.6.7 and `@hono/node-server` 2.1.11 for the API (details and how they were checked are in `HOSTING.md`). That work also found that `pnpm api:dev` failed on a fresh clone, because the local database folder is git-ignored and PGlite creates only the last folder; fixed and tested.

## M7 — Dogfood, Playtests, Gate

- [ ] Internal dogfood: team plays three full runs each; fix blockers. _(first pass done by Claude; the team's own runs are still to do)_
- [ ] Realism review with 3–5 experienced small-business people.
- [ ] 8–10 moderated playtests (§9).
- [ ] Gate review (§10).

**Status: prepared, not complete.** The rest needs people, and I cannot do it. Everything that can be prepared is:

| Item                              | Ready                                                                                                    | Waiting on                                                                                  |
| --------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Internal dogfood                  | First pass done (`DOGFOOD.md`); team checklist in `TEAM_DOGFOOD.md` (three runs, break-it, first-time user, screen reader) | The team, and one person who has never seen it                                              |
| Realism review (A5)               | Packet (with the questions up front), a document version, and `REALISM_OUTREACH.md` (messages, call guide, record sheet) | Someone sending it to 3 to 5 experienced owners                                             |
| 8 to 10 moderated playtests (A1, A2) | Script, consent, teach-back and observer sheets, export and summary tools; `RECRUITING.md` (screener, five messages, scheduling, day checklist) | Recruiting; and deciding whether to finish the realism review (and any model change) first |
| Gate review                       | `GATE_REVIEW.md` evidence table and decision sheet                                                       | The above                                                                                   |

Order that avoids wasted work: realism review first, change the model if it says so, then the playtests.

**First dogfood pass (Claude, three full runs in the real app)**

- Runs: Residential/Normal to week 12; Downtown/Hard out of cash in week 7; University/Easy with every event timing out. No dead ends.
- **Fixed:** week 1 Home copy asked for decisions when none exist; "Customers per day: 0" looked like a bug; page title and keyboard focus did not change on a screen change, so a screen reader announced nothing (now tested, mutation-checked, browser-checked).
- **Not fixed, needs a decision:** (1) nobody is profitable by week 12, so the first quarter always ends at a loss; (2) the catering lesson only bites on the Hard budget, so teach-back question 2 depends on which budget participants choose. **Decided: all playtesters start on Hard** (`playtest/README.md`), so Normal and Easy stay untested by people.
- **Not done:** the team's own runs, a first-time-user check, a screen-reader pass with real software, the realism review, the playtests and the gate.

---

# 5. Proposed 10 Events

Chosen so that each teaches a specific concept from `PRODUCT_SPEC.md` §10, uses all MVP event categories sparingly, and creates real trade-offs.

| #   | Event                                    | Category    | Concept taught                         | Option sketch (3–4 each)                                           |
| --- | ---------------------------------------- | ----------- | -------------------------------------- | ------------------------------------------------------------------ |
| 1   | Supplier raises bean price 11%           | Supplier    | Gross margin                           | Keep price / raise price / switch supplier / reduce portion / wait |
| 2   | Saturday rush, long lines                | Operations  | Capacity and service quality           | Add a Saturday shift / extend hours / streamline menu / do nothing |
| 3   | Barista asks for a raise                 | Employee    | Staffing trade-off, morale             | Grant / partial / decline / offer schedule perks                   |
| 4   | Competitor opens nearby with a promotion | Market      | Price vs demand                        | Match price / loyalty offer / ignore / differentiate quality       |
| 5   | Large catering order (pays in 30 days)   | Opportunity | **Profit vs cash**                     | Accept fully / accept with deposit / partial / decline             |
| 6   | Espresso machine breaks                  | Operations  | Fixed vs one-off cost, risk            | Repair / rent / buy new (financed) / limited menu                  |
| 7   | Cold snap changes demand mix             | Seasonal    | Demand variability                     | Promote hot drinks / adjust staffing / do nothing                  |
| 8   | Negative review goes viral               | Customer    | Reputation as hidden state             | Respond publicly / offer promotion / improve service / ignore      |
| 9   | Slow week, payroll due                   | Finance     | **Fixed vs variable cost, cash cover** | Cut hours / delay supplier payment / use savings / run a promo     |
| 10  | Loyalty program proposal                 | Opportunity | Customer retention vs margin           | Launch / pilot small / skip / delay                                |

Notes:

- Events 5 and 9 are the "profit vs cash" moments the UX spec calls out. Event 5 requires a **receivable** in the engine (see §7).
- Event 1 reuses the example already written in the specs, so the copy and numbers can be verified against them.
- Three events (1, 2, 5) should be early-game "guaranteed" so every playtester sees the core concepts; the rest fire from probability × state.

---

# 6. Engine Model Sketch (Stage 0)

Qualitative, to guide M1. Numbers live in the parameter file.

**Weekly flow**

1. Apply decisions and pending effects (delayed effects from earlier decisions land here).
2. Compute demand: location base traffic × seasonality × reputation factor × price response × noise (seeded).
3. Compute served customers: `min(demand, staffed capacity)`; unserved demand lowers reputation and loyalty.
4. Revenue = customers × average order value (price, mix).
5. Costs: COGS (variable), labor (headcount × hours), rent and fixed costs.
6. Cash = prior cash + collected receipts − payments (receivables and payables are explicit).
7. Update hidden state: loyalty, morale (workload, pay, hours), reputation (service, quality, price perception).
8. Sample events: probability × context × state. Present as the next Today queue.
9. Emit snapshot, trace, new events.

**Rules of thumb**

- Every multiplier in step 2–7 writes a trace entry. If it can't be explained, it doesn't ship.
- Effects have delays (immediate, +1 to +4 weeks) and uncertainty ranges.
- Hidden state is never shown directly, only through signals (wait time, complaints, turnover).

---

# 7. Gaps This Plan Found in the Specs

Small additions the specs didn't cover. Recommended handling:

1. **End state for Stage 0.** UX spec puts "Out of cash" with Rewind and the end-of-run debrief in Stage 1, but a slice that can bankrupt a player in week 6, or simply end at week 12, needs something. **Add a minimal end-of-slice screen** (outcome, key numbers, drivers of the result, playtest hand-off). Rewind and the full debrief stay in Stage 1.
2. **Receivables in the engine.** Event 5 only teaches profit vs cash if revenue can be recognized before cash arrives. Add pending cash flows to the state (small, but plan it in M1).
3. **Health score without drill-down.** Stage 0 needs the score on Home; the "How is this calculated?" sheet is Stage 1. Compute the full score from the start (it is a pure function), but show only the headline and top drivers.
4. **Prediction accuracy needs a definition.** Define "correct" per metric (direction within a tolerance band, for example profit change within ±2% counts as "about the same") before M6, or the measure will be arbitrary.
5. **Persistence without accounts.** Local storage is cleared easily. Tell users on onboarding that progress is stored on this device, and keep export available.

Update the specs with these once the team agrees.

---

# 8. Dependencies and Parallelism

```text
M0 ─► M1 (engine) ───────────────► M5 (real-engine integration) ─► M6 ─► M7
 │      │                              ▲
 │      └─► M2 (content) ─► M3 (balance) ┘
 └────► M4 (UI primitives, built on fixtures) ─┘
```

- **Contract-first:** finish the type definitions (first 2–3 days of M1) before anything else. UI work uses JSON fixtures of `MetricSnapshot`, `Finding`-like cards, and `CausalTrace`.
- **Critical path:** M1 → M2 → M5. M4 and M3 float around it.
- **Biggest risk to schedule:** M1 and M2 together (a believable, explainable model). Protect it; cut UI polish before cutting model quality.

---

# 9. Playtest Plan

## Participants (8–10)

- 4 aspiring founders (no business experience);
- 3 new small-business owners;
- 2–3 experienced owners or operators (also feed the realism review, A5).

## Session (about 40 minutes, moderated, think-aloud)

1. 2 min: context and consent (data stays local; export is shared voluntarily).
2. 20–25 min: play from landing, no coaching. Note where they hesitate or misread.
3. 5 min: teach-back, without notes:
   - "Explain what happened when you [major decision]. Why?"
   - "Can a business be profitable and still run out of cash? What happened in your game?"
   - "What would you do differently?"
4. 5 min: short questions: "Would you keep playing? Anything feel unrealistic? Anything confusing?"
5. Export the run.

## Measures

| Measure                                                                 | Source                      |
| ----------------------------------------------------------------------- | --------------------------- |
| Completion of 8 weeks (A1)                                              | Run export                  |
| Willingness to continue                                                 | Interview                   |
| Teach-back quality (A2), scored by two reviewers on a simple 0–2 rubric | Interview                   |
| Prediction accuracy trend (supporting)                                  | Run export                  |
| Realism objections (A5)                                                 | Interview and review packet |
| Confusion points (feeds UX fixes)                                       | Observer notes              |

**Caveat on A2:** with about 10 decisions per run, a "prediction accuracy trend" has very few data points per person. Treat it as a supporting signal, and weight the teach-back more heavily.

---

# 10. Gate Review

After M7, decide using evidence, not feel.

| Result                                         | Next step                                                                                       |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| A1 and A2 pass, A5 no blockers                 | Proceed to Stage 1                                                                              |
| A1 fails (people drop out)                     | Diagnose with notes: pacing, clarity, or fun? Rework loop and Today queue before adding content |
| A2 fails (they can't explain what happened)    | Improve Why it happened and Reflect before adding features                                      |
| A5 fails (experienced owners reject mechanics) | Recalibrate model and parameters; re-run realism review before more playtests                   |
| Mixed                                          | Fix the specific failing area, retest with 3–4 new people                                       |

Combine with **Phase 0 concierge results (A3)** to decide whether Stage 2 (Live) should move ahead of Stage 1 (`PRODUCT_SPEC.md` §17).

---

# 11. Risks

| Risk                                                         | Impact                                   | Mitigation                                                                                          |
| ------------------------------------------------------------ | ---------------------------------------- | --------------------------------------------------------------------------------------------------- |
| The model feels arbitrary or "off"                           | Fails A5; users don't trust consequences | Parameter file with sources; early realism review (in M2, not M7); simplified-model framing in copy |
| Dominant strategy found by players                           | Loop feels solved, not learned           | Balance harness in CI; event lint                                                                   |
| Explanations are shallow                                     | Fails A2                                 | Trace-driven drivers; teach-back in playtests; iterate on copy                                      |
| Scope creep into Stage 1 (accounts, charts, founder profile) | Slips the gate                           | Treat this document's M5 list as the only screens; log extras for Stage 1                           |
| Engine and UI drift                                          | Rework                                   | Contract-first types; fixtures; integration at M5 start, not end                                    |
| Too few playtest participants of the right type              | Weak evidence                            | Recruit during M3–M5, not after                                                                     |
| Local-storage loss during playtests                          | Lost data, frustration                   | Export button; short sessions; note in onboarding                                                   |

---

# 12. First Tasks

If starting today:

1. Create the monorepo and CI (M0).
2. Write the engine types: `Money`, `Period`, `SimState`, `MetricSnapshot`, `CausalTrace`, `EventDefinition`, `DecisionInput` (M1).
3. Write 3 JSON fixtures of a trace and a snapshot so UI can start (M1 → M4).
4. Implement the seeded PRNG with named streams and determinism tests (M1).
5. Draft the parameter file skeleton with `source` fields and the first location definitions (M2).
6. In parallel, start recruiting playtesters and the 3–5 realism reviewers.
7. In parallel, schedule the Phase 0 concierge sessions with small-business owners (not part of this build, but it decides what comes after the gate).
