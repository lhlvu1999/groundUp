# Realism Review Packet: Coffee Shop

_Generated from the simulation by `pnpm playtest:packet`. Do not edit by hand._

## What we are asking

You run, or have run, a small business. This packet describes how our coffee shop simulation works, in plain language. We want to know **where it would mislead a first-time owner**. You do not need to check the arithmetic.

For each section, mark anything that is:

- **Blocking**: a beginner would learn the wrong lesson from it.
- **Worth fixing**: believable, but off in size or direction.
- **Fine**.

Every number below is a designer's estimate, tuned so the game is playable. None is calibrated to real data yet. That is what we are asking you to help with.

## The questions we most need answered

We tell players that the 12 weeks are **a first quarter**, and ask them to bring sales up to 80% of break-even sales (the sales that just cover the cost of running the shop; 100% is break-even). Published guides say new shops often take many months to turn a profit, so the game does not ask for one. We would like your view on whether the picture below is believable.

What the simulation does for a shop that makes no decisions at all (one example game per place):

| Place | Customers a day, week 1 | Customers a day, week 12 | Customers a day needed to break even | Sales at week 12, as a share of break-even |
| --- | --- | --- | --- | --- |
| Downtown | 12 | 118 | 190 | 43% |
| Residential | 6 | 58 | 158 | 25% |
| University | 9 | 92 | 169 | 38% |

Please answer from your own experience (rough numbers are fine; we would rather have yours than the figures we found in published guides, which come mostly from software and supply companies):

1. **The first weeks.** Is it believable that a new Downtown shop serves about 12 customers a day in its first week and about 118 by week 12? How many did yours serve in week 1 and in month 3?
2. **Time to break even.** In the simulation a Downtown shop reaches about 43% of break-even sales by week 12. How long did your shop (or one you know) take to cover its costs, and when did it first make a profit?
3. **Other fixed costs.** We use $750 a week (about $3,250 a month) for everything that is not payroll, rent, marketing or ingredients, plus $150 a week of marketing. We split it into: utilities (power, water, gas) $210; insurance $80; till system and internet $60; accounting, licences and permits $70; repairs and cleaning supplies $140; everything else $190. Which of these are off, and what is missing? Too high, too low, or about right?
4. **Wages.** We use $20.50 an hour plus 10% for payroll costs. What do you pay baristas, and in which area?
5. **What a customer spends.** We use $5 per customer, with about 32% of that going on ingredients. Is that a drink-only visit? What is a typical total including food?
6. **The goal.** Is "bring sales up to 80% of break-even in the first three months" a fair first-quarter target for a shop that is doing reasonably well? Too easy, too hard?
7. **Anything else** a beginner would be badly misled by.

Notes: ______________________________________________

## How a week works

A run is 12 weeks. Each week the shop earns sales, pays its costs, and the owner decides on whatever has come up. Cash can go slightly negative (down to -$2,000); below that the business fails.

1. **Customers.** The place sets how many people could visit. The share who actually do depends on awareness (how many locals know about you), reputation, loyalty, price, marketing, and the season.
2. **Price.** Demand is elastic: raising price by 6% loses about 8% of customers at average sensitivity. Locations differ (students are more price-sensitive).
3. **Capacity.** Each staff hour serves about 16 customers. When the shop gets busy, waits get longer; long waits lose customers and hurt reputation.
4. **Reputation and loyalty.** Reputation moves toward the quality of service and value for money (70% service, 30% value). Loyalty follows reputation more slowly, and brings regulars.
5. **Morale.** Staff morale responds to pay and to workload. Low morale lowers how many customers the team can serve.
6. **Costs.** Each drink costs $1.62 in ingredients (at a $5 price). Each sale also pays card fees of 2.6% plus 15 cents ($0.28 on a $5 drink). Wages carry 10% on top for payroll costs. Rent, marketing and other fixed costs are paid every week.
7. **Luck.** Each game has a hidden "how well the concept suits this place" factor, and each week has a small random swing in demand.

### Questions for you

1. Is a 6% price rise losing about 8% of customers plausible for a neighbourhood coffee shop? Too sensitive, too forgiving?
2. Do the starting costs look right (ingredients about a third of the price, three part-time baristas, rent by location)?
3. How quickly should a new shop build awareness? The simulation takes several weeks to fill up.
4. Is the link between busy shops, waits and reputation believable?
5. Anything a first-time owner needs to learn about money that this leaves out?

## Starting position

| Place | Rent per month | Customers who could visit per week | Price sensitivity | Serving capacity |
| --- | --- | --- | --- | --- |
| Downtown | $5,200 | 2,400 | x1 | x1 |
| Residential | $2,200 | 1,200 | x0.9 | x0.7 |
| University | $3,200 | 1,900 | x1.2 | x0.95 |

Starting levers: price $5, 3 employees at 30 hours a week, wage $20.50 an hour, open 70 hours a week, marketing $150 a week, other fixed costs $750 a week.

Starting cash by difficulty: Hard $25,000, Normal $50,000, Easy $100,000.

Notes: ______________________________________________

## The 10 events

Each is something that happens to the owner, with a few possible responses. Tell us whether the responses are the ones a real owner would consider, and whether the effects are the right size and direction.

### 1. Coffee costs are increasing

*supplier, important. always raised in week 3.*

> Your supplier raised coffee bean prices by 11%. Each cup now costs you more to make.

Happens regardless of the choice: ingredient cost per drink x1.11.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Keep your current price (default if ignored) | nothing | |
| Raise your price by 6% | price x1.06 | |
| Find another supplier | ingredient cost per drink x0.86 to x0.96 (starts 2 weeks later); reputation -4 to +1 (starts 3 weeks later) | |
| Make the portions slightly smaller | ingredient cost per drink x0.9; reputation -3 to -1; loyalty (regulars) -1.5 | |

### 2. Saturday rush

*operations, watch. always raised in week 8.*

> A crowd is heading your way. Lines are forming and your team is stretched.

Happens regardless of the choice: customer demand x1.12 to x1.22 for 3 weeks.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Add a Saturday shift (hire another person) | number of employees +1 | |
| Stay open longer with your current team | opening hours +8; hours per employee +4; staff morale -2 | |
| Simplify the menu to serve faster | customers served per staff hour x1.08 (starts 1 week later); loyalty (regulars) -1.5 | |
| Do nothing (default if ignored) | nothing | |

### 3. A barista asks for a raise

*employee, watch. about 10% chance each week once it is week 4 or later.*

> One of your baristas says the work has been intense and asks to be paid more.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Give the full raise | hourly wage x1.08; staff morale +4 to +6 | |
| Offer a smaller raise | hourly wage x1.04; staff morale +1 to +2 | |
| Say no for now (default if ignored) | staff morale -5 to -3; number of employees -1 to 0 (starts 2 weeks later) | |
| Offer more flexible schedules instead | staff morale +2 to +3; customers served per staff hour x0.98 | |

### 4. A competitor opens nearby

*market, important. about 10% chance each week once it is week 5 or later.*

> A new coffee shop around the corner is running a heavy opening promotion. Some of your regulars are being pulled away.

Happens regardless of the choice: customer demand x0.88 to x0.95 for 6 weeks.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Match their prices | price x0.9 | |
| Reward your regulars with an offer | a cost of $250; loyalty (regulars) +4 to +7 (starts 1 week later) | |
| Upgrade your beans and compete on quality | ingredient cost per drink x1.06; price x1.03; reputation +2 to +4 (starts 2 weeks later) | |
| Ignore them (default if ignored) | nothing | |

### 5. A big catering order

*opportunity, watch. always raised in week 5.*

> A local company wants a large catering order. It looks profitable, but they pay 30 days after delivery, and you buy the ingredients now.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Accept the full order on their terms | a sale worth $9,100 to $10,200, costing $5,500 to $6,000; the cash arrives 4 weeks later; staff morale -2 to -1 | |
| Accept a smaller price in exchange for a deposit | a sale worth $3,000, costing $2,100; paid straight away; a sale worth $3,000, costing $1,800; the cash arrives 4 weeks later; staff morale -1 | |
| Accept only part of the order | a sale worth $4,550 to $5,100, costing $2,750 to $3,000; the cash arrives 4 weeks later | |
| Decline the order (default if ignored) | nothing | |

### 6. The espresso machine breaks

*operations, important. about 6% chance each week once it is week 4 or later.*

> Your main espresso machine has stopped working. You need a plan before the next rush.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Pay for an immediate repair | a cost of $1,200 to $1,850; customer demand x0.92 to x0.97 for 1 week | |
| Rent a machine | a cost of $330; other fixed costs +$100; customer demand x0.95 to x0.99 for 1 week | |
| Finance a new machine | a cost of $530; other fixed costs +$120; customers served per staff hour x1.04 (starts 1 week later); customer demand x0.92 to x0.97 for 1 week | |
| Run a limited menu and repair later (default if ignored) | customer demand x0.86 to x0.93 for 3 weeks; a cost of $950 to $1,300 (starts 3 weeks later) | |

### 7. A cold snap

*seasonal, info. about 10% chance each week once it is week 3 or later.*

> Freezing weather is keeping people at home. Fewer people are walking in, though those who do want something hot.

Happens regardless of the choice: customer demand x0.92 to x0.98 for 3 weeks.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Promote hot drinks | a cost of $200; customer demand x1.04 to x1.09 for 3 weeks | |
| Make the shop cozier | a cost of $300; reputation +1 to +3 (starts 1 week later) | |
| Do nothing (default if ignored) | nothing | |

### 8. A bad review spreads

*customer, important. about 6% chance each week once it is week 4 or later.*

> A customer's review about a long wait is getting shared widely. Your reputation has taken a hit.

Happens regardless of the choice: reputation -8 to -4; customer demand x0.93 to x0.97 for 2 weeks.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Reply publicly and apologize | a cost of $45; reputation +2 to +4 (starts 1 week later); loyalty (regulars) +1 (starts 1 week later) | |
| Offer a promotion to win people back | a cost of $180; reputation +3 to +5 (starts 1 week later); customer demand x1.03 to x1.07 for 2 weeks | |
| Invest in staff training | a cost of $550; customers served per staff hour x1.05 (starts 2 weeks later); reputation +2 to +4 (starts 2 weeks later) | |
| Ignore it (default if ignored) | nothing | |

### 9. A slow week, with payroll due

*finance, important. always raised in week 10.*

> Sales are well below normal this week, but rent and payroll are due as usual.

Happens regardless of the choice: customer demand x0.8 to x0.9 for 2 weeks.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Cut team hours | hours per employee -4; staff morale -4 to -2 | |
| Pay your supplier late | cash +$550; cash -$550 (starts 3 weeks later); ingredient cost per drink x1.02 | |
| Run a promotion | a cost of $270; customer demand x1.1 to x1.18 for 2 weeks | |
| Wait it out (default if ignored) | nothing | |

### 10. A loyalty program proposal

*opportunity, info. about 12% chance each week once it is week 5 or later and customers is at least 300.*

> You could reward repeat customers with a loyalty program. It builds regulars, but every reward costs you money.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Launch a full loyalty program | a cost of $410; ingredient cost per drink x1.025; loyalty (regulars) +9 to +14 (starts 2 weeks later) | |
| Pilot a small version first | a cost of $110; ingredient cost per drink x1.01; loyalty (regulars) +4 to +7 (starts 2 weeks later) | |
| Skip it (default if ignored) | nothing | |

## Overall

1. Which single thing here would most mislead a beginner? ______________________
2. What common event or decision for a coffee shop is missing? ______________________
3. Would you trust the game to teach someone how a business really behaves? Why or why not? ______________________
