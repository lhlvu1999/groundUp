# Realism Review Packet: Online Store (handmade home goods)

_Generated from the simulation by `pnpm playtest:packet`. Do not edit by hand._

## What we are asking

You sell, or have sold, things you make or source online (candles, mugs, prints, home goods and the like). This packet describes how our online-store simulation works, in plain language. We want to know **where it would mislead a first-time seller**. You do not need to check the arithmetic.

For each section, mark anything that is:

- **Blocking**: a beginner would learn the wrong lesson from it.
- **Worth fixing**: believable, but off in size or direction.
- **Fine**.

Every number below is a designer's estimate, tuned so the game is playable. Some come from published fee and shipping pages, and many have no source at all (the average order value, how much of the price is materials, how fast a new store grows, how much stock a small seller holds). None is calibrated to real data. That is what we are asking you to help with.

## The questions we most need answered

We tell players that the 12 weeks are **a first quarter**, and ask them to bring sales up to 80% of break-even sales (the sales that just cover the cost of running the store; 100% is break-even). We would like your view on whether the picture below is believable.

What the simulation does for a store that makes no decisions at all (one example game per sales channel):

| Channel | Orders a week, week 1 | Orders a week, week 12 | Orders a week needed to break even | Sales at week 12, as a share of break-even |
| --- | --- | --- | --- | --- |
| Craft marketplace | 11 | 50 | 66 | 69% |
| Your own website | 7 | 48 | 53 | 78% |
| Social media shop | 9 | 50 | 57 | 82% |

Please answer from your own experience (rough numbers are fine; we would rather have yours than the figures we found online, which come mostly from software, shipping and ad companies):

1. **The first weeks.** Is it believable that a new store on your own website gets about 7 orders in its first week and about 48 a week by week 12? How many did yours get in the first month and in month three?
2. **Time to break even.** In the simulation the same store reaches about 78% of break-even sales by week 12. How long did your store (or one you know) take to cover its costs, and when did it first make a profit?
3. **What an order is worth.** We use $45 an order, with about 35% of it going on materials ($15.75). Is that a typical order for handmade home goods? What is yours, and what share of the price is materials?
4. **Shipping.** We charge the seller about $8 to send a small parcel, and ignore anything the customer pays. What does a parcel really cost you after what customers pay, and does it vary a lot with where it goes?
5. **Fees.** Your own website pays the card processor 2.9% plus $0.30 an order; craft marketplace takes about 9.5% plus 45 cents in all; social media shop takes about 5% plus 40 cents in all. A website also costs about $35 a month. Are these about right for what you have paid?
6. **Other fixed costs and ads.** We use $150 a week (about $650 a month) for everything that is not pay, the channel fee, ads or materials (software, packaging supplies, tools, insurance), plus $100 a week of ads. Too high, too low, or about right?
7. **Pay.** We assume 1 person making and packing about 30 hours a week at $16.50 an hour plus 10% for payroll costs, and about 1.8 orders made and packed per working hour. Is that a believable way to count your own time and a helper's?
8. **Returns.** About 10% of orders come back for a refund in the simulation (more when reviews are poor, up to 35%), and the item is not resold. What is your return rate, and can a returned handmade item be resold?
9. **Stock.** The store starts with about 30 items on the shelf, keeps about 1 week of extra stock, and an order of materials takes about 1 week to arrive. Materials are paid for when ordered, so a fast-growing store can run short of cash while its shelf fills. How much stock do you hold, and how long do your materials take to arrive?
10. **The goal.** Is "bring sales up to 80% of break-even in the first three months" a fair first-quarter target for a store that is doing reasonably well? Too easy, too hard?
11. **Anything else** a beginner would be badly misled by.

Notes: ______________________________________________

## How a week works

A run is 12 weeks. Each week the store gets orders, pays its costs, and the owner decides on whatever has come up. Cash can go slightly negative (down to -$1,000); below that the business fails.

1. **Orders.** The sales channel sets how many shoppers could find you. The share who order depends on awareness (how many shoppers know about you), reviews, repeat customers, price, ad spend and the season (home goods sell most in the gift season, and least in January).
2. **Price.** Demand is elastic: raising price by 6% loses about 12% of orders at average sensitivity. Channels differ (marketplace shoppers compare listings side by side; your own website's customers chose you).
3. **Making and packing.** Each working hour makes and packs about 1.8 orders. When the store is busy, orders take longer to ship; long waits lose orders and hurt reviews.
4. **What each order costs.** Materials, shipping and the payment fee come off every order. The cost of materials is the average cost of what is on the shelf, so a supplier's price rise reaches your profit only as the old stock is used up.
5. **Returns.** Some orders are refunded. A poor reputation means more of them.
6. **Stock.** After each week's sales the store orders enough materials for about 2 weeks of orders, counting what is already on its way, and pays for them at once. They arrive about 1 week later. If orders outrun the shelf, orders are lost; if too much is held, cash sits on a shelf.
7. **Reviews and repeat customers.** Reviews move toward how fast and reliably orders arrive (70%) and how the price feels (30%). Repeat customers follow reviews more slowly.
8. **Luck.** Each game has a hidden "how well the products suit this channel" factor, and each week has a small random swing in demand.

### Questions for you

1. Is a 6% price rise losing about 12% of orders plausible for handmade goods? Too sensitive, too forgiving?
2. Do the starting costs look right (materials about a third of the price, one maker working part-time, a small monthly channel fee)?
3. How quickly should a new store build awareness? The simulation takes several weeks to fill up, and a store that does nothing about it sells only a few dozen orders a week by week 12.
4. Is the link between a busy week, late parcels and poor reviews believable?
5. Is it believable that holding stock ties up so much cash early on?
6. Anything a first-time seller needs to learn about money that this leaves out?

## Starting position

| Channel | Monthly fee | Shoppers who could find you per week | Price sensitivity | Payment fee per order at the starting price |
| --- | --- | --- | --- | --- |
| Craft marketplace | $10 | 480 | x1.35 | $4.73 |
| Your own website | $35 | 320 | x0.85 | $1.61 |
| Social media shop | $15 | 390 | x1.1 | $2.65 |

Starting levers: price $45, materials $15.75 an item, shipping $8 an order, 1 person at 30 hours a week, wage $16.50 an hour, ads $100 a week, other fixed costs $150 a week, 30 items on the shelf.

What one order leaves at the start, before fixed costs (price, less refunds, less materials, shipping and the payment fee): Craft marketplace $12.02, Your own website $15.14, Social media shop $14.10.

Starting cash by difficulty: Hard $6,500, Normal $10,000, Easy $20,000.

Notes: ______________________________________________

## The 11 events

Each is something that happens to the seller, with a few possible responses. Tell us whether the responses are the ones a real seller would consider, and whether the effects are the right size and direction. Where a change is followed later by its opposite (for example price ×1.08, then ×0.926 three weeks later), it is a temporary change that goes back to normal.

### 1. Shipping is getting pricier

*supplier, important. always raised in week 3.*

> Your carrier raised its rates by 20%. Every parcel you send now costs you more.

Happens regardless of the choice: shipping cost per order x1.2.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Keep your prices and absorb the cost (default if ignored) | nothing | |
| Raise your prices by 5% | price x1.05 | |
| Switch to a cheaper carrier | a cost of $100; shipping cost per order x0.84 to x0.94 (starts 2 weeks later); reputation (reviews) -7 to 0 (starts 3 weeks later) | |
| Buy lighter packaging to cut the weight | a cost of $120; shipping cost per order x0.93 (starts 1 week later) | |

### 2. A post takes off

*market, important. about 8% chance each week once it is week 4 or later.*

> Someone with a big following shared your products. Orders are pouring in faster than one person can make and pack them.

Happens regardless of the choice: order demand x1.5 to x2 for 2 weeks; awareness (how many shoppers know about you) +3 to +6.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Hire a part-time helper (12 hours a week) | hours per person +12 | |
| Spend on ads to ride the wave | a cost of $250; order demand x1.08 to x1.15 for 2 weeks; morale of the people making and packing -2 | |
| Raise your prices by 8% for three weeks | price x1.08; price x0.926 (starts 3 weeks later) | |
| Do nothing and keep up as best you can (default if ignored) | nothing | |

### 3. Ads are getting more expensive

*market, watch. about 8% chance each week once it is week 4 or later and ad spend is at least $80 a week.*

> The platform you advertise on has raised its prices. The same spend now reaches fewer shoppers.

Happens regardless of the choice: order demand x0.93 to x0.97 for 3 weeks.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Keep spending the same (default if ignored) | nothing | |
| Pause half your ads for three weeks | weekly ad spend x0.5; weekly ad spend x2 (starts 3 weeks later) | |
| Build an email list of your own customers | a cost of $150; loyalty (customers who order again) +3 to +6 (starts 2 weeks later) | |

### 4. A batch arrives broken

*operations, important. about 7% chance each week once it is week 4 or later.*

> Several parcels were damaged on the way. Customers are posting photos and some are asking for their money back.

Happens regardless of the choice: reputation (reviews) -6 to -3.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Send free replacements | a cost of $240; reputation (reviews) +2 to +4 (starts 1 week later) | |
| Refund the damaged orders | a cost of $120; reputation (reviews) +1 to +3 (starts 1 week later) | |
| Upgrade your packaging | a cost of $450; shipping cost per order +$0.40; reputation (reviews) +3 to +5 (starts 2 weeks later) | |
| Do nothing (default if ignored) | nothing | |

### 5. Your platform raises its monthly fee

*finance, watch. about 7% chance each week once it is week 5 or later.*

> The company that runs your storefront is adding $25 a week to its fee. You can pay it, lock in a better rate, or move.

Happens regardless of the choice: other fixed costs +$25.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Accept the new fee (default if ignored) | nothing | |
| Pay for a year up front for a lower rate | a cost of $300; other fixed costs -$20 | |
| Move your store to another platform | a cost of $350; order demand x0.85 to x0.92 for 2 weeks; other fixed costs -$30 (starts 1 week later) | |

### 6. The gift season is here

*seasonal, watch. always raised in week 6.*

> Valentine's Day is close, and gift shoppers arrive next week. Stock you order now arrives just in time, so you still have time to get ready.

Happens regardless of the choice: order demand x1.25 to x1.4 for 2 weeks (starts 1 week later).

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Order extra stock now for the rush | weeks of stock kept as a buffer +1.5; weeks of stock kept as a buffer -1.5 (starts 3 weeks later) | |
| Advertise your gifts for the season | a cost of $100; order demand x1.12 to x1.22 for 2 weeks (starts 1 week later) | |
| Charge more during the rush, then go back | price x1.08 (starts 1 week later); price x0.926 (starts 3 weeks later) | |
| Do nothing (default if ignored) | nothing | |

### 7. A boutique wants a big order

*opportunity, watch. always raised in week 5.*

> A gift shop wants a large wholesale order at about half your usual price. It looks profitable, but they pay 30 days after delivery and you buy the materials now.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Accept the full order on their terms | a sale worth $3,200 to $3,400, costing $2,550 to $2,700; the cash arrives 4 weeks later; morale of the people making and packing -2 to -1 | |
| Accept a smaller price in exchange for a deposit | a sale worth $1,150, costing $920; paid straight away; a sale worth $1,150, costing $860; the cash arrives 4 weeks later; morale of the people making and packing -1 | |
| Accept only part of the order | a sale worth $1,650 to $1,750, costing $1,300 to $1,380; the cash arrives 4 weeks later | |
| Decline the order (default if ignored) | nothing | |

### 8. Your materials are late

*supplier, important. about 7% chance each week once it is week 4 or later.*

> The supplier that sends your wax, clay and paper has slowed down. Every order of materials now takes two weeks longer to arrive, for about three weeks. If your shelf runs low, orders will be lost.

Happens regardless of the choice: weeks for an order of stock to arrive +2; weeks for an order of stock to arrive -2 (starts 3 weeks later).

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Pay for rush delivery | a cost of $150; weeks for an order of stock to arrive -1; weeks for an order of stock to arrive +1 (starts 3 weeks later) | |
| Switch to a backup supplier | materials cost per item x1.04; weeks for an order of stock to arrive -1; weeks for an order of stock to arrive +1 (starts 3 weeks later) | |
| Order extra stock to cover the gap | weeks of stock kept as a buffer +1.5; weeks of stock kept as a buffer -1.5 (starts 4 weeks later) | |
| Wait it out and apologize (default if ignored) | nothing | |

### 9. A copycat undercuts you

*market, important. about 8% chance each week once it is week 5 or later.*

> Another seller is copying your best designs and selling them for less. Some shoppers are choosing them instead.

Happens regardless of the choice: order demand x0.82 to x0.9 for 5 weeks.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Lower your prices to match | price x0.97; order demand x1.08 to x1.14 for 4 weeks | |
| Invest in new designs they cannot copy | a cost of $300; reputation (reviews) +2 to +4 (starts 2 weeks later); order demand x1.08 to x1.16 for 4 weeks (starts 2 weeks later) | |
| Ignore them (default if ignored) | nothing | |

### 10. Rewards for repeat customers

*opportunity, watch. about 12% chance each week once it is week 5 or later and there are at least 25 orders a week.*

> You could reward people who order again. It builds loyal customers, but every reward comes off your margin.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Launch a full rewards program | a cost of $150; materials cost per item x1.03; loyalty (customers who order again) +14 to +22 (starts 2 weeks later) | |
| Pilot a small version first | a cost of $50; materials cost per item x1.015; loyalty (customers who order again) +6 to +10 (starts 2 weeks later) | |
| Skip it (default if ignored) | nothing | |

### 11. A supplier offers a big discount

*supplier, watch. always raised in week 8.*

> Your supplier will take 13% off your materials for the next five weeks if you buy a lot more than you need right now. The saving is real. So is the money you would have sitting on a shelf.

| Option | What the simulation does | Is this believable? Notes |
| --- | --- | --- |
| Buy far more, at 13% off | materials cost per item x0.87; weeks of stock kept as a buffer +2; materials cost per item x1.149 (starts 5 weeks later); weeks of stock kept as a buffer -2 (starts 5 weeks later) | |
| Buy a bit extra, at 6% off | materials cost per item x0.94; weeks of stock kept as a buffer +0.8; materials cost per item x1.064 (starts 5 weeks later); weeks of stock kept as a buffer -0.8 (starts 5 weeks later) | |
| Pass on the offer (default if ignored) | nothing | |

## Overall

1. Which single thing here would most mislead a beginner? ______________________
2. What common event or decision for an online seller is missing? ______________________
3. Would you trust the game to teach someone how an online business really behaves? Why or why not? ______________________
