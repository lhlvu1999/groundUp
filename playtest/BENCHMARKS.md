# Coffee Shop Benchmarks vs the Model

Searched the web for how real coffee shops are run and what their numbers look like, to check the simulation against. **Read this first:** the figures below come from search-result summaries, not from reading each page, and most sources are vendor blogs (POS, planning-software and coffee-supply companies) with no stated method. Only the wage and Australian tax-office figures are official. Treat this as a starting list of questions for the realism reviewers, not as calibration data. Nothing in the model has been changed because of it.

## What the sources say

| Topic                         | What was found                                                                                                                                                                        | Source quality                                                                                      |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Net profit margin             | Anywhere from about 2.5% to 25%. Most guides say 5% to 15% for a typical independent shop. BizBuySell's US data: 7% (2020), 9% (2021).                                                | Mixed: one data set, many blogs. Definitions of "profit" differ (before or after owner pay and tax) |
| Time to break even            | Typically 6 to 18 months (other guides: 8 to 24). A restaurant guide gives cafés 6 to 10 months. Some say 6 months to several years.                                                  | Vendor blogs and calculators                                                                        |
| Shape of the first months     | One restaurant planning guide assumes months 1 to 3 run at 40% to 60% of break-even revenue and says to worry if still under 70% at month 6.                                          | One guide, for restaurants, not coffee shops                                                        |
| Cash reserve                  | 3 to 6 months of operating costs (some say 4 to 6). Under-capitalisation named as a leading cause of café failure.                                                                    | Vendor blogs                                                                                        |
| Cost of goods                 | Food and drink cost about 30% to 35% of sales. Australian Tax Office: cost of sales 34% to 42% of turnover for shops under A$250,000, 33% to 38% above A$600,000.                     | Blogs, plus one official source (different country, broader definition)                             |
| Labour                        | About 20% to 32% of revenue; one guide says 35% to 40% is what separates shops below 15% net from those above.                                                                        | Vendor blogs                                                                                        |
| Rent                          | Guideline: no more than about 15% of sales.                                                                                                                                           | Vendor blogs                                                                                        |
| Customers and ticket          | Small independent: roughly 100 to 300 customers a day, average ticket about $6 to $10 (range quoted $5 to $11).                                                                       | Mostly one vendor's blogs; weak                                                                     |
| Barista wage                  | BLS has no barista series; the closest group (counter workers) has a US median of $15.00 an hour, 10th to 90th percentile $10.98 to $20.51, excluding tips. California median $20.33. | Official (via O\*NET)                                                                               |
| Month-by-month sales maturity | **Not found.** No reliable ramp curve for a new shop turned up.                                                                                                                       | Franchise disclosure documents (Item 19) may have it                                                |

## How the model compares

Model figures are for the default coffee shop (price $5.00, ingredient cost $1.62, three staff, Normal budget) from `packages/content/src/params.ts` and the balance tools.

| Item                                     | Model                                                                                              | Benchmarks                               | Verdict                                                               |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------- | ---------------------------------------- | --------------------------------------------------------------------- |
| Cost of goods                            | 32% of price                                                                                       | 30% to 35% (ATO higher, broader)         | In range                                                              |
| Margin when mature                       | About 13% at the 3-person capacity limit, about 22% at 1,500 customers a week                      | 5% to 15% typical                        | Plausible; upper end at high volume                                   |
| Goal: $2,000 a month                     | About 7% of revenue if revenue is about $6,500 a week                                              | 5% to 15%                                | Fits a typical margin                                                 |
| Cash by budget                           | Hard $25,000 is about 1.7 months of fixed costs; Normal $50,000 about 3.4; Easy $100,000 about 6.7 | Reserve 3 to 6 months                    | Matches: Hard is the "under-capitalised" start the sources warn about |
| Barista wage                             | $20.50 an hour before 10% payroll costs ($22.55 loaded)                                            | US median $15.00; 90th percentile $20.51 | **High**: the base wage is the 90th percentile                        |
| Labour share of revenue                  | About 40% at week 12 (volume still low), about 32% at capacity                                     | 20% to 32%                               | High early, fine at maturity; driven by the wage                      |
| Rent share of revenue                    | Residential about 10% of a $5,000 week; Downtown about 24%                                         | Up to about 15%                          | Downtown looks high unless its higher volume has arrived              |
| Average ticket                           | $5.00                                                                                              | $6 to $10                                | At or below the low end (drinks only?). Worth a reviewer's view       |
| Customers a day                          | 80 to 125 by week 12 for a player who decides nothing; the 3-person limit is about 125 to 180      | 100 to 300 for a small independent       | Low end; plausible for a young shop                                   |
| Time to break even                       | About 10 weeks (2 to 3 months)                                                                     | 6 to 18 months                           | **Much faster than every source**                                     |
| First months, as % of break-even revenue | Month 1: 8% to 15%. Month 2: 26% to 49%. Month 3: 47% to 74%                                       | Months 1 to 3: 40% to 60% (one guide)    | Month 1 far too low; month 3 in range                                 |

## What this means

1. **Much of the economics is believable.** Ingredient cost, mature margins, and the three budgets (Hard really is under-capitalised) line up with what the sources say.
2. **The wage is high.** The base wage sits at the 90th percentile. Lowering it to about $16 to $17 would cut the weekly labour bill by roughly $300 to $400, enough to matter. (A café barista may earn above the counter-worker median, so this is a question for reviewers, not a settled number.)
3. **The shape of the curve is off in both directions.** Week 1 is far too low (6 customers a day against a break-even of about 140) and the climb to break-even is far too fast (10 weeks against 6 to 18 months). It is the whole real ramp squeezed into one quarter, started from near zero.
4. **This changes my earlier advice.** `PROFIT_ANALYSIS.md` suggested speeding up the ramp so players see a profit by week 12. The benchmarks say a real new café is **not** profitable after 12 weeks, so "nobody is profitable at week 12" is realistic. Speeding the ramp up would make the model less realistic, not more.

## Options

**Decision: A was chosen.** The 12 weeks are a first quarter and the goal is "bring sales up to 80% of break-even" (`GOAL_COST_COVERAGE`). The model's economics are unchanged; B and C remain open and the realism review still decides whether to fix the curve's shape.

| Option                                                                                                                                                                   | Effect                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| **A. Keep the model's economics; reframe the 12 weeks as "your first quarter"** with a progress goal (for example "bring sales up to X% of what you need to break even") | Honest to the benchmarks; players still see progress; needs new goal copy and a new measure on Home and the end screen   |
| **B. Fix the curve's shape:** start higher (month 1 at about 40% of break-even), climb slower so break-even lands around month 6 to 9, lower the wage                    | Most realistic; but break-even then falls after week 12, so combine with a longer run (26 or 52 weeks, as Stage 1 plans) |
| **C. Change nothing until the realism review** (recommended order: owners first)                                                                                         | No wasted work; the reviewers answer the open questions (ticket size, ramp, break-even time, fixed costs)                |

Both A and B alter what playtesters see, so decide **before** the 8 to 10 playtests.

## Card fees and the parts of fixed costs (added 2026-11-30)

Searched for the money detail added to the model (card fees, and the named lines of "other fixed costs"). Same warning as above: search summaries of vendor and financial-model sites, so questions for the reviewers, not calibration.

| Item | Model | Sources | Verdict |
| --- | --- | --- | --- |
| Card fee | 2.6% of the sale plus 15 cents on every sale (28 cents, 5.6%, on a $5 drink) | Square in person: 2.6% plus 15 cents (2.5% and 2.4% on its paid tiers). Stripe Terminal: 2.7% plus 5 cents (sources disagree: 5 or 10). Toast: 2.49% to 3.09% plus 15 cents | Matches Square, the usual small-café baseline. Treats every sale as a card sale, which overstates it for a shop with cash customers (no source found for the cash share) |
| Utilities | $210 a week, about $910 a month | $500 to $2,500 a month (espresso bar $500 to $800) | Inside the range |
| Insurance | $80 a week, about $347 a month | $200 to $500 a month (another source: $2,000 to $5,000 a year) | Inside the range |
| Till system and internet | $60 a week, about $260 a month | POS software $50 to $200 a month; technology including internet $100 to $500 | Inside the range |
| Accounting, licences and permits ($70), repairs and cleaning ($140), everything else ($190) | $400 a week together | Nothing usable found | **No source.** "Everything else" is the least supported figure: it is what is left of the $750 |

Sources: [Square, Stripe and Toast in-person rates compared (NerdWallet)](https://www.nerdwallet.com/business/software/learn/stripe-vs-square), [2026 card processing rates (Ueni)](https://ueni.com/blog/how-to-accept-card-payments-small-business/), [Square card processing explained (TechnologyAdvice)](https://technologyadvice.com/retail/square-credit-card-processing/), [coffee shop monthly expenses (DoJo Business)](https://dojobusiness.com/blogs/news/coffee-shop-monthly-expenses), [coffee shop running costs (Financial Models Lab)](https://financialmodelslab.com/blogs/operating-costs/coffee-shop), [cost to open a coffee shop (Toast)](https://pos.toasttab.com/blog/on-the-line/how-much-does-it-cost-to-open-a-coffee-shop).

## Better sources to get next

- The 3 to 5 experienced owners (they are the real calibration: ask for month-by-month sales and costs for their first year, in rough percentages).
- Franchise disclosure documents (FDD Item 19): sales by store age, which is the missing ramp curve.
- BizBuySell's paid benchmark data and the National Restaurant Association's operations reports, for margins and cost shares by size.
- BLS OEWS tables for the exact wage for food-service workers in each simulated location.

## Sources

- Profit and costs: [Toast, how much coffee shops make](https://pos.toasttab.com/blog/on-the-line/how-much-do-coffee-shops-make), [BizBuySell coffee shop benchmarks](https://www.bizbuysell.com/learning-center/revenue-profit-benchmarks/coffee-shops-and-cafes), [Bellwether, profit margins](https://bellwethercoffee.com/blog/coffee-shop-profit-margins), [Restaurant365](https://www.restaurant365.com/blog/understanding-coffee-shop-profit-margins/), [7shifts](https://www.7shifts.com/blog/coffee-shop-profitability/), [Sage (UK)](https://www.sage.com/en-gb/blog/how-much-profit-coffee-shops-annually/)
- Official cost benchmarks: [Australian Tax Office, coffee shops](https://www.ato.gov.au/businesses-and-organisations/income-deductions-and-concessions/small-business-benchmarks/in-detail/coffee-shops)
- Break-even and ramp: [DoJo Business, coffee shop break-even](https://dojobusiness.com/blogs/news/coffee-shop-break-even-analysis), [restaurant break-even guide](https://kitchennmbrs.app/en/knowledge-base/starting-a-restaurant-business-plan/what-is-a-realistic-break-even-point-for-a-new-restaurant-in-the-first-year)
- Reserve: [DoorDash, cost to open a coffee shop](https://merchants.doordash.com/en-us/blog/how-much-does-it-cost-to-open-a-coffee-shop), [Bellwether, startup costs](https://bellwethercoffee.com/blog/coffee-shop-startup-costs)
- Customers and ticket: [DoJo, customers per day](https://dojobusiness.com/blogs/news/customers-per-day-coffee-shop), [DoJo, average ticket](https://dojobusiness.com/blogs/news/coffee-shop-average-ticket)
- Wages: [O\*NET, wages for baristas (BLS data)](https://www.onetonline.org/link/localwages/35-3023.01)
