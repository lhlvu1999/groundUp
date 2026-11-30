# Team Dogfood Checklist (M7)

For the people building the product, before it goes in front of participants. The first pass (done by Claude, three runs, break-it checks, a route-by-route accessibility scan) and its findings are in `DOGFOOD.md`. This is what is still **for people**, because a person can tell what is confusing, slow, unfair or dull, and a script cannot.

**Which business:** every part below applies to both the coffee shop and the online store. The coffee shop is the one being tested with people first; do the online store too once its realism review (`REALISM_OUTREACH_ONLINE_STORE.md`) is done or while it runs, because a model change after playtests throws their results away. Where a step names a place or a budget, the store's equivalents are in brackets.

Each person: about 90 minutes in all. Add every finding to the table in `DOGFOOD.md`: where, what, how bad (blocks / confusing / polish), and a fix or the reason it was left.

Start the app with `pnpm playtest:serve` and open `http://localhost:4173/`. (A laptop that has not run it before needs "One-time setup" in `README.md` first.) That is the build participants will get: no upload address, and the same log as a real session. (`pnpm dev` also works, but if you have an `apps/web/.env.local` it will offer "Share this run", which participants will not see.)

## 1. Three full runs each (about 15 minutes each)

Play different starts so the whole game is covered. **Do not read the specs first**: play it as a stranger would, and write down what you did not understand.

- [ ] **Run 1: Hard budget, Downtown** (store: Hard, your own website). (The start playtesters will use. About half of beginners run out of cash here; in the store about two thirds do, and a quarter of beginners even on Normal, because stock ties up cash. Note whether you understood why.) Note the moment you first felt in trouble and whether you knew why.
- [ ] **Run 2: Normal budget, any place** (store: any channel). Try to do well. Did the goal ("bring sales up to 80% of break-even") make sense by the end?
- [ ] **Run 3: your choice.** Either play as carelessly as you can, or try to break something: press Back, reload mid-week, change your mind, decide later on everything.

For every run, write down:

- [ ] Where you hesitated or re-read something.
- [ ] Any word you did not understand (especially "profit", "cash", "break-even", "health").
- [ ] Whether you tapped Predict, and if not, why.
- [ ] Whether "Why it happened" told you something you could repeat to someone else.
- [ ] Whether you wanted to keep playing at the end.

## 2. Break it on purpose (20 minutes)

- [ ] Keyboard only: set up, play one week and reach the result screen without the mouse. Is the focus ever lost?
- [ ] A phone, or the browser at phone width: all of the above. Anything cut off, tiny or unreachable?
- [ ] Reload on every screen. Do you land somewhere sensible?
- [ ] Open the app in a second tab mid-run. What happens when both are used?
- [ ] Browser Back and Forward through a whole week.
- [ ] Private window: does it warn you that progress will be lost?
- [ ] Clear site data mid-run: what do you see?
- [ ] Zoom the page to 200% and set the browser to a large text size.

## 3. One person who has never seen it (30 minutes, alone, no help)

This is the **first-time-user check**, not yet done. Pick someone who is not on the team and has not heard the pitch.

- [ ] Give them only the web address and "try this out". No explanation, no hints, no "it's a business game".
- [ ] Watch without speaking. Write down every pause over five seconds and what they were looking at.
- [ ] If they are stuck for a full minute, ask "what are you looking for?" and write the answer down. Do not help beyond that.
- [ ] Afterwards ask: what is this? what happened to your business? what would you do differently?
- [ ] Record whether they could say, in their own words, why their cash went where it did.

## 4. Screen reader pass (30 minutes)

Not yet done with real software. Automated checks pass, but only a screen reader shows what a person actually hears. Use VoiceOver (Safari, `Cmd+F5`) on a Mac, or NVDA (Firefox or Chrome) on Windows. Close your eyes or turn the screen off if you can.

- [ ] Open the landing page. Is it clear what the page is and what to press?
- [ ] Set up a business. Do you hear the step, the question and the choices? Are the "Hard / Normal / Easy" cards read with their meaning, not just a name?
- [ ] On the setup summary, is the goal read in a way that makes sense?
- [ ] Play to the first event. Is the event, its headline and its "if you do nothing" estimate clear?
- [ ] Make a decision, including the Predict step. Can you pick, change and confirm without the mouse?
- [ ] On the result screen, do the cause bars make sense when read out (a bar is only a picture)? Is the number and what it means read together?
- [ ] On Home, is the goal progress (a bar) read with its words ("Sales are at 21% of break-even")?
- [ ] After each screen change, does the reader announce the new page? (The page title and focus now change; check it is audible and not repeated.)
- [ ] The end screen and the export page.

Record what you could not understand, with the screen and the words that were read.

## 5. Insights, the health explanation and the debrief (20 minutes)

Built after the first dogfood pass, and not yet tried by a person. Use a run you are already playing (the Hard budget shows the most). Do not read `STAGE0_PLAN.md` for what the findings mean first: judge them as a stranger.

- [ ] Open **Insights** at week 3, week 6 and the end. For each finding on the page, say out loud what it is telling you. Is it true? Check it against Home and Today.
- [ ] The **cash finding** ("Cash could run short") should show for most Hard runs from week 3 and for few Easy ones. Does it read as help or as an alarm? Did it change what you did?
- [ ] Is there any finding that **tells you what to do** rather than what it saw ("you should ...")? Write the exact words.
- [ ] Find a finding that shows in **almost every run you play**. A finding that is always there tells nobody anything: note which and when.
- [ ] Words: "runway", "priority", "estimate", "how sure we are", "profit before one-off costs". Which did you not understand?
- [ ] Read one chart **by keyboard** (Tab to it, then the arrow keys, Home and End) and open its **table**. Is the table the same story as the chart?
- [ ] Open **How is this calculated?** on Home. After reading it, can you say in one sentence what makes the health score go up and what makes it go down?
- [ ] At the end of a run, open the **Debrief**. Does "what else could have happened" show you something you had not noticed? Does it ever say which choice was best? (It must not.)
- [ ] **Export** the run (`#/export`) and run `pnpm playtest:summary` on it. Do the "Screens opened" and "Findings" lines match what you actually did and saw?

## When it is done

- [ ] Every finding is in `DOGFOOD.md` with a fix or a reason.
- [ ] Anything that blocks a first-time player or a screen-reader user is fixed (not just logged) before the first playtest.
- [ ] `pnpm check` and `pnpm testers` still pass after the fixes.
- [ ] Tick the dogfood item in `STAGE0_PLAN.md` M7.
