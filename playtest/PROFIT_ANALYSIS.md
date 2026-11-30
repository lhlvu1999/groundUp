# Profit Analysis: Can a Player Turn a Profit in 12 Weeks?

> **Dated note, 2026-11-30:** the numbers below were measured on the first release of the coffee rules, before card fees and the change from 14 to 16 customers per staff hour (see "Money detail" in `STAGE0_PLAN.md`). A customer now adds $3.10, not $3.38 ($5.00 less $1.62 ingredients and 28 cents of card fees). The conclusion stands; `pnpm --filter @groundup/balance balance:profit` gives the current figures.

Question: in every run so far (mine, the synthetic testers', the balance bots') the business is still losing money at week 12, and the goal on screen is "$10,000 a month in profit". Is that a problem with how people play, or with the model?

**Answer: the model.** Even a player who knows the luck in advance and tries every option of every decision never gets near the goal. Decisions cannot fix it.

Reproduce with `pnpm --filter @groundup/balance balance:profit --seeds 12 --oracle --summary` (add `--set start.awareness=12` to try a changed parameter; nothing is saved). The tables below were measured against profit goals, before the goal became a share of break-even sales; the tool now reports that measure.

> **Correction after the benchmark search (`BENCHMARKS.md`):** the sources say a real new café takes 6 to 18 months to break even, so "nobody is profitable at week 12" is realistic. The idea below of speeding up the ramp so players profit by week 12 would make the model *less* realistic. The better options are in `BENCHMARKS.md`.

## What the numbers say (current model, 12 games per location, 3 locations)

| Player                                     | Profitable in week 12 | Median profit in week 12 | Reaches $10,000 a month | Reaches $2,000 a month | Out of cash |
| ------------------------------------------ | --------------------- | ------------------------ | ----------------------- | ---------------------- | ----------- |
| Typical bot (five styles), Normal budget   | 3%                    | -$1,166 a week           | 0%                      | 0%                     | 0%          |
| Typical bot, Hard budget                   | 2%                    | -$1,340 a week           | 0%                      | 0%                     | 53%         |
| **Best possible play** (hindsight), Normal | 33%                   | -$491 a week             | **0%**                  | 19%                    | 0%          |
| Best possible play, Hard                   | 33%                   | -$536 a week             | 0%                      | 8%                     | 33%         |

"Best possible play" tries every option of every decision on a copy of the game and keeps the best. It knows the luck, so no real player can beat it. On average across locations its median week-12 result is still a loss.

## Why

1. **The goal is out of reach in this shop.** A customer adds $3.38 ($5.00 less $1.62 ingredients). Fixed costs are about $3,400 a week (Residential: labour $2,030, rent $508, other fixed $750, marketing $150), so break-even is about 1,000 customers a week. $10,000 a month is $2,308 a week of profit, which needs about 1,700 customers a week. Three staff can serve at most about 1,260 a week (Downtown, 880 Residential). Hiring would be needed, and there is no way to do that outside the events.
2. **It would not be realistic anyway.** At 1,500 customers a week, revenue is about $32,500 a month, so $10,000 of profit is a 31% margin. Independent cafés are commonly quoted at single digits to low teens, which here is roughly $2,000 to $3,500 a month. (That range is from general knowledge, not checked in this project: the realism review should confirm it.)
3. **The ramp uses the whole run.** The game starts with 4% awareness, so week 1 serves 45 customers (six a day) against $3,400 of costs. Customers reach about 1,000 a week only by week 12. The first profitable week is about week 10 for a typical bot, so most of the 12 weeks is a loss by construction.

## Things that could be changed, and what each does

Same seeds, goal $2,000 a month, current model first:

| Change                                | Typical bot, Normal: profitable in wk 12 / first profit week / wk-12 profit | Typical bot, Hard: out of cash | Best play, Normal: profitable / reaches goal / wk-12 profit |
| ------------------------------------- | --------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------- |
| None                                  | 3% / week 10 / -$1,166                                                      | 53%                            | 33% / 19% / -$491                                           |
| Starting awareness 4 to 12            | 2% / week 9 / -$918                                                         | 13%                            | 47% / 28% / -$40                                            |
| Other fixed costs $750 to $500 a week | 11% / week 8 / -$916                                                        | 31%                            | 39% / 31% / -$241                                           |
| Both                                  | 10% / week 8 / -$668                                                        | 3%                             | 47% / 39% / +$210                                           |

Changing the ramp or the fixed costs has two side effects: it removes most of what makes the Hard budget hard (so "Hard" would need a smaller budget or another change), and it breaks the balance bands that were tuned in M3. It also changes the realism packet, the events' money sizes (tuned against the current economy) and every number playtesters would see.

## Recommendation

**Status: superseded.** Step 1 was done (goal $2,000 a month), then replaced by a first-quarter progress goal after the benchmark search (`BENCHMARKS.md`, option A): "bring sales up to 80% of break-even". Steps 2 and 3 are still open and wait for the realism review.

1. **Now, safe whatever else is decided: change the goal** from $10,000 a month to about $2,000 a month ("a first steady profit"), in the Home goal card, the setup summary, the end screen and the copy that explains it. It is realistic, it is reachable by good play, and it touches no model numbers, so nothing already measured is invalidated.
2. **Before the 8 to 10 playtests, run the realism review** (the packet is ready: `REALISM_PACKET.md`) and ask the experienced owners three specific questions: is 45 customers in the first week believable, how long does a new café take to break even, and are $750 a week of "other fixed costs" too high. Their answers decide whether to change the ramp and fixed costs (last two rows above). If the model changes, do it **before** the playtests: changing it afterwards throws their results away.
3. If you want players to see profit before week 12 without waiting for the review, the "both" row does that (typical players break even around week 8) but needs the Hard budget and the bands re-tuned first.

## What this does not settle

- The numbers come from five crude bots and a hindsight search, not from people. A real novice may do better or worse.
- The $2,000 figure and the 31% margin comparison are not sourced. Treat them as the questions to put to the realism reviewers, not as facts.
- Lengthening the run (Stage 1 plans 52 weeks) would also let the ramp finish; it was not tested here because it changes session length.
