# Second Business: Online Store

Plan for adding an online store beside the coffee shop. Status: **O0 (research), O1 (engine, slice 1), O2 (content), O3 (balance) and O4 (screens) O5 (run database), O6 (testers) and O7 (stock) done; O8 needs people.** Chosen by the product owner from three options (salon, restaurant, online store); the online store is the largest piece of work because it breaks the engine's assumption of "a place with opening hours".

Read with `ENGINE_SPEC.md` (the model), `PRODUCT_SPEC.md` Phase 5 (more business types) and `STAGE0_PLAN.md` (how the coffee shop was built and gated).

## Rule zero: the coffee shop must not change

Saved runs, exported files and database rows are replayed by the engine. Everything below is **opt-in by the model**: a parameter block that the coffee shop does not have is simply not used, so coffee runs replay to the same numbers. This is proved, not assumed: the existing engine snapshot tests and the synthetic-tester runs must pass unchanged before anything else is trusted. Coffee's numbers stay frozen while the realism review and playtests are pending.

## What an online store teaches that the coffee shop does not

If the store only wore a new name, it would teach coffee-shop lessons with shop words. The point of a second business is different lessons:

| Lesson                                        | In the coffee shop | In the online store                                                                                   |
| --------------------------------------------- | ------------------ | ----------------------------------------------------------------------------------------------------- |
| **Cash tied up in stock**                     | none               | you pay for stock weeks before you sell it; running out loses sales, over-buying drains cash          |
| **Paying for every sale**                     | ingredients only   | shipping and payment fees on each order, so a "sale" is not all margin                                |
| **Paying to be found**                        | marketing lifts awareness | ads buy visitors at a price that rises as you spend more; cost to win a customer matters           |
| **Returns**                                   | none               | some orders come back: revenue refunded, shipping lost                                                |
| **Capacity**                                  | queue at the counter | packing and shipping backlog: slow delivery hurts reviews                                           |
| **Where you sell**                            | a street location  | a channel: a marketplace, your own site, or social                                                    |

## What in the engine is coffee-shaped

Read from `packages/engine/src/types.ts` and `week.ts`:

- `InitialConditions.businessType` is the literal `"coffee_shop"`. It is a union later.
- Demand is `location potential × awareness × reputation × loyalty × price × marketing × opening hours × season × events × noise`. Online sellers have no opening hours (the factor is 1) and "location" becomes a channel (potential, fees, price sensitivity), so `LocationDefinition` is reused as a channel with `monthlyRent` meaning the platform and software fee.
- Capacity is `staff hours × customers per staff hour`. For a store this is orders packed per hour. Reused as is, with new wording.
- Costs are ingredients, labor, rent, other fixed, marketing. Missing: shipping, payment fees, returns, stock purchases.
- Content wording lives in `packages/content/src/strings.ts` (105 lines that mention shop words), the location cards, the name suggestions in `apps/web/src/lib/present.ts`, and the "coming soon" business cards in `NewRunPage.tsx`.
- Three places hard-wire the coffee model: `apps/web/src/lib/game.ts`, `apps/api/src/verify.ts` and the page code (`MeetPage`, `KitPage`, `NewRunPage`). All take a model already, so they change to look the model up by business type.

## Design

**Extend the engine with optional blocks, do not fork it.** A fork would double every fix. New blocks on `ModelParams`, all optional:

| Block                | Does                                                                                                   | Slice |
| -------------------- | ------------------------------------------------------------------------------------------------------ | ----- |
| `orderCosts`         | a percentage payment fee and a flat shipping cost on every order, added to the cost of goods; shipping is a lever that events can change | 1, built |
| `returns`            | a share of orders returned: revenue refunded, shipping and fee lost, rising when reputation is low     | 1, built |
| `inventory`          | a stock lever: you buy ahead (cash out now, cost of goods when sold), demand above stock is lost, unsold stock ties up cash | 2 |

**Two blocks from the first draft were dropped as unnecessary** (found while reading the engine for O1):

- `adCost`: marketing spend already has diminishing returns (`marketingMaxLift × spend ÷ (spend + half-saturation)`). An online store differs by its **parameters** (a far larger lift, a larger half-saturation), not by new mechanics. The "cost per new customer" figure is a derived number for the screen (O4), not engine behaviour.
- `alwaysOpen`: the opening-hours factor is `√(open hours ÷ reference hours)`, which is exactly 1 when the two are equal. The store sets both to the same value; hiding the control is a screen concern (O4).

**The engine version does not change.** The first draft said it would rise a minor step. That would have broken every saved run, export and database row (`storage.ts` and `verify.ts` refuse other versions), which is the opposite of rule zero. Because the blocks are optional and add nothing to a model without them, existing runs replay identically, so the version stays `0.2.0`. A test pins this (see below). The version rises only if a later change alters arithmetic that existing runs already use.

**Two slices, because inventory is the biggest change and the most valuable lesson.** Slice 1 gives a store that already behaves differently from a coffee shop (fees, returns, ad cost, fulfillment). Slice 2 adds stock. Slice 1 is playable and testable on its own, so we find out early whether the idea works before paying for slice 2.

**What the store sells.** One product line, so the numbers have one set of margins. Default: **handmade home goods** (candles, mugs, prints): moderate margins, low returns, easy to picture. A decision for the owner (below); apparel would have far higher returns and a very different feel.

**Channels (the "places").** Three cards, as locations are for the coffee shop: a **marketplace** (lots of visitors, high fees, price pressure, little loyalty), **your own website** (few visitors at first, low fees, you pay for every visitor, best loyalty), and **social selling** (cheap to start, hard to scale). Exact numbers come from the research step, not from memory.

## Work packages

Each ends with `pnpm check` green and the coffee regression unchanged.

| #   | Work                                                                                                                                                                         | Done when                                                                                               |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| O0  | **Research** the numbers: payment fees, shipping, return rates, ad cost, conversion, margins, how fast new stores grow. Record sources and confidence in `playtest/BENCHMARKS_ONLINE.md` | each parameter has a source and a confidence, like the coffee benchmarks                                 |
| O1  | **Engine, slice 1** (**done**): union business type, `orderCosts`, `returns`. Tests for each, plus the coffee-identical regression                                | coffee snapshots and the synthetic-tester runs unchanged; new blocks covered by tests and a mutation check     |
| O2  | **Content** (**done**): online store params, three channels, 8 to 10 events (stock-out, a viral post, shipping-rate rise, chargeback, marketplace fee change, ad-cost spike, supplier delay, holiday rush), strings, lint | content lint passes; every event reachable                                                               |
| O3  | **Balance** (**done**): bands, bots and the profit and oracle tools run per model; set difficulty so each budget behaves as intended                                                    | `pnpm balance:check` covers both models                                                                  |
| O4  | **Web** (**done**): the business picker enables the store; wording, name suggestions and goal text come from the model; hide controls that do not apply (opening hours)                | a full run in the browser; no shop words in a store run                                                  |
| O5  | **API and database** (**done**): `verify.ts` and the stored category use the run's business type; analytics report per type                                                              | a store run uploads, verifies and shows under its own type                                               |
| O6  | **Testers** (**done**): personas run the store through the real UI                                                                                                                       | `pnpm testers` passes for both businesses                                                                |
| O7  | **Engine, slice 2: inventory** (**done**) (as above), then re-run O3 and O6                                                                                                              | stock-outs and tied-up cash appear in "Why it happened"; bands pass                                       |
| O8  | **Realism review and playtests for the store** (**prepared; needs people**): a packet for **online sellers** (a different set of reviewers from the coffee ones), then playtests                           | gate as in `STAGE0_PLAN.md` §10, for this model                                                          |

Order: O0, O1, O2, O3, O4, O5, O6 give a playable slice 1; O7 adds stock; O8 needs people.

## What O2 built, and what it found

- **Model:** `onlineStoreModel` in `packages/content/src/onlineStore/` (parameters, three channels, ten events, strings), beside the unchanged `coffeeShopModel`. Starting budgets are a first guess ($5,000, $10,000, $20,000).
- **Channel fees (an engine addition):** a marketplace charges about 9.5% plus 45 cents, social selling about 5% plus 40 cents, your own site only the processor's 2.9% plus 30 cents. The first draft had one fee for the whole model, which would have erased the main difference between channels, so a channel can now set its own fee (`LocationDefinition.paymentFeeRate` and `paymentFeeFixed`). Models and channels that do not set them are unchanged; the coffee regression still passes.
- **Wording that cannot leak:** the store's text is a layer over the shared text (`textFor("online_store", key)`), so coffee wording is never edited and a test fails if any coffee word reaches a store screen. One new concept, "what is left from each order", links to shipping, fees and returns.
- **The dominance lint caught two real design flaws** in the first draft of the events: "cut your ad spend" looked like a free lunch (the lint did not count the sales it loses, now fixed for every model), and "refund only" cost money for no gain (now it recovers some goodwill).
- **"Wait" means days.** The engine's `waitMinutes` is shown as days to ship for a store. The unit is set in the screens (O4), not the model.
- **Numbers are a first cut, not tuned.** With no decisions made, the store ends week 12 at roughly 38 to 50 orders a week depending on the channel, which is about the goal's 80% of break-even. That is too easy, and O3 must tune it against the bots and the best-play search.

## What O3 built, and what it found

- **The balance tools take a business.** One `BalanceTarget` per business (model, budgets, bands, the scale of its money, the goal band), used by the Monte Carlo runs, the event analysis, the goal analysis and the coverage tool. `pnpm balance` and `pnpm balance:check` now play and judge **both** businesses, each against its own bands; `balance:profit --business online_store` does the goal analysis. The coffee shop's runs are identical to before (a test compares them), and its bands still pass.
- **Bots judge money on the business's scale.** The bots weigh money against growth using fixed amounts that suit a $50,000 café. A store with a $10,000 budget needed a smaller idea of "a lot", or its bots chose badly. Likewise the content lint sized price and cost changes as if a shop served 1,000 customers a week; a model can now say what a typical week is (`reference.weeklyVolume`, 40 orders for the store), and the coffee shop keeps the old figure.
- **What the bands say now (store):** Hard ends bankrupt about 40% of the time, Normal and Easy almost never; no strategy dominates; acting beats doing nothing; no event has a single obvious answer. About 23% of typical bots and about 47% of best play (which knows the luck) reach the goal at the Normal budget, against 30% and about 53% for the coffee shop. A new **goal-reach band** (15% to 50% of typical bots) now guards both.
- **What the tuning changed in the model:** channel demand and awareness growth (a slower ramp, so a do-nothing store is no longer already at the goal); other fixed costs of $150 a week; price sensitivity 2.2 (below that a price rise simply paid on your own website, so pricing was not a decision); capacity of 1.8 orders per making hour, so about 50 orders a week needs more hands, which makes hiring a real choice. Three events were reworked after the per-event analysis showed one option winning everywhere: the Valentine's rush (no longer a capacity event, since there is capacity to spare in week 5), the supplier delay and the copycat (bigger damage, so the answers matter), and "pause your ads" and the viral-post price rise are now temporary, so they are choices about timing.
- **Still guesses:** every number above is a designer estimate. The bands show the store has no obvious exploit and behaves like the coffee shop in shape; they do not show it is realistic. That needs the online-seller reviewers.

## What O4 built, and what it found

- **One profile per business** (`apps/web/src/lib/business.ts`): its model, budgets, words (orders or customers, sales channel or location, "to ship in days" or "wait in minutes", "channel fee" or "rent"), name ideas and the levers a forecast can mention. A run knows its business from its own record, so a saved run opens as the right one (and every save from before there was a choice is a coffee shop). Screens take their words from the profile instead of writing "customers" or "shop" themselves.
- **Setup:** the first step now offers the Online Store beside the Coffee Shop (the others stay "coming soon"). Changing the business starts the later choices over, so a coffee location is never used for a store. The channel cards show Shoppers, Fees, Competition and Growth, and the meet screen says "Monthly channel fee", "People making and packing" and "Orders".
- **Every in-run screen** (Home, Today, event, decision, result, decisions list, end, forecasts, evidence, the prediction question, concept sheets) uses the store's words. Time to ship is shown in days. Opening hours are not offered as a lever.
- **A test plays a whole store run through the real screens** and fails if a coffee word reaches any of them. I broke the wording three ways to check it catches each, and it did.
- **Found by looking at the real app, not by the tests:** with a saved coffee shop in the browser, choosing "Online Store" silently did nothing, because the setup read the business from the saved run instead of from the choices being made. Fixed, with a regression test. Also found: the marketplace card said "Fees $" (lowest) because it showed only the monthly fee, when a marketplace takes the biggest cut of every sale; the rating now reflects total cost, which is the lesson.
- **Sharing was switched off for store runs until O5** (the run database could only check coffee-shop runs, so a store upload would have been rejected). It is back on.
- **Not done:** the synthetic testers still only play the coffee shop (O6); the design kit page is coffee-only by design; a very narrow window cuts off the cash figure on Home (it does for the coffee shop too, and was not changed here).

## What O5 built, and what it found

- **The run database checks each run with its own business's model.** The server reads `businessType` from the run's record (a record from before there was a choice is a coffee shop), replays it with that model, and files it under that business. Forged store runs are rejected exactly as forged coffee runs are; a record that names one business but uses another's place (a store on a street location, a coffee run relabelled as a store) cannot be replayed and is rejected; a business the server does not know is refused at the door.
- **The analytics keep the businesses apart.** The report now has a per-business breakdown and labels every segment with its business, and can be filtered (`--business`, or `?business=` on the endpoint). Pooled figures still exist, with a line saying they pool, because a blended bankruptcy rate would mean nothing. The filter takes only names from a fixed list, and a test tries an injection string.
- **Smoke test:** `pnpm db:smoke` now also shares a finished store run and tries a forged one, so a deployment that has not been updated is caught.
- **No migration was needed:** the table already had a business column, with the coffee shop as its default.
- **Proved on the real thing:** the API tests (40, seven of them new) pass on PGlite and on real Postgres. I rebuilt the Docker API image and the smoke test passed on it. Then I played a whole store run in the browser, shared it from the end screen to that container, saw it stored as `online_store`, `verified` true, with its channel and cash, saw it in the filtered analytics, and removed it with the app's own "Remove my shared run" button.
- **Housekeeping:** the Docker API container was running the code from before the store existed; it has been rebuilt and is current. A launch entry for the API was added to `.claude/launch.json` (it needs port 8787, which the container uses, so stop one before starting the other).

## What O6 built, and what it found

- **The eleven synthetic testers play either business** through the real screens (`TESTERS_BUSINESS` picks one; the default alternates). Every screen is checked for words from the **other** business, so a forgotten "cup" in a store or "shipping" in a café is caught wherever it hides; the Predict step must offer the business's own question; the run must be the business asked for. `pnpm test` now runs one of each tester on each business (22).
- **The checks bite:** three deliberate breakages (a coffee word in a store label, a store word in a coffee label, a Predict question that fell back to "Customers") were each caught. The third was not at first: a missing question was skipped silently, so that became a finding.
- **330 store runs and 330 coffee runs: no screen problems.** All 330 store runs loaded into the real Postgres through the server's replay check: 330 stored, 0 failed, all verified.
- **A numbers finding, acted on:** beginner-like testers ran out of cash in 74% of store Hard runs (coffee: 59%) while the bots failed 40%. Hard is now $5,250 (bots 34%, testers 52%). See `playtest/SYNTHETIC_TESTERS.md`.

## What O7 built, and what it found

- **The store now holds stock.** Each week it orders up to `demand × (lead time + buffer)`, pays at once, and the goods arrive a lead time later; sales stop at the shelf; cost of goods is the average cost of the shelf (see `ENGINE_SPEC.md` §3.3). The coffee shop is untouched: the 36-run regression and the 165 coffee tester runs are unchanged. 18 new engine tests, including exact money conservation; I broke the rules seven ways (no stock cap, purchases unpaid, goods sold at today's price instead of the average, ordering without counting what is on the way, ignoring lead time, stock value not reduced when sold, and the shelf never limiting sales) and the tests caught each. Two escaped at first (the pipeline and the shelf limit), so the ordering test now runs at lead times of one, two and three weeks.
- **Three events changed and one was added.** *Supplier delay* now really delays stock (lead time +2 for three weeks) instead of cutting demand by decree, so a lean business loses orders and a well-stocked one does not. *Valentine's rush* now starts next week, so ordering extra stock now arrives just in time. *A supplier offers a big discount* is new: buy far more at 13% off, buy a little extra, or pass. It is the cash-tied-up-in-stock lesson. Every temporary stock change is undone by a later effect, and a test checks it.
- **Home shows the shelf** (items on hand and the money tied up in them) and supply events show what is on the shelf and on its way; the coffee shop shows neither.
- **Stock changes the game's difficulty, and the tools caught it.** The same $5,250 Hard budget that put scripted bots at 34% suddenly put them at 83%, because money now leaves when stock is ordered and returns only when it sells. Hard is $6,500 (bots 36%). The store is very sensitive here ($6,000: 58%, $7,000: 17%). Beginner-like testers fail 70% of Hard runs and 7% of Normal (coffee: 59% and 0%): the store with stock is a harder game for a beginner than the café, which is a finding for the online-seller review, not something to tune away first.
- **Two balance fixes the bands asked for:** the wholesale order grew (so the deposit option is again the better choice on Hard) and the bulk discount was tuned until neither option wins everywhere.
- **Replays.** Adding stock changed what store runs replay to. The 330 synthetic store runs stored in the local Postgres before this were removed (they could no longer be replayed) and 330 new ones were loaded through the server's check: 330 stored, 0 failed, all verified. A saved store run in a player's browser from before would be discarded with the "could not be opened" message. A model change that outlives test data needs its own version (`ENGINE_SPEC.md` §3.3).
- **Still simplified:** returned items are not put back on the shelf; the wholesale order is a one-off sale that does not draw down the shelf; stock does not spoil or lose value. No source exists for how much stock a small handmade seller holds or how long its materials take (`playtest/BENCHMARKS_ONLINE.md`): those two numbers are guesses for the sellers to correct.

## What O8 has so far (everything that does not need people)

O8 is the realism review by online sellers and then the playtests. They need people, and **who sends the review is still not decided** (no sender, no date). What can be prepared without anyone has been:

- **The seller packet is generated from the model** (`playtest/REALISM_PACKET_ONLINE_STORE.md`, written by `pnpm playtest:packet` beside the coffee one; a test fails if it is out of date). Ten questions in the order a seller would answer them (first weeks of orders, time to break even, what an order is worth, shipping, fees by channel, fixed costs and ads, pay and capacity, returns, stock and lead times, the goal), then how a week works, the starting position, all eleven events with every option, and an overall section. It states only the model's own numbers and uses no coffee word.
- **A document version of the packet** exists in Claude Docs (private; link in the outreach kit), so it can be exported to Word or PDF for sellers. It is a copy, not generated.
- **The outreach kit** (`playtest/REALISM_OUTREACH_ONLINE_STORE.md`): who to ask (including one seller per channel, and people other than the coffee reviewers), four messages, a call guide with the model's numbers beside each question, a record sheet and tracking table, and a table of which parameters each answer changes. A test keeps its numbers and its question count in step with the model and the packet.
- **The coffee packet was not changed** (the shared helpers were generalised and all its tests pass).
- **What the sellers will be asked about first**, because there is no source for it: the average order value and materials share, how fast a new store gets orders, how much stock a small seller holds and how long materials take, and the returns rate. The Hard budget ($6,500) moves a lot with any of these, so after any change to the ramp, costs, price or stock, re-run `pnpm balance:check` and reset Hard if it fails.
- **The dogfood and recruiting kits now cover both businesses** (which business a session uses; Hard is $6,500 for the store).
- **Not done, needs people:** choose who sends it; recruit three to five sellers (kit above); run the review; decide any model changes **before** the 8 to 10 playtests; then recruit playtesters (`RECRUITING.md` works for either business, with the playtest sessions on the store); gate review.

## Risks

- **A second model doubles the review load.** Every claim that needs an experienced owner now needs two sets of owners. Do not start O8 before the coffee review has shown the process works.
- **Unfounded numbers.** There are no online-store numbers in this repository yet. Until O0 is done, any parameter would be a guess. O0 is first for that reason.
- **Engine drift.** The easy mistake is a change that quietly alters coffee. The regression in O1 guards it, and runs after every package.
- **Wording sprawl.** Shop words appear in 105 content lines and several pages. O4 searches for them by test (a store run must show none), not by reading.
- **Scope.** Salon and restaurant are still wanted later. The engine blocks are named by what they do (`orderCosts`, `inventory`), not by this business, so a restaurant can reuse `inventory` for food waste.

## Decisions made (2026-11-27)

1. **Product: handmade home goods.** Chosen by the owner.
2. **Stock: second slice.** Slice 1 ships without stock; slice 2 (O7) adds it.
3. **The coffee model stays frozen** until its realism review is done (the default below, not yet confirmed in words).

## Decisions that were put to the owner (kept for the record)

1. **What does the store sell?** Default: handmade home goods. Alternatives: apparel (high returns), coffee beans and gear (links to the existing business), or a generic "your product".
2. **Stock in the first version?** Default: no, as slice 2 after slice 1 is playable. Including it from the start delays the first playable store.
3. **Does the coffee model stay frozen until its review is done?** Default: yes.
