# Dogfood Log (M7)

What was found by playing the real app before putting it in front of participants. Keep adding to this as the team plays. Each person should play three full runs and add a row per finding.

## Pass 1: Claude, in the in-app browser (not a human)

Three full runs through the real screens (setup, Home, Today, event, decide, result, end), plus the export page and a route-by-route accessibility scan. This does **not** replace the team's own three runs each: it cannot judge whether the game is fun or whether the words feel natural.

| Run | Setup                                  | Play                                               | Ended                                                                  |
| --- | -------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------- |
| 1   | Residential, Normal ($50,000)          | Second option every time, predictions on            | Finished 12 weeks, cash $30,436, "not yet profitable"                  |
| 2   | Downtown, Hard ($25,000)               | First option every time                            | Out of cash in week 7, after accepting the catering order in full      |
| 3   | University, Easy ($100,000)            | Never decided: every event timed out to its default | Finished 12 weeks, cash $78,300; "Time ran out, so ... went ahead" shown each time |

No run hit a dead end, and the end states, time-out defaults and the bankrupt screen all read correctly.

### Fixed

| Finding                                                                                                                          | Fix                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Week 1 Home said "Make your first decisions", but nothing is waiting for a decision in week 1                                    | Now says to finish the week, and that decisions appear under Today                      |
| "Customers per day: 0" on the "Here is your business" screen looked like a bug                                                   | Now "Customers: None yet, you open next"                                                |
| The page title never changed and keyboard focus stayed on the page's top after every screen change, so a screen reader announced nothing | Title follows the page heading; focus moves to the main region on a route change (tested) |

### Not fixed: needs a decision or real participants

| Finding                                                                                                                                                                                     | Why it matters                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| **No one is profitable by week 12.** Runs 1 and 3 ended at a monthly loss of about $3,400 and $1,400. The balance report shows the same for all five bot styles at Normal (cash from $50,000 to about $32,000). | The goal was "build toward $10,000 a month" (now $2,000: see `PROFIT_ANALYSIS.md`). Watch whether participants read this as failing; the end screen says there is no grade. Ask in the realism review whether a first quarter like this is believable. |
| **The catering lesson only works on the Hard budget.** At Normal and Easy, accepting the order in full is the best choice in 100% of seeds and nothing goes wrong (run 1 and 3 never felt a cash squeeze). On Hard, run 2 ran out of cash in week 7. | Teach-back question 2 ("profitable and still out of cash") rests on this. **Decided: all playtesters start on Hard** (see `README.md`). Normal and Easy are untested by people.            |
| Week 1 ("Opening week") has 45 to 89 customers, so it always loses about $3,300 to $3,800                                                                                              | A first impression of a loss. The result screen explains it ("Opening week"), but confirm with first-time players.   |

### Pass 1b: break-it checks (Claude, in the browser)

Hard budget run, Residential, to week 3 with a decision staged.

| Check                                                                                            | Result                                                                  |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Reload mid-week with a decision staged                                                           | Back on Today with the choice intact                                    |
| Deep link to a decision that does not exist (`#/event/...`, `#/decide/...`)                      | "This decision is no longer open", with a way back; no crash            |
| Deep link to a live decision, to the result screen                                               | Opens correctly                                                         |
| Phone width (375px), nine screens                                                                | No sideways scrolling; decision options readable, bottom navigation visible |
| Small buttons (Change, Take back, Skip) are 32px tall                                            | By design: the design system gives them an invisible 44px hit area       |
| Inline "Export this session" link on the landing page is 17px tall                               | Text link inside a sentence, so allowed; facilitators use a laptop        |
| Phone width (375px, and 320px for the main screens), the screens added later: Insights with a finding and an opened chart table, debrief, end, export, "How is this calculated?", the online store's Home, event and decision with Predict | No sideways scrolling or clipped text, nothing hidden behind the bottom navigation, every standalone control at least 44px. Found and fixed (below) |
| Keyboard only, in a browser: Home, the health explanation, Insights (charts and table toggles), a week from Today to the result, an event, a decision with Predict, Confirm, and the skip link | Every step reachable and operable; a visible focus ring on every control; focus moves in and back out of the sheet; Escape closes it; the skip link leaves the address alone. Found and fixed (below): the chart did not speak |

Minor, now fixed: a screen reader user pressing the arrow keys on an Insights chart heard nothing. The figure above the chart changed (so sighted keyboard users were fine), but it was not in a live region, and the chart's own label promises "use the left and right arrow keys to read each week". Each chart now has a status region that the arrow, Home and End keys fill with the same words as the figure ("$360 in week 2", "$360 in week 3 (latest)"), is empty on load and when a mouse passes over, and is cleared when focus leaves. Tested, and each part checked by removing it.

Minor, now fixed: three controls added with Insights and the health explanation were below the 44px baseline at phone width, and the 44px test did not list them: the six "Show … as a table" toggles on Insights (24px; they are the text alternative to every chart), "How is this calculated?" on Home (20px) and "See the five areas and how this is worked out" on Insights (17px). A standalone link or link-style button now has a 44px hit area (`.gu-hit`), the toggles have a 44px row, and the 44px test lists them. The comment on `.gu-linkish` had claimed a 44px hit area it did not have. Links inside a sentence stay inline, as before.

Minor, now fixed: every decision screen had the same title ("What do you want to do?"). It is now "Decide: <event name>", so the tab and a screen reader say which decision it is (tested).

## Still to do by people

- [ ] Each team member: three full runs on different locations and budgets. Try to break it: go back, reload mid-week, use the keyboard only, use a phone, use a screen reader (VoiceOver or NVDA).
- [ ] At least one person who has never seen the product plays alone with no help (a first-time-user check, not yet done).
- [ ] Add every finding above as a row, with a fix or a reason it was left.

## Screen reader pass (not yet done)

Automated checks pass (axe in every route test), every control has a name, there is one main heading per screen, and page changes now update the title and focus. A person using VoiceOver or NVDA still needs to go through: setup, one event and decision, the result screen's bars and the end screen. Record what they could not understand.
