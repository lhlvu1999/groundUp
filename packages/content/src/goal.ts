/**
 * The goal shown to every new player, for the 12-week run, which is a first quarter.
 *
 * The share of "break-even sales" the business should reach by the end of week 12: 1 would mean
 * sales cover the cost of running the shop, 0.5 half of it. It is a progress goal, not a profit
 * goal. Published benchmarks say a real new café takes many months to break even
 * (playtest/BENCHMARKS.md), so a profit goal in 12 weeks would be unrealistic, and the earlier
 * $10,000-a-month goal could not be reached even by a player who knew the luck in advance
 * (playtest/PROFIT_ANALYSIS.md).
 *
 * 80% was chosen from the balance tools (`pnpm --filter @groundup/balance balance:profit --summary --oracle`, 20 games per
 * location): at the Normal budget about 31% of typical bots and 53% of best play (which knows
 * the luck) reach it, so it is a real stretch but within reach. It is still a first question for
 * the realism reviewers. One place, so the app and the balance tools cannot drift apart.
 */
export const GOAL_COST_COVERAGE = 0.8;
