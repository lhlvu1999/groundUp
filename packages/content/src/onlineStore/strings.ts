/**
 * Display text for the online store (a small handmade home-goods shop). Same key families as
 * the coffee shop's `strings` (see ../strings.ts):
 *
 *   - NEW keys for the store's events, options and authored effect notes;
 *   - OVERRIDES of coffee-worded keys (cups, ingredients, queues, walk-ins) so a store run
 *     never shows a coffee word. `textFor("online_store", key)` reads these first and falls back
 *     to the shared text.
 *
 * Plain words, no generated text. "Orders" are what the engine calls customers served.
 */
export const onlineStoreStrings: Readonly<Record<string, string>> = {
  // ─── Events ──────────────────────────────────────────────────────────────
  "event.shipping_rate_increase.title": "Shipping is getting pricier",
  "event.shipping_rate_increase.summary":
    "Your carrier raised its rates by 20%. Every parcel you send now costs you more.",
  "event.viral_post.title": "A post takes off",
  "event.viral_post.summary":
    "Someone with a big following shared your products. Orders are pouring in faster than one person can make and pack them.",
  "event.ad_costs_rise.title": "Ads are getting more expensive",
  "event.ad_costs_rise.summary":
    "The platform you advertise on has raised its prices. The same spend now reaches fewer shoppers.",
  "event.damaged_shipment.title": "A batch arrives broken",
  "event.damaged_shipment.summary":
    "Several parcels were damaged on the way. Customers are posting photos and some are asking for their money back.",
  "event.platform_fee_rise.title": "Your platform raises its monthly fee",
  "event.platform_fee_rise.summary":
    "The company that runs your storefront is adding $25 a week to its fee. You can pay it, lock in a better rate, or move.",
  "event.valentines_rush.title": "The gift season is here",
  "event.valentines_rush.summary":
    "Valentine's Day is close, and gift shoppers arrive next week. Stock you order now arrives just in time, so you still have time to get ready.",
  "event.wholesale_offer.title": "A boutique wants a big order",
  "event.wholesale_offer.summary":
    "A gift shop wants a large wholesale order at about half your usual price. It looks profitable, but they pay 30 days after delivery and you buy the materials now.",
  "event.supplier_delay.title": "Your materials are late",
  "event.supplier_delay.summary":
    "The supplier that sends your wax, clay and paper has slowed down. Every order of materials now takes two weeks longer to arrive, for about three weeks. If your shelf runs low, orders will be lost.",
  "event.copycat_seller.title": "A copycat undercuts you",
  "event.copycat_seller.summary":
    "Another seller is copying your best designs and selling them for less. Some shoppers are choosing them instead.",
  "event.repeat_customer_rewards.title": "Rewards for repeat customers",
  "event.repeat_customer_rewards.summary":
    "You could reward people who order again. It builds loyal customers, but every reward comes off your margin.",

  "event.bulk_materials_deal.title": "A supplier offers a big discount",
  "event.bulk_materials_deal.summary":
    "Your supplier will take 13% off your materials for the next five weeks if you buy a lot more than you need right now. The saving is real. So is the money you would have sitting on a shelf.",

  // ─── Options ─────────────────────────────────────────────────────────────
  "option.shipping_rate_increase.absorb": "Keep your prices and absorb the cost",
  "option.shipping_rate_increase.raise_prices": "Raise your prices by 5%",
  "option.shipping_rate_increase.switch_carrier": "Switch to a cheaper carrier",
  "option.shipping_rate_increase.lighter_packaging": "Buy lighter packaging to cut the weight",

  "option.viral_post.hire_helper": "Hire a part-time helper (12 hours a week)",
  "option.viral_post.boost_with_ads": "Spend on ads to ride the wave",
  "option.viral_post.raise_prices": "Raise your prices by 8% for three weeks",
  "option.viral_post.ride_it_out": "Do nothing and keep up as best you can",

  "option.ad_costs_rise.keep_spending": "Keep spending the same",
  "option.ad_costs_rise.cut_ads": "Pause half your ads for three weeks",
  "option.ad_costs_rise.build_email_list": "Build an email list of your own customers",

  "option.damaged_shipment.replace_free": "Send free replacements",
  "option.damaged_shipment.refund_only": "Refund the damaged orders",
  "option.damaged_shipment.better_packaging": "Upgrade your packaging",
  "option.damaged_shipment.ignore": "Do nothing",

  "option.platform_fee_rise.accept": "Accept the new fee",
  "option.platform_fee_rise.pay_annual": "Pay for a year up front for a lower rate",
  "option.platform_fee_rise.switch_platform": "Move your store to another platform",

  "option.valentines_rush.stock_up_early": "Order extra stock now for the rush",
  "option.valentines_rush.gift_ads": "Advertise your gifts for the season",
  "option.valentines_rush.seasonal_pricing": "Charge more during the rush, then go back",
  "option.valentines_rush.do_nothing": "Do nothing",

  "option.wholesale_offer.accept_full": "Accept the full order on their terms",
  "option.wholesale_offer.accept_with_deposit": "Accept a smaller price in exchange for a deposit",
  "option.wholesale_offer.partial": "Accept only part of the order",
  "option.wholesale_offer.decline": "Decline the order",

  "option.bulk_materials_deal.stock_up": "Buy far more, at 13% off",
  "option.bulk_materials_deal.take_some": "Buy a bit extra, at 6% off",
  "option.bulk_materials_deal.skip": "Pass on the offer",

  "option.supplier_delay.rush_freight": "Pay for rush delivery",
  "option.supplier_delay.backup_supplier": "Switch to a backup supplier",
  "option.supplier_delay.extra_stock": "Order extra stock to cover the gap",
  "option.supplier_delay.wait_it_out": "Wait it out and apologize",

  "option.copycat_seller.match_price": "Lower your prices to match",
  "option.copycat_seller.new_designs": "Invest in new designs they cannot copy",
  "option.copycat_seller.ignore": "Ignore them",

  "option.repeat_customer_rewards.launch": "Launch a full rewards program",
  "option.repeat_customer_rewards.pilot_small": "Pilot a small version first",
  "option.repeat_customer_rewards.skip": "Skip it",

  // ─── Trade-off tags: new, and re-worded where the shared text mentions coffee ──
  "tradeoff.delivery_risk": "Deliveries may get slower",
  "tradeoff.stock_cash_tied": "Cash tied up in stock",
  "tradeoff.stock_cash_tied_small": "A little cash tied up in stock",
  "tradeoff.stockout_risk": "Risk of running out of stock",
  "tradeoff.stockout_risk_down": "Less risk of running out",
  "tradeoff.margin_up_small": "Margin improves a little",
  "tradeoff.cash_kept": "Cash stays free",
  "tradeoff.capacity_up": "Ship more orders",
  "tradeoff.wait_times_up": "Orders ship slower",
  "tradeoff.cost_up": "Higher cost per order",
  "tradeoff.traffic_recovers": "Shoppers come back",
  "tradeoff.menu_choice_down": "Fewer products to choose from",
  "tradeoff.loyalty_up": "Repeat customers stay loyal",
  "tradeoff.better_equipment": "Better tools",
  "tradeoff.short_disruption": "Brief disruption",
  "tradeoff.supplier_goodwill_risk": "Your supplier may be less friendly",

  // ─── Effect labels authored in the events ────────────────────────────────
  "note.shipping.rate_up": "The carrier's price rise",
  "note.shipping.switch_savings": "Savings from the cheaper carrier",
  "note.shipping.slower_delivery": "Slower deliveries from the new carrier",
  "note.shipping.switch_cost": "Switching carriers",
  "note.shipping.packaging_cost": "The new packaging",
  "note.shipping.lighter_parcels": "Lighter parcels costing less to send",
  "note.staffing.part_time_helper": "A part-time helper",
  "note.viral.demand": "The post that took off",
  "note.viral.awareness": "More people finding out about you",
  "note.bulk.discount": "The supplier's discount",
  "note.bulk.more_stock": "Extra stock bought at the discount",
  "note.bulk.discount_ends": "The discount ending",
  "note.bulk.back_to_normal": "Back to your normal stock",
  "note.bulk.small_discount": "A smaller discount",
  "note.bulk.some_more_stock": "Some extra stock",
  "note.viral.price_up": "Higher prices while demand is high",
  "note.viral.price_back": "Prices going back to normal",
  "note.viral.ads_cost": "Cost of the extra ads",
  "note.viral.ads_extra": "The extra ads bringing shoppers in",
  "note.viral.team_strain": "A rush wearing on the team",
  "note.ads.pricier": "Ads reaching fewer shoppers",
  "note.ads.cut": "Pausing half your ads",
  "note.ads.resume": "Ads back to normal",
  "note.email.setup": "Setting up the email list",
  "note.email.repeat_customers": "More repeat orders from your email list",
  "note.damage.reputation_hit": "Reviews about broken parcels",
  "note.damage.replacements": "Cost of the free replacements",
  "note.damage.goodwill": "Customers appreciating how you handled it",
  "note.damage.refunds": "Cost of the refunds",
  "note.damage.packaging_upgrade": "The packaging upgrade",
  "note.damage.extra_padding": "Extra padding on every parcel",
  "note.damage.fewer_breakages": "Fewer broken parcels",
  "note.platform.fee_up": "The platform's higher fee",
  "note.platform.annual_prepay": "Paying a year up front",
  "note.platform.annual_discount": "The lower yearly rate",
  "note.platform.migration": "Moving your store",
  "note.platform.migration_dip": "Orders lost while you moved",
  "note.platform.cheaper": "The cheaper platform",
  "note.gifts.demand": "The gift season",
  "note.gifts.stock_up": "Extra stock for the rush",
  "note.gifts.stock_normal": "Back to your normal stock",
  "note.gifts.ads_cost": "Cost of the gift ads",
  "note.gifts.ads_demand": "The gift ads bringing shoppers in",
  "note.gifts.seasonal_price": "Higher prices for the rush",
  "note.gifts.price_back": "Prices going back to normal",
  "note.wholesale.full_order": "The full wholesale order",
  "note.wholesale.team_strain": "The team stretched by the big order",
  "note.wholesale.deposit": "The wholesale deposit",
  "note.wholesale.balance": "The rest of the wholesale payment",
  "note.wholesale.team_strain_small": "The team working extra on the order",
  "note.wholesale.partial_order": "Part of the wholesale order",
  "note.delay.slower_supplier": "A slower supplier",
  "note.delay.supplier_recovers": "The supplier catching up",
  "note.delay.rush_freight": "Cost of rush delivery",
  "note.delay.rush_speeds_up": "Rush delivery",
  "note.delay.rush_ends": "Rush delivery ending",
  "note.delay.backup_is_quicker": "The backup supplier's quicker delivery",
  "note.delay.backup_ends": "Back to your usual supplier",
  "note.delay.cover_the_gap": "Extra stock to cover the gap",
  "note.delay.back_to_normal": "Back to your normal stock",
  "note.delay.backup_costs": "The backup supplier's higher prices",
  "note.copycat.undercut": "The copycat's lower prices",
  "note.pricing.match_copycat": "You lowered your prices to match",
  "note.copycat.price_recovery": "Shoppers coming back at the lower price",
  "note.copycat.new_designs": "Cost of the new designs",
  "note.copycat.stand_out": "Your new designs setting you apart",
  "note.copycat.fresh_range": "A fresh range bringing in shoppers",
  "note.rewards.setup_cost": "Setting up the rewards program",
  "note.rewards.discount_cost": "Cost of rewards on every order",
  "note.rewards.retention": "More repeat customers",
  "note.rewards.pilot_cost": "Setting up the pilot",
  "note.rewards.pilot_discount_cost": "Cost of pilot rewards",
  "note.rewards.pilot_retention": "A few more repeat customers",

  // ─── Driver labels, re-worded for a store ────────────────────────────────
  "note.customers.market_growth": "The market is growing",
  "note.customers.awareness": "More people know about you",
  "note.customers.loyalty": "Repeat customers coming back",
  "note.customers.marketing": "Your ads",
  "note.customers.open_hours": "Your opening hours",
  "note.customers.stock_limit": "Not enough stock to fill every order",
  "note.customers.capacity_limit": "Not enough hands to make and pack every order",
  "note.revenue.volume": "Number of orders",
  "note.profit.revenue_volume": "Number of orders",
  "note.profit.cogs_volume": "Materials, shipping and fees for the orders sent",
  "note.profit.unit_cost": "Materials cost per item",
  "note.profit.rent": "Your sales channel's monthly fee",
  "note.profit.marketing": "Ad spend",
  "note.cash.one_off_cost": "Materials for a one-off sale",
  "note.cash.ingredients": "Materials",
  "note.cash.stock_purchases": "Stock you ordered",
  "note.cash.rent": "Your sales channel's monthly fee",
  "note.cash.marketing": "Ads",
  "note.awareness.marketing": "Your ads",
  "note.reputation.service": "How fast and reliably orders arrived",
  "note.loyalty.reputation": "Your reputation building repeat customers",
  "note.profit.shipping": "Shipping cost per order",
  "note.profit.order_fees": "Payment fees on each order",
  "note.profit.returns": "Orders sent back for a refund",
  "note.revenue.returns": "Orders sent back for a refund",

  // ─── Business Health ─────────────────────────────────────────────────────
  "health.operations.smooth": "Orders are going out on time.",
  "health.operations.busy": "You are busy, and orders are still going out on time.",
  "health.operations.strained":
    "Orders are taking about {waitMinutes} days to ship and some customers are cancelling.",
  "health.operations.overloaded":
    "You are swamped: orders take about {waitMinutes} days to ship and about {lostPct}% of orders are lost.",
  "health.how.operations":
    "How many days orders take to ship, how many orders are lost to cancellations, and whether your helpers are stretched past what they can pack, over the last three weeks.",

  // ─── Findings, re-worded for a store ─────────────────────────────────────
  "finding.lost_sales.check": "Orders lost",
  "finding.lost_sales.title": "Orders are being lost",
  "finding.lost_sales.explanation":
    "In the last {weeks} weeks about {lost} orders, {lostPct}% of all orders, were lost to cancellations.",
  "finding.lost_sales.evidence.lost_count": "About {lost} orders lost, {lostPct}% of all orders.",
  "finding.lost_sales.cause.at_capacity":
    "Your helpers are working at or beyond what they can pack.",
  "finding.lost_sales.cause.long_waits": "Orders are taking long to ship.",
  "finding.lost_sales.action.look_at_capacity":
    "Check whether you have enough hands to pack and send orders on time.",
  "finding.lost_sales.action.look_at_wait": "Look at what slows orders down.",
  "finding.lost_sales.impact":
    "At the average order of {perCustomerCents}, that is about {amount} in {weeks} weeks.",
  "finding.working_capital.cause.spent_ahead":
    "Money went into stock you bought ahead of selling it.",
  "finding.working_capital.action.look_at_stock_and_buying":
    "Look at how much stock you are holding and how fast it sells.",

  // ─── Concepts, re-worded for a store ─────────────────────────────────────
  "concept.gross_margin.beginner":
    "Gross margin shows how much is left from each order after paying for the materials, the shipping and the payment fee. It is smaller than it looks from the price alone.",
  "concept.fixed_vs_variable.beginner":
    "Some costs grow with every order you ship, like materials, shipping and payment fees. Others stay the same even in a slow week, like your platform fee and your helper's pay. Fixed costs are why a quiet week can hurt so much.",
  "concept.fixed_vs_variable.manager":
    "Variable costs were {variable}; fixed costs were {fixed}. Break-even needs about {breakeven} orders a week.",
  "concept.fixed_vs_variable.expert":
    "Contribution margin {contribution} per order against {fixed} fixed per week; break-even at {breakeven} orders.",
  "concept.capacity.beginner":
    "The people making and packing can only get so many orders out each day. Past that point, orders wait, customers get annoyed or cancel, and you lose sales even though demand is high.",
  "concept.capacity.manager":
    "Utilization was {utilization}. Orders took about {wait} days to ship and {lost} orders were lost.",
  "concept.capacity.expert":
    "Utilization {utilization}; ship time {wait} days; {lost} lost orders from the capacity constraint.",
  "concept.staffing_tradeoff.beginner":
    "Your team is both your biggest cost and how you get orders out. Cutting hours saves money now but can slow shipping and hurt morale. Paying more costs money but keeps people.",
  "concept.price_vs_demand.beginner":
    "Raising your price earns more from each order but can make some shoppers buy less or buy from someone else. The right price balances the two.",
};
