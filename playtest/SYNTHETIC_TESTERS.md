# Synthetic Testers

Twelve kinds of simulated first-time player that play the **real app**, on **either business** (the coffee shop or the online store),, screen by screen, in a test browser (jsdom). They use the same buttons, links and storage a person does, and read only what is on the screen. None of them knows anything about business or about the game, so none of them is "good": they choose by habit, by luck, or not at all.

They exist because one person cannot try every path. They are cheap (165 runs take about a minute), repeatable (the same seed plays the same run), and never get bored.

## Who they are

| Tester           | Habit                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| `clicker`        | Random option every time, never predicts                                                       |
| `first_choice`   | Always the first option listed, and the first location and budget on the setup screens          |
| `last_choice`    | Always the last option listed, predicts every time                                             |
| `procrastinator` | Puts every decision off, so each one runs out and goes ahead on its default                    |
| `ignorer`        | Never opens an event, just keeps finishing the week                                            |
| `second_guesser` | Chooses, takes it back, chooses something else, wanders to other screens and comes back        |
| `explorer`       | Taps every Explain and Show all, predicts every time. Also runs the accessibility checker      |
| `reloader`       | Closes the tab and comes back over and over, mid-week and mid-decision                         |
| `odd_name`       | Types markup as the business name                                                              |
| `rushed`         | Presses Confirm with no name, then only spaces, then gives up and takes a suggestion           |
| `long_name`      | Types a very long business name (must be told it is too long, then recover)                    |
| `rewinder`       | Reaches the end, goes back to a random earlier week, plays on, and does it once more           |

Location (or sales channel) and budget are random unless the tester is `first_choice` or `ignorer` (always the first of each, which is the first place on the Hard budget, the toughest start). Each business is played separately: the same eleven habits, with that business's screens, words and places.

## Running them

```bash
pnpm test                                   # includes one run of each tester on each business; fails on any problem
pnpm testers                                # 165 runs and a report
TESTERS=500 pnpm testers                    # more
TESTERS=330 TESTERS_OUT=/tmp/synthetic pnpm testers   # also write each run as an export file
TESTERS_BUSINESS=online_store pnpm testers  # only one business (coffee_shop or online_store); default plays both, alternating by round
TESTERS_STRICT=1 TESTERS=330 pnpm testers   # fail if any run has a problem
```

Every run is replayable: the same tester and seed make the same choices and the same game.

## What they check on every screen

- the page does not show `NaN`, `undefined`, `null`, `Infinity`, `[object ...]`, an unfilled template or a misplaced minus sign;
- there is exactly one main heading;
- no word from the **other** business appears (a "cup" or "minutes" in an online store, "shipping" or "marketplace" in a coffee shop), on any screen except the first setup step, which shows both side by side;
- the Predict step has the question the business's own screens promise ("Orders" for a store, "Customers" for a café), so a label that falls back to the other business is a finding, not a silent skip;
- the finished run is the business the tester asked for;
- typed markup never becomes a real element;
- an empty name, a name of only spaces, and a name over 40 characters are explained, not accepted;
- nothing logs a console error or warning;
- the run can always move forward, and reaches the end screen (stuck is reported after six identical tries);
- the finished run exports correctly (weeks match);
- `explorer` runs the accessibility checker on up to 14 distinct screens;
- the curious testers and the `rewinder` open the debrief from the end screen and it is checked like any other screen.

A check that cannot fail is worthless, so each was tried against a deliberately broken screen. That caught a real gap in the first version of the testers: they glued neighbouring elements' text together, so `Customersundefined` slipped past a word check.

## Using the runs as data

```bash
DATABASE_URL=postgres://groundup:groundup-dev@localhost:5433/groundup pnpm db:import /tmp/synthetic --source synthetic
DATABASE_URL=... pnpm db:analytics --source synthetic
```

Synthetic runs go in with source `synthetic`. **A report with no `--source` never includes them**, so they cannot be mistaken for evidence from real people. They also pass through the server's schema and replay check, which makes them a test of the whole path from screen to database.

## What they can and cannot tell you

They **can** find: crashes, dead ends, screens that show nonsense, broken recovery after a reload or a changed mind, input handling, accessibility rule violations, and how the game treats someone who makes no real decisions.

They **cannot** tell you whether the game is clear, fun, believable, or teaches anything. They do not read, do not understand and do not get confused. Their prediction accuracy and "time at the screen" mean nothing. A clean run from them is not a pass for A1, A2 or A5; those need people.

## What the first online-store batch found (O6)

330 store runs through the real screens (and 330 coffee runs alongside them) found **no screen problems**. The finding was in the numbers: at a $5,000 Hard budget the store's beginner-like testers ran out of cash in **74%** of Hard runs, against **59%** for the coffee shop, although the scripted bots (O3) failed only 40% of the time, inside the band. Bots and beginners differ more in the store, because the store punishes spending without a plan more sharply. Hard became **$5,250**: bots failed 34% (band 25% to 60%) and the testers 52%, close to the coffee shop. (O7 later changed it again, to **$6,500**, because holding stock ties up cash: bots 36%, testers 70% of Hard runs, 7% of Normal runs. The store with stock is a harder game for a beginner than the coffee shop; see `ONLINE_STORE_PLAN.md`.) The store is very sensitive to this one number ($5,500 puts the bots at 27%, $6,000 at 13%), so it is the first thing to revisit after the online-seller review.

All 330 store runs were also loaded into the real Postgres through the server's replay check (`pnpm db:import --source synthetic`): 330 stored, 0 failed, all verified.
