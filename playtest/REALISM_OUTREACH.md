# Realism Review: Outreach Kit

Everything needed to recruit and run the realism review (exit criterion A5: 3 to 5 experienced owners, none raising a blocking objection). Nothing here has been sent. Replace every `[bracket]` before use.

**Before sending anything, decide two things as a team** and write them in `GATE_REVIEW.md`: what counts as a **blocking** objection (suggested wording is there), and whether you offer a thank-you (see the placeholder in the messages; use only what your organisation allows).

## Who to ask

3 to 5 people. Aim for a mix, not five of the same:

- at least **two who opened a shop themselves** and remember the first months (the ramp is our biggest doubt);
- at least **one who has run a shop for several years** (for steady-state costs and margins);
- ideally **one who left or closed a shop** (they will say what beginners get wrong about cash);
- different places if you can (a downtown shop and a neighbourhood one), since rent and traffic differ.

Ask people who will be **frank**. A friend who wants to be kind is a worse reviewer than a stranger who says "that's wrong". Say so in the message.

Places to find them (suggestions, not contacts): your own network and your colleagues' networks; owners of cafés you already go to; roasters' and suppliers' sales reps, who know many owners; local small-business advisers or mentoring programmes; a local independent-café or chamber-of-commerce group. Ask each reviewer who else they would suggest.

## How to run it: ask before you show

The packet shows our numbers, and numbers anchor people. For **at least one or two reviewers, do the call first, with no packet**, ask the seven questions from their own memory, and only afterwards send the packet. Compare their unprompted answers with ours. Everyone else can get the packet first.

## Message 1: the ask (email)

> **Subject:** 30 minutes of your coffee shop experience? (a business-learning game)
>
> Hi [Name],
>
> I'm [your name]. [One line about who you are and the project, in your own words.] We are building a simulation that lets people practise running a business before they risk real money. We are starting with a coffee shop.
>
> Before beginners see it, I want to be sure it doesn't teach them anything untrue about how a shop really behaves. I'd value your view because you [have run / opened a coffee shop / ...].
>
> **What I'm asking:** about 30 to 40 minutes. Either I send you a short document (about 20 minutes to read) and you answer seven questions by email, or we have a 30-minute call and I ask them and take notes. They are mostly rough numbers from your own experience: how many customers a day in your first week and in your third month, how long it took to cover your costs, what you pay baristas, what a typical customer spends, and whether our numbers look off.
>
> You don't need to check any maths and nothing has to be exact. "Too high" or "about right" is a perfectly useful answer. Please be blunt: telling us where it is wrong is the whole point.
>
> **What happens with your answers:** they are used only to adjust the game. I won't share your name or your shop's name, and if I quote you it will be anonymous. You can skip any question. [Thank-you: say here what you are offering, or delete this line.]
>
> If you are up for it, tell me which you prefer (document or call) and I'll send it or suggest times. Happy to answer any questions first.
>
> Thank you,
> [Your name]
> [How to reach you]

## Message 2: the short version (message or DM)

> Hi [Name], I'm [your name] working on a coffee-shop business simulation for beginners. Could I ask for 30 minutes of your experience (a call, or a short document you reply to) to check our numbers aren't unrealistic? It's mostly rough figures from your first months and what you pay. Anonymous, and blunt answers welcome. Interested?

## Message 3: a nudge, four or five days later

> Hi [Name], a quick follow-up on my note about the coffee-shop simulation. No pressure at all. If a call is easier than reading anything, 20 minutes is enough for the three questions that matter most (your first weeks, how long to cover costs, and what you pay staff). Either way, thank you for considering it.

## Message 4: after they reply with the document or a call

> Thank you, [Name]. This is very useful. [One specific thing you learned, to show it was read.] I'll let you know what we change because of it. If anyone you know opened a shop recently, I'd be glad of an introduction.

## What to send

Send `REALISM_PACKET.md` as a **PDF or a shared document**, not a Markdown file: most owners cannot open one. The packet is about 200 lines. The first section, "The questions we most need answered", is all that is needed from someone short of time; tell them they can stop after it. A document version was made on 2026-11-26 in Claude Docs (title "Realism Review: Coffee Shop Simulation"; export it to Word or PDF from the document's name menu). **It is a copy of the packet, not generated**: if the model or the goal changes, run `pnpm playtest:packet` and rebuild the document before sending, or reviewers will see out-of-date numbers. Its byline shows the author's name; remove it first if you would rather not send that.

## Call guide (30 minutes)

Do not defend the model. If something is called wrong, ask "what would you expect instead?" and write the number down.

| Time   | What                                                                                                                                                  |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3 min  | Thank them. Say what the game is. Ask permission to take notes (and to record audio only if they agree). Remind them they can skip anything and are anonymous. |
| 20 min | The seven questions from the packet, in order. Ask each **before** showing our number if you can. Write down their figure, then ours, then their reaction. |
| 5 min  | "What is the one thing here that would most mislead a beginner?" and "What common thing in a coffee shop is missing?"                                 |
| 2 min  | "Who else should I ask?" Thank them, say what happens next.                                                                                           |

The seven questions (the numbers in brackets are what the model currently uses; read them out only after their answer):

1. In your first week, and again in your third month, about how many customers a day? (model: about 6 to 12 a day in week 1, about 60 to 120 by week 12, depending on place)
2. How long until your sales covered your costs, and when did you first make a profit? (model: between about a quarter and a half of break-even sales after 12 weeks, depending on place)
3. What do other fixed costs come to each month, beyond payroll, rent, marketing and ingredients? (model: $3,250 a month, plus $150 a week of marketing)
4. What do you pay baristas, and where? (model: $20.50 an hour plus 10% payroll costs)
5. What does a typical customer spend in total, including food? (model: $5 a visit, 32% of it ingredients)
6. Is "bring sales up to 80% of break-even in the first three months" a fair target for a shop doing reasonably well? (model: that is the goal players see)
7. What would mislead a beginner?

## Record sheet (one per reviewer)

Reviewer: `R1` (never a name)   Date: ______   How: packet only / call first / both   Notes taken by: ______

| #   | Their answer, in their words and numbers | Model | Gap (too high / about right / too low) | Blocking, Worth fixing, or Fine |
| --- | ---------------------------------------- | ----- | -------------------------------------- | ------------------------------- |
| 1   |                                          |       |                                        |                                 |
| 2   |                                          |       |                                        |                                 |
| 3   |                                          |       |                                        |                                 |
| 4   |                                          |       |                                        |                                 |
| 5   |                                          |       |                                        |                                 |
| 6   |                                          |       |                                        |                                 |
| 7   |                                          |       |                                        |                                 |

Events (the packet's events section): any event they called unrealistic, with their reason: ______________________

Would they trust the game to teach a beginner how a business behaves? yes / with changes / no. Why: ______________________

Quotes we may use (anonymous): ______________________

## Tracking

| Reviewer | How we know them (no names here) | Type (opened a shop / long-running / closed one) | Sent | Replied | Format | Blocking issues | Done |
| -------- | -------------------------------- | ------------------------------------------------- | ---- | ------- | ------ | --------------- | ---- |
| R1       |                                  |                                                   |      |         |        |                 |      |
| R2       |                                  |                                                   |      |         |        |                 |      |
| R3       |                                  |                                                   |      |         |        |                 |      |
| R4       |                                  |                                                   |      |         |        |                 |      |
| R5       |                                  |                                                   |      |         |        |                 |      |

## What each answer changes

| Question          | Parameters it informs (in `packages/content/src/params.ts` unless noted)                         | If the reviewers say it is off                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| 1 First weeks     | `start.awareness`, `demand.womRate`, `demand.marketingAwarenessGain`                              | Reshape the ramp: higher start, slower climb. See `playtest/BENCHMARKS.md` option B.            |
| 2 Time to break even | the same, and the run length                                                                  | Lengthen the run (Stage 1 plans 52 weeks) so break-even lands where real shops reach it.        |
| 3 Other fixed costs | `start.otherFixed`, `otherFixedLines` (six named lines that must add up to it), `start.marketing` | Change them, then re-run the balance tools (Hard's difficulty depends on them). Only utilities, insurance and till/internet have a published range; "everything else" is the least supported line. |
| Costs, card fees  | `cardFees.rate`, `cardFees.fixed`                                                                 | Set them from what the owner pays (the model uses 2.6% plus 15 cents on every sale, treating all sales as card sales; ask what share is cash). Re-run the bands. |
| How a week works, 3 (serving rate) | `capacity.customersPerStaffHour` (16 since 2026-11-30; it was 14)                | It is a design adjustment made to offset the card fee, not a sourced number: if owners say how many drinks a barista makes an hour, set it from that and re-tune. |
| 4 Wages           | `start.wage`, `finance.payrollTaxRate`                                                            | Change them (the base wage is currently at the 90th percentile of the closest US wage group).   |
| 5 Spend per visit | `start.price`, `start.ingredientCost`                                                             | Raise the price and keep the cost share, which changes every money figure players see.          |
| 6 The goal        | `GOAL_COST_COVERAGE` in `packages/content/src/goal.ts`                                            | Change the number; nothing else depends on it.                                                  |

Suggested rule, for the team to confirm before the reviews: change a number when **two or more reviewers independently say it is off by more than about a quarter**, and treat one reviewer's disagreement as a question to put to the others. Any change to the ramp, costs or price changes what players see and what the balance bands allow, so make it **before** the 8 to 10 playtests. After a change: `pnpm --filter @groundup/balance balance:profit --summary --oracle`, `pnpm balance:check`, `pnpm playtest:packet`, then `pnpm check`.

## Privacy

Reviewers are identified only as R1, R2 and so on. Do not write their name or their shop's name in the record sheet, the tracking table or any file in this repository. Keep who they are in your own contacts, not here. Financial figures they give you are rough ranges for tuning a game; do not pass them on.
