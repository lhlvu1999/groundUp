/**
 * English display text. Everything the UI shows about events, options, trade-offs and
 * causal-trace drivers comes from here; the engine only produces keys (ENGINE_SPEC.md §3.4).
 * No generated text: the product works fully from these templates.
 *
 * Key families:
 *   event.<id>.title | .summary
 *   option.<event>.<option>
 *   tradeoff.<tag>
 *   note.<noteKey>          driver and effect labels; direction comes from the sign
 *   concept.<id>.title | .beginner | .manager | .expert
 *
 * Templates may contain {name} placeholders, filled by renderTemplate().
 */

import type { BusinessType } from "@groundup/engine";
import { onlineStoreStrings } from "./onlineStore/strings";

export const strings: Readonly<Record<string, string>> = {
  // ─── Events ──────────────────────────────────────────────────────────────
  "event.supplier_price_increase.title": "Coffee costs are increasing",
  "event.supplier_price_increase.summary":
    "Your supplier raised coffee bean prices by 11%. Each cup now costs you more to make.",
  "event.saturday_rush.title": "Saturday rush",
  "event.saturday_rush.summary":
    "A crowd is heading your way. Lines are forming and your team is stretched.",
  "event.barista_raise.title": "A barista asks for a raise",
  "event.barista_raise.summary":
    "One of your baristas says the work has been intense and asks to be paid more.",
  "event.competitor_promo.title": "A competitor opens nearby",
  "event.competitor_promo.summary":
    "A new coffee shop around the corner is running a heavy opening promotion. Some of your regulars are being pulled away.",
  "event.catering_order.title": "A big catering order",
  "event.catering_order.summary":
    "A local company wants a large catering order. It looks profitable, but they pay 30 days after delivery, and you buy the ingredients now.",
  "event.espresso_breakdown.title": "The espresso machine breaks",
  "event.espresso_breakdown.summary":
    "Your main espresso machine has stopped working. You need a plan before the next rush.",
  "event.cold_snap.title": "A cold snap",
  "event.cold_snap.summary":
    "Freezing weather is keeping people at home. Fewer people are walking in, though those who do want something hot.",
  "event.viral_review.title": "A bad review spreads",
  "event.viral_review.summary":
    "A customer's review about a long wait is getting shared widely. Your reputation has taken a hit.",
  "event.slow_week_payroll.title": "A slow week, with payroll due",
  "event.slow_week_payroll.summary":
    "Sales are well below normal this week, but rent and payroll are due as usual.",
  "event.loyalty_program.title": "A loyalty program proposal",
  "event.loyalty_program.summary":
    "You could reward repeat customers with a loyalty program. It builds regulars, but every reward costs you money.",

  // ─── Options ─────────────────────────────────────────────────────────────
  "option.supplier_price_increase.keep_price": "Keep your current price",
  "option.supplier_price_increase.raise_price": "Raise your price by 6%",
  "option.supplier_price_increase.switch_supplier": "Find another supplier",
  "option.supplier_price_increase.reduce_portion": "Make the portions slightly smaller",

  "option.saturday_rush.add_shift": "Add a Saturday shift (hire another person)",
  "option.saturday_rush.extend_hours": "Stay open longer with your current team",
  "option.saturday_rush.streamline_menu": "Simplify the menu to serve faster",
  "option.saturday_rush.do_nothing": "Do nothing",

  "option.barista_raise.grant": "Give the full raise",
  "option.barista_raise.partial": "Offer a smaller raise",
  "option.barista_raise.decline": "Say no for now",
  "option.barista_raise.schedule_perks": "Offer more flexible schedules instead",

  "option.competitor_promo.match_price": "Match their prices",
  "option.competitor_promo.loyalty_offer": "Reward your regulars with an offer",
  "option.competitor_promo.differentiate_quality": "Upgrade your beans and compete on quality",
  "option.competitor_promo.ignore": "Ignore them",

  "option.catering_order.accept_full": "Accept the full order on their terms",
  "option.catering_order.accept_with_deposit": "Accept a smaller price in exchange for a deposit",
  "option.catering_order.partial": "Accept only part of the order",
  "option.catering_order.decline": "Decline the order",

  "option.espresso_breakdown.repair_now": "Pay for an immediate repair",
  "option.espresso_breakdown.rent_machine": "Rent a machine",
  "option.espresso_breakdown.buy_new_financed": "Finance a new machine",
  "option.espresso_breakdown.limited_menu": "Run a limited menu and repair later",

  "option.cold_snap.promote_hot_drinks": "Promote hot drinks",
  "option.cold_snap.warm_up_the_shop": "Make the shop cozier",
  "option.cold_snap.do_nothing": "Do nothing",

  "option.viral_review.respond_publicly": "Reply publicly and apologize",
  "option.viral_review.offer_promotion": "Offer a promotion to win people back",
  "option.viral_review.improve_service": "Invest in staff training",
  "option.viral_review.ignore": "Ignore it",

  "option.slow_week_payroll.cut_hours": "Cut team hours",
  "option.slow_week_payroll.delay_supplier_payment": "Pay your supplier late",
  "option.slow_week_payroll.run_promo": "Run a promotion",
  "option.slow_week_payroll.wait_it_out": "Wait it out",

  "option.loyalty_program.launch": "Launch a full loyalty program",
  "option.loyalty_program.pilot_small": "Pilot a small version first",
  "option.loyalty_program.skip": "Skip it",

  // ─── Trade-off tags (qualitative, never numbers) ─────────────────────────
  "tradeoff.profit_down": "Profit falls",
  "tradeoff.customers_unchanged": "Customers unaffected",
  "tradeoff.margin_up": "Margin improves",
  "tradeoff.demand_risk": "Some customers may leave",
  "tradeoff.cost_down_later": "Lower cost, after a delay",
  "tradeoff.quality_risk": "Quality risk",
  "tradeoff.cost_down_now": "Lower cost right away",
  "tradeoff.customer_sentiment_risk": "Customers may notice",
  "tradeoff.capacity_up": "Serve more customers",
  "tradeoff.labor_cost_up": "Higher labor cost",
  "tradeoff.demand_up": "More customers come in",
  "tradeoff.staff_strain": "Strain on the team",
  "tradeoff.menu_choice_down": "Fewer menu choices",
  "tradeoff.wait_times_up": "Longer waits",
  "tradeoff.lost_sales_risk": "Risk of lost sales",
  "tradeoff.labor_cost_up_small": "Slightly higher labor cost",
  "tradeoff.morale_up": "Team morale improves",
  "tradeoff.morale_slightly_up": "Morale improves a little",
  "tradeoff.labor_cost_flat": "Labor cost unchanged",
  "tradeoff.morale_down": "Team morale drops",
  "tradeoff.turnover_risk": "Someone may leave",
  "tradeoff.flexibility_cost": "Scheduling is harder",
  "tradeoff.customers_protected": "Keeps customers",
  "tradeoff.margin_down": "Margin shrinks",
  "tradeoff.loyalty_up": "Regulars stay loyal",
  "tradeoff.upfront_cost": "Costs money now",
  "tradeoff.reputation_up": "Reputation improves",
  "tradeoff.cost_up": "Higher ingredient cost",
  "tradeoff.price_up_slightly": "Slightly higher prices",
  "tradeoff.traffic_down": "Fewer customers",
  "tradeoff.margin_kept": "Margin protected",
  "tradeoff.profit_up": "Profit rises",
  "tradeoff.cash_tied_up": "Cash tied up until they pay",
  "tradeoff.team_strain": "Strain on the team",
  "tradeoff.profit_up_smaller": "Smaller profit",
  "tradeoff.less_cash_tied_up": "Less cash tied up",
  "tradeoff.team_strain_small": "Some strain on the team",
  "tradeoff.profit_up_small": "Small profit",
  "tradeoff.cash_tied_up_small": "A little cash tied up",
  "tradeoff.no_risk": "No risk",
  "tradeoff.opportunity_missed": "Opportunity missed",
  "tradeoff.cost_now": "Costs money now",
  "tradeoff.short_disruption": "Brief disruption",
  "tradeoff.low_upfront": "Low upfront cost",
  "tradeoff.ongoing_cost": "Ongoing weekly cost",
  "tradeoff.better_equipment": "Better equipment",
  "tradeoff.debt": "Takes on debt",
  "tradeoff.sales_down": "Sales drop",
  "tradeoff.cheaper_repair_later": "Cheaper repair later",
  "tradeoff.traffic_recovers": "Customers come back",
  "tradeoff.reputation_up_later": "Reputation improves later",
  "tradeoff.no_cost": "No cost",
  "tradeoff.reputation_recovers": "Reputation recovers",
  "tradeoff.staff_time": "Takes staff time",
  "tradeoff.slow": "Works slowly",
  "tradeoff.traffic_up_briefly": "Brief rise in customers",
  "tradeoff.capacity_up_later": "Faster service later",
  "tradeoff.reputation_stays_low": "Reputation stays low",
  "tradeoff.labor_cost_down": "Lower labor cost",
  "tradeoff.capacity_down": "Serve fewer customers",
  "tradeoff.cash_now": "Cash right now",
  "tradeoff.pay_later": "Pay it later",
  "tradeoff.supplier_goodwill_risk": "Supplier may be less friendly",
  "tradeoff.traffic_up": "More customers",
  "tradeoff.no_change": "Nothing changes",
  "tradeoff.cash_squeezed": "Cash is squeezed",
  "tradeoff.retention_up": "More repeat customers",
  "tradeoff.retention_up_small": "A few more repeat customers",
  "tradeoff.margin_down_small": "Margin dips slightly",
  "tradeoff.low_risk": "Low risk",
  "tradeoff.no_retention_boost": "No extra repeat customers",

  // ─── Causal-trace driver labels (engine keys) ────────────────────────────
  "note.customers.market_growth": "The neighborhood is growing",
  "note.customers.awareness": "More people know about you",
  "note.customers.reputation": "Your reputation",
  "note.customers.loyalty": "Regulars coming back",
  "note.customers.price": "Your prices",
  "note.customers.marketing": "Your marketing",
  "note.customers.open_hours": "Your opening hours",
  "note.customers.season": "The time of year",
  "note.customers.noise": "Normal week-to-week variation",
  "note.customers.capacity_limit": "Not enough capacity to serve everyone",
  "note.customers.stock_limit": "Not enough stock to serve everyone",
  "note.customers.event_demand": "A temporary shift in demand",
  "note.customers.opening": "Opening week",
  "note.customers.rounding": "Rounding",
  "note.revenue.volume": "Number of customers",
  "note.revenue.price": "Your prices",
  "note.revenue.returns": "Orders sent back for a refund",
  "note.revenue.one_off": "A one-off sale",
  "note.revenue.one_off_rolloff": "Last week's one-off sale not repeating",
  "note.revenue.rounding": "Rounding",
  "note.profit.revenue_volume": "Number of customers",
  "note.profit.revenue_price": "Your prices",
  "note.profit.returns": "Orders sent back for a refund",
  "note.profit.one_off_revenue": "A one-off sale",
  "note.profit.one_off_revenue_rolloff": "Last week's one-off sale not repeating",
  "note.profit.cogs_volume": "Ingredients for the customers served",
  "note.profit.unit_cost": "Cost of each cup",
  "note.profit.shipping": "Shipping cost per order",
  "note.profit.order_fees": "Payment fees on each order",
  "note.profit.card_fees": "Card fees on each sale",
  "note.profit.one_off_cost": "Cost of a one-off sale",
  "note.profit.one_off_cost_rolloff": "Last week's one-off cost not repeating",
  "note.profit.labor_headcount": "Number of staff",
  "note.profit.labor_hours": "Staff hours",
  "note.profit.labor_wage": "Pay rates",
  "note.profit.labor": "Labor cost",
  "note.profit.rent": "Rent",
  "note.profit.other_fixed": "Other fixed costs",
  "note.profit.marketing": "Marketing spend",
  "note.profit.one_off_expense": "A one-off expense",
  "note.profit.one_off_expense_rolloff": "Last week's one-off expense not repeating",
  "note.profit.rounding": "Rounding",
  "note.cash.sales": "Sales to customers",
  "note.cash.returns": "Refunds to customers",
  "note.cash.receivable_collected": "A customer finally paid an invoice",
  "note.cash.payable_paid": "You paid a bill that was due",
  "note.cash.one_off_sale": "A one-off sale paid up front",
  "note.cash.one_off_cost": "Ingredients for a one-off sale",
  "note.cash.one_off_expense": "A one-off expense",
  "note.cash.other_cash": "Money in or out that is not sales or costs",
  "note.cash.ingredients": "Ingredients",
  "note.cash.stock_purchases": "Stock ordered",
  "note.cash.shipping": "Shipping",
  "note.cash.order_fees": "Payment fees",
  "note.cash.card_fees": "Card fees",
  "note.cash.labor": "Payroll",
  "note.cash.rent": "Rent",
  "note.cash.other_fixed": "Other fixed costs",
  "note.cash.marketing": "Marketing",
  "note.cash.rounding": "Rounding",

  "fixedline.utilities": "Utilities (power, water, gas)",
  "fixedline.insurance": "Insurance",
  "fixedline.pos_internet": "Till system and internet",
  "fixedline.accounting_licences": "Accounting, licences and permits",
  "fixedline.repairs_cleaning": "Repairs and cleaning supplies",
  "fixedline.everything_else": "Everything else",
  "note.awareness.marketing": "Your marketing",
  "note.awareness.word_of_mouth": "Word of mouth",
  "note.awareness.decay": "People forget over time",
  "note.awareness.rounding": "Rounding",
  "note.reputation.service": "How good the service was",
  "note.reputation.value": "How the price feels to customers",
  "note.reputation.rounding": "Rounding",
  "note.loyalty.reputation": "Your reputation building regulars",
  "note.loyalty.rounding": "Rounding",
  "note.morale.reversion": "Morale drifting back to normal",
  "note.morale.pay": "Pay compared with before",
  "note.morale.workload": "How busy the team has been",
  "note.morale.rounding": "Rounding",

  // ─── Effect labels (authored in events) ──────────────────────────────────
  "note.supplier.cost_up": "Supplier price increase",
  "note.pricing.raise": "You raised your price",
  "note.supplier.switch_savings": "Savings from the new supplier",
  "note.supplier.quality_risk": "Quality of the new supplier's beans",
  "note.portion.smaller": "Smaller portions",
  "note.portion.complaints": "Customers noticing smaller portions",
  "note.portion.loyalty": "Regulars noticing smaller portions",
  "note.rush.demand": "The Saturday crowd",
  "note.staffing.hire": "You hired another person",
  "note.hours.extend": "Longer opening hours",
  "note.hours.staff_longer": "Longer shifts for your team",
  "note.hours.morale": "Long shifts wearing on the team",
  "note.menu.faster": "A simpler menu serving faster",
  "note.menu.fewer_choices": "Regulars missing their favorites",
  "note.pay.raise_full": "The full raise",
  "note.pay.morale_boost": "The team feeling valued",
  "note.pay.raise_partial": "The smaller raise",
  "note.pay.morale_small": "The team feeling somewhat valued",
  "note.pay.morale_hit": "The team feeling overlooked",
  "note.pay.turnover": "A barista leaving",
  "note.pay.morale_perks": "More flexible schedules",
  "note.pay.flexible_schedules": "Scheduling being harder",
  "note.competitor.promo": "The competitor's promotion",
  "note.pricing.match_competitor": "You matched their prices",
  "note.offer.cost": "Cost of the regulars' offer",
  "note.offer.loyalty": "Regulars feeling rewarded",
  "note.quality.better_beans": "Pricier, better beans",
  "note.pricing.premium": "A slightly higher price",
  "note.quality.reputation": "Better coffee improving your reputation",
  "note.catering.full_order": "The full catering order",
  "note.catering.team_strain": "The team stretched by the big order",
  "note.catering.deposit": "The catering deposit",
  "note.catering.balance": "The rest of the catering payment",
  "note.catering.team_strain_small": "The team working extra on the order",
  "note.catering.partial_order": "Part of the catering order",
  "note.repair.paid": "The repair bill",
  "note.repair.downtime": "A day without the machine",
  "note.rental.setup": "Setting up the rental machine",
  "note.rental.weekly": "Weekly machine rental",
  "note.rental.downtime": "A short wait for the rental",
  "note.machine.down_payment": "The machine's down payment",
  "note.machine.loan_payments": "Weekly loan payments",
  "note.machine.faster": "The new machine working faster",
  "note.machine.downtime": "A few days without a machine",
  "note.limited.sales_drop": "A shorter menu",
  "note.limited.repair_later": "The delayed repair bill",
  "note.weather.fewer_walk_ins": "Freezing weather",
  "note.promo.hot_drinks_cost": "Cost of the hot drinks promotion",
  "note.promo.hot_drinks_demand": "The hot drinks promotion",
  "note.comfort.heaters_cost": "Cost of making the shop cozier",
  "note.comfort.reputation": "A cozier shop",
  "note.review.reputation_hit": "The viral review",
  "note.review.fewer_new_customers": "Fewer new customers after the review",
  "note.review.reply_staff_time": "Staff time spent replying",
  "note.review.public_reply": "Your public reply",
  "note.review.public_reply_loyalty": "Regulars appreciating your reply",
  "note.review.promotion_cost": "Cost of the win-back promotion",
  "note.review.promotion_goodwill": "Goodwill from the promotion",
  "note.review.promotion_traffic": "The promotion bringing people in",
  "note.review.training_cost": "Cost of staff training",
  "note.review.faster_service": "Faster service after training",
  "note.review.service_reputation": "Better service improving your reputation",
  "note.hours.cut": "Cutting team hours",
  "note.hours.morale_hit": "The team worried about fewer hours",
  "note.supplier.payment_deferred": "Delaying your supplier's payment",
  "note.supplier.payment_made": "Paying the supplier you delayed",
  "note.supplier.lost_discount": "Losing your supplier's discount",
  "note.promo.cost": "Cost of the promotion",
  "note.promo.traffic": "The promotion bringing people in",
  "note.slow.fewer_customers": "The slow week",
  "note.loyalty.setup_cost": "Setting up the loyalty program",
  "note.loyalty.reward_cost": "Cost of rewards on every sale",
  "note.loyalty.retention": "More repeat customers",
  "note.loyalty.pilot_cost": "Setting up the pilot",
  "note.loyalty.pilot_reward_cost": "Cost of pilot rewards",
  "note.loyalty.pilot_retention": "A few more repeat customers",

  // ─── Business Health (reason keys come from @groundup/metrics) ───────────
  "health.dimension.sales": "Sales",
  "health.dimension.profitability": "Profitability",
  "health.dimension.cash": "Cash",
  "health.dimension.operations": "Operations",
  "health.dimension.people": "People",
  "health.sales.growing": "Sales are up about {growthPct}% on the weeks before.",
  "health.sales.steady": "Sales are steady.",
  "health.sales.slipping": "Sales are down about {growthPct}% on the weeks before.",
  "health.profitability.profitable":
    "You keep about {netMarginPct}% of every dollar you earn as profit.",
  "health.profitability.thin":
    "You are close to break-even: about {netMarginPct}% of sales is left as profit.",
  "health.profitability.losing": "You are spending more than you earn.",
  "health.cash.comfortable": "Cash covers about {coverWeeks} weeks of fixed costs.",
  "health.cash.adequate": "Cash covers about {coverWeeks} weeks of fixed costs. Keep an eye on it.",
  "health.cash.tight": "Cash covers only about {coverWeeks} weeks of fixed costs.",
  "health.cash.critical": "Cash is nearly gone: it covers about {coverWeeks} weeks of fixed costs.",
  "health.operations.smooth": "Service is running smoothly.",
  "health.operations.busy": "You are busy, and service is holding up.",
  "health.operations.strained":
    "Waits are getting long (about {waitMinutes} minutes) and some customers are leaving.",
  "health.operations.overloaded":
    "The shop is overloaded: waits are about {waitMinutes} minutes and about {lostPct}% of customers leave.",
  "health.people.efficient": "Your team costs about {laborSharePct}% of sales, which is healthy.",
  "health.people.fair": "Your team costs about {laborSharePct}% of sales.",
  "health.people.heavy": "Your team costs about {laborSharePct}% of sales, which is a lot.",
  "health.capped.cash": "Low cash is holding your overall score down.",
  "health.capped.dimension": "One weak area is holding your overall score down.",
  "health.early": "Early days: scores settle after a few weeks of trading.",

  // ─── How Business Health is worked out (the numbers in this sheet come from @groundup/metrics) ─
  "health.how.link": "How is this calculated?",
  "health.how.title": "How your business health is worked out",
  "health.how.intro":
    "Your overall score blends five areas. Each is scored from 0 to 100 from your recent weeks. Nothing is guessed: an area with too little history is left out until there is enough.",
  "health.how.sales":
    "Whether {customers} and revenue are growing or slipping, comparing your latest weeks with the weeks just before. Steady sales still score well.",
  "health.how.profitability":
    "How much of your sales is left as profit, and how much is left from each sale before fixed costs, over the last four weeks.",
  "health.how.cash":
    "How many weeks of fixed costs your cash would cover, over the last four weeks. It scores lower if you are losing money and your cash is falling.",
  "health.how.operations":
    "How long customers wait, how many leave without being served, and whether your team is stretched past what it can handle, over the last three weeks.",
  "health.how.people":
    "What your team costs as a share of sales, and whether they are busy enough without being overworked. This needs about {weeks} weeks of trading before it means anything.",
  "health.how.weights":
    "The areas do not count equally. Cash counts the most, because cash is what ends a business.",
  "health.how.caps.title": "Two safety rules",
  "health.how.caps.cash":
    "If Cash scores below {below}, the overall score cannot go above {cap}, however well everything else is going.",
  "health.how.caps.dimension":
    "If any area scores below {below}, the overall score cannot go above {cap}.",
  "health.how.bands": "What the words mean",
  "health.how.trend":
    "The arrows compare each area with two weeks ago. A change of {points} points or more counts as improving or worsening.",
  "health.how.honest":
    "These are design targets chosen for this game, not facts about the real world. The point is to show which parts of a business pull the others up or down.",

  // ─── Findings (what the rules in @groundup/metrics saw; the numbers come from the rule) ──
  "finding.confidence.level.low": "Low",
  "finding.confidence.level.medium": "Medium",
  "finding.confidence.level.high": "High",
  "finding.confidence.few_weeks": "Only {weeks} weeks of figures so far.",
  "finding.confidence.enough_weeks": "{weeks} weeks of figures.",
  "finding.confidence.clear_signal": "The change is clear, not a close call.",
  "finding.confidence.close_call":
    "The change is close to the line, so an ordinary week could swing it.",
  "finding.confidence.own_history":
    "Compared with this business's own earlier weeks, not with a benchmark.",
  "finding.skipped": "{name} needs {needWeeks} weeks of figures. There are {haveWeeks} so far.",
  "finding.no_causes": "No single figure stands out as the cause.",

  "finding.unprofitable_growth.check": "Sales growth against profit",
  "finding.unprofitable_growth.title": "Sales are growing, but profit is falling",
  "finding.unprofitable_growth.explanation":
    "Over the last {weeks} weeks sales rose about {revenueGrowthPct}% on the {weeks} weeks before, but profit fell. This is profit before one-off costs, which say nothing about growth. More sales only help if what is left from them grows too.",
  "finding.unprofitable_growth.evidence.sales_up":
    "Sales are up about {revenueGrowthPct}% on the {weeks} weeks before.",
  "finding.unprofitable_growth.evidence.profit_down":
    "Profit before one-off costs over the same weeks went from {profitPrevCents} to {profitNowCents}.",
  "finding.unprofitable_growth.cause.materials_faster":
    "The cost of what you sell grew faster than sales did.",
  "finding.unprofitable_growth.cause.team_cost_up": "Your team cost more than in the weeks before.",
  "finding.unprofitable_growth.cause.marketing_up": "You spent more on advertising.",
  "finding.unprofitable_growth.action.look_at_costs": "Look at which costs grew the most.",
  "finding.unprofitable_growth.action.look_at_prices":
    "Check whether your prices still leave enough from each sale.",
  "finding.unprofitable_growth.action.look_at_spend":
    "Check whether what you spend to win sales is paying back.",
  "finding.unprofitable_growth.impact":
    "Profit before one-off costs was about {amount} lower than in the {weeks} weeks before.",

  "finding.labor_efficiency.check": "Team cost against sales",
  "finding.labor_efficiency.title": "Your team costs more of each sale than it used to",
  "finding.labor_efficiency.explanation":
    "Over the last {weeks} weeks your team cost about {shareNowPct}% of sales, up from about {shareBeforePct}% in the {baselineWeeks} weeks before.",
  "finding.labor_efficiency.evidence.share_now":
    "Team cost over the last {weeks} weeks: about {shareNowPct}% of sales.",
  "finding.labor_efficiency.evidence.share_before":
    "In the {baselineWeeks} weeks before: about {shareBeforePct}% of sales.",
  "finding.labor_efficiency.cause.sales_fell":
    "Sales per week are lower than before, so the same team cost is spread over less.",
  "finding.labor_efficiency.cause.team_cost_rose": "The team costs more per week than before.",
  "finding.labor_efficiency.action.look_at_hours":
    "Check whether the hours and team size match how busy you are.",
  "finding.labor_efficiency.action.look_at_sales": "Look at what changed in sales.",
  "finding.labor_efficiency.impact":
    "At the earlier share, your team would have cost about {amount} less over those {weeks} weeks.",

  "finding.cash_runway.check": "Cash on hand",
  "finding.cash_runway.title": "Cash could run short",
  "finding.cash_runway.explanation":
    "At the rate your business has been losing money, your cash would run out in a matter of weeks. This looks ahead from the last few weeks. It is not a forecast: sales, costs and your decisions can change it.",
  "finding.cash_runway.evidence.runway":
    "Runway: over the last {window} weeks the business lost about {lossPerWeekCents} a week. At that rate your {cashCents} lasts about {runwayWeeks} weeks. Under {runwayLimit} weeks raises this.",
  "finding.cash_runway.evidence.loss":
    "Over the last {window} weeks the business lost about {lossPerWeekCents} a week.",
  "finding.cash_runway.evidence.overdrawn": "Cash is below zero: {cashCents}.",
  "finding.cash_runway.action.look_at_fixed_costs":
    "Look at the costs that do not shrink when sales do.",
  "finding.cash_runway.action.look_at_cash_in": "Look at how quickly money comes in.",
  "finding.cash_runway.action.look_at_timing": "Look at when the big payments fall due.",

  "finding.working_capital.check": "Cash against profit",
  "finding.working_capital.title": "You are making a profit, but cash is going down",
  "finding.working_capital.explanation":
    "Over the last {weeks} weeks the business made a profit of {profitCents}, yet cash fell by {cashFallCents}. About {gapCents} left your cash in some way other than running costs.",
  "finding.working_capital.evidence.profit_up":
    "Profit over the last {weeks} weeks: {profitCents}.",
  "finding.working_capital.evidence.cash_down":
    "Cash over the same weeks: down {cashFallCents}, about {cashFallPct}%.",
  "finding.working_capital.cause.customers_paying_later": "Customers owe you more than before.",
  "finding.working_capital.cause.suppliers_paid_faster":
    "You owe suppliers less than before: you are paying them sooner.",
  "finding.working_capital.cause.spent_ahead":
    "Money went on something that is not a running cost, such as equipment or buying ahead.",
  "finding.working_capital.action.look_at_timing":
    "Look at when money comes in and when it goes out.",
  "finding.working_capital.action.look_at_stock_and_buying":
    "Look at what you bought ahead of using it.",
  "finding.working_capital.action.look_at_cash_in":
    "Look at whether people who owe you are paying on time.",
  "finding.working_capital.impact":
    "About {amount} more left your cash over {weeks} weeks than your profit explains.",

  "finding.lost_sales.check": "Customers lost",
  "finding.lost_sales.title": "Customers are leaving without being served",
  "finding.lost_sales.explanation":
    "In the last {weeks} weeks about {lost} customers, {lostPct}% of everyone who came, left without being served.",
  "finding.lost_sales.evidence.lost_count":
    "About {lost} customers lost, {lostPct}% of those who came.",
  "finding.lost_sales.cause.at_capacity": "Your team is working at or beyond what it can handle.",
  "finding.lost_sales.cause.long_waits": "Waits are long.",
  "finding.lost_sales.action.look_at_capacity":
    "Check whether you have enough hands at your busiest times.",
  "finding.lost_sales.action.look_at_wait": "Look at what slows service down.",
  "finding.lost_sales.impact":
    "At the average sale of {perCustomerCents}, that is about {amount} of sales in {weeks} weeks.",

  // ─── Concepts (PRODUCT_SPEC.md §10: three reading levels) ────────────────
  "concept.gross_margin.title": "Gross margin",
  "concept.gross_margin.beginner":
    "Gross margin shows how much money is left from each sale after paying for what went into the product.",
  "concept.gross_margin.manager": "Gross margin: {value}, compared with {previous} before.",
  "concept.gross_margin.expert": "GM {value}, {change} bps versus the prior period.",

  "concept.profit_vs_cash.title": "Profit versus cash",
  "concept.profit_vs_cash.beginner":
    "Profit is what you earned. Cash is the money actually in the bank. They can differ: if a customer pays you later, you have earned the money but you do not have it yet, and you may still need to pay your bills today.",
  "concept.profit_vs_cash.manager":
    "Profit {profit} this period, but cash moved {cash}. {receivables} is owed to you and not yet collected.",
  "concept.profit_vs_cash.expert":
    "Net income {profit}; change in cash {cash}; receivables {receivables}. The gap is working capital.",

  "concept.fixed_vs_variable.title": "Fixed and variable costs",
  "concept.fixed_vs_variable.beginner":
    "Some costs change with how much you sell, like ingredients. Others stay the same even in a slow week, like rent. Fixed costs are why a quiet week can hurt so much.",
  "concept.fixed_vs_variable.manager":
    "Variable costs were {variable}; fixed costs were {fixed}. Break-even needs about {breakeven} customers a week.",
  "concept.fixed_vs_variable.expert":
    "Contribution margin {contribution} per unit against {fixed} fixed per week; break-even at {breakeven} units.",

  "concept.capacity.title": "Capacity and service",
  "concept.capacity.beginner":
    "Your team can only serve so many customers an hour. Past that point, lines grow, people wait, and some walk away, even though demand is high.",
  "concept.capacity.manager":
    "Utilization was {utilization}. Average wait was {wait} minutes and {lost} customers were lost.",
  "concept.capacity.expert":
    "Utilization {utilization}; wait {wait} min; {lost} lost sales from the capacity constraint.",

  "concept.price_vs_demand.title": "Price and demand",
  "concept.price_vs_demand.beginner":
    "Raising your price earns more from each customer but can make some of them buy less or go elsewhere. The right price balances the two.",
  "concept.price_vs_demand.manager":
    "Price {price} ({change}); customers {customers} ({customerChange}).",
  "concept.price_vs_demand.expert":
    "Price change {change}; volume change {customerChange}; implied elasticity {elasticity}.",

  "concept.staffing_tradeoff.title": "Staffing trade-offs",
  "concept.staffing_tradeoff.beginner":
    "Your team is both your biggest cost and how you serve customers. Cutting hours saves money now but can slow service and hurt morale. Paying more costs money but keeps people.",
  "concept.staffing_tradeoff.manager": "Labor was {labor} ({share} of sales). Morale is {morale}.",
  "concept.staffing_tradeoff.expert":
    "Labor {share} of revenue; utilization {utilization}; morale signal {morale}.",

  "concept.stock_and_cash.title": "Stock and cash",
  "concept.stock_and_cash.beginner":
    "Stock is money you have already spent. You pay for materials when you order them, but you only get the money back when an item sells. Hold too little and you run out and lose orders. Hold too much and your cash sits on a shelf.",
  "concept.stock_and_cash.manager":
    "{held} of your money is in stock and on order. {lost} orders were lost to an empty shelf.",
  "concept.stock_and_cash.expert":
    "Inventory {held}; stock-outs {lost} units; order-up-to policy, lead time {lead} weeks.",

  "concept.card_fees.title": "What the card company takes",
  "concept.card_fees.beginner":
    "When a customer pays by card, the card company keeps a small share of the sale plus a few cents. It comes off every sale, so more customers means more fees, and a higher price means a slightly bigger fee on each one. What is left has to cover your costs.",
  "concept.card_fees.manager":
    "Card processing is a percentage of the sale plus a flat amount per sale. It sits with the other costs of each sale, so it lowers what each sale leaves before rent and wages.",
  "concept.card_fees.expert":
    "Processor fee per sale = rate x price + flat fee; a variable cost inside cost of goods, so it reduces gross margin and raises break-even sales.",

  "concept.order_economics.title": "What is left from each order",
  "concept.order_economics.beginner":
    "When someone pays you, only part of it is yours. Materials, shipping and the payment company take a share, and some orders come back for a refund. What is left has to cover your fixed costs and your ads.",
  "concept.order_economics.manager":
    "Each order brought in {price}; materials, shipping and fees took {cost}; about {returned} of orders came back.",
  "concept.order_economics.expert":
    "Revenue per order {price}; variable cost per order {cost}; return rate {returned}; the remainder is contribution.",
};

/**
 * Which concept each driver note can link to for an "explain this" action
 * (UX_SPEC.md §11). Notes not listed here have no concept link.
 */
export const noteConcepts: Readonly<Record<string, string>> = {
  "customers.price": "price_vs_demand",
  "revenue.price": "price_vs_demand",
  "profit.revenue_price": "price_vs_demand",
  "customers.capacity_limit": "capacity",
  "profit.unit_cost": "gross_margin",
  "profit.shipping": "order_economics",
  "profit.order_fees": "order_economics",
  "profit.card_fees": "card_fees",
  "profit.returns": "order_economics",
  "revenue.returns": "order_economics",
  "cash.returns": "order_economics",
  "customers.stock_limit": "stock_and_cash",
  "cash.stock_purchases": "stock_and_cash",
  "profit.cogs_volume": "gross_margin",
  "cash.receivable_collected": "profit_vs_cash",
  "cash.payable_paid": "profit_vs_cash",
  "profit.rent": "fixed_vs_variable",
  "profit.other_fixed": "fixed_vs_variable",
  "profit.labor_headcount": "staffing_tradeoff",
  "profit.labor_hours": "staffing_tradeoff",
  "profit.labor_wage": "staffing_tradeoff",
  "morale.workload": "staffing_tradeoff",
  "morale.pay": "staffing_tradeoff",
};

export const conceptIds = [
  "gross_margin",
  "profit_vs_cash",
  "fixed_vs_variable",
  "capacity",
  "price_vs_demand",
  "staffing_tradeoff",
  "order_economics",
  "card_fees",
  "stock_and_cash",
] as const;

export type ConceptId = (typeof conceptIds)[number];
export type ReadingLevel = "beginner" | "manager" | "expert";

/** Fills {name} placeholders. A placeholder with no value is left visible to expose bugs. */
export function renderTemplate(
  template: string,
  values: Readonly<Record<string, string | number>> = {},
): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = values[name];
    return value === undefined ? match : String(value);
  });
}

/** Looks up a string by key. Returns the key itself if missing so gaps are visible, not silent. */
export function text(key: string, values?: Readonly<Record<string, string | number>>): string {
  const template = strings[key];
  return template === undefined ? key : renderTemplate(template, values);
}

/**
 * Like `text`, for a given business: the store's own wording (and its overrides of coffee-worded
 * keys) wins, then the shared text. Coffee runs use `text` or `textFor("coffee_shop", ...)`, which
 * are identical.
 */
export function textFor(
  business: BusinessType,
  key: string,
  values?: Readonly<Record<string, string | number>>,
): string {
  const template =
    (business === "online_store" ? onlineStoreStrings[key] : undefined) ?? strings[key];
  return template === undefined ? key : renderTemplate(template, values);
}

export function conceptText(
  id: ConceptId,
  level: ReadingLevel,
  values?: Readonly<Record<string, string | number>>,
): string {
  return text(`concept.${id}.${level}`, values);
}
