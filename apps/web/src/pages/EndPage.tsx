import { useState } from "react";
import type { ConceptId } from "@groundup/content";
import { ConceptSheet } from "../components/ConceptSheet";
import { ShareCard } from "../components/ShareCard";
import { Redirect } from "../components/Redirect";
import { CauseBreakdown } from "../components/learning/CauseBreakdown";
import { PageHeader } from "../components/shell/AppShell";
import { ButtonLink } from "../components/ui/ButtonLink";
import { Card, MetricCard } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { SelectField } from "../components/ui/Field";
import { track } from "../lib/analytics";
import { formatMoney, formatPercent } from "../lib/format";
import { GOAL_COST_COVERAGE, breakEvenCoverage, monthlyRunRate } from "../lib/goal";
import { useRun } from "../lib/GameContext";
import { path, href } from "../lib/routes";
import { combineEffects, driverRows } from "../lib/traceAdapter";
import { STATUS_LABEL } from "../lib/present";
import type { BusinessProfile } from "../lib/business";
import type { Effect } from "@groundup/engine";

/**
 * The end of a run (Stage 0 version). Running out of cash is a learning moment, not a game
 * over screen. It shows the outcome, the key numbers, and what shaped the result, using the
 * same causal trace as every other screen. Rewind and the full debrief arrive in Stage 1.
 */
export function EndPage() {
  const { game, view } = useRun();
  const { words } = view.profile;
  const [concept, setConcept] = useState<ConceptId | null>(null);
  // Where to go back to: by default the first week in which the player actually chose something,
  // which is the first place a different choice could change anything.
  const firstChoice = view.results.findIndex((r) => r.applied.some((a) => !a.automatic)) + 1;
  const [rewindWeek, setRewindWeek] = useState(String(firstChoice > 0 ? firstChoice : 1));

  if (view.status === "running") return <Redirect to={path.home} />;

  const bankrupt = view.status === "bankrupt";
  const weeks = view.results.length;
  const last = view.snapshots[view.snapshots.length - 1];
  const rate = monthlyRunRate(view.snapshots);
  const coverage = breakEvenCoverage(view.snapshots);
  const reachedGoal = coverage !== null && coverage >= GOAL_COST_COVERAGE;
  const recentProfit = view.snapshots
    .slice(-4)
    .reduce((acc, s) => acc + (s.metrics.profit ?? 0), 0);

  const collect = (metric: Effect["metric"]) =>
    combineEffects(
      view.results
        .map((r) => r.trace.effects.find((e) => e.metric === metric))
        .filter((e): e is Effect => Boolean(e)),
    );
  const profit = collect("profit");
  const cash = collect("cash");
  const explain = (id: ConceptId) => {
    track("explain_opened", { concept: id });
    setConcept(id);
  };

  return (
    <>
      <PageHeader
        title={bankrupt ? "Your business ran out of cash" : `You made it through ${weeks} weeks`}
        description={
          bankrupt
            ? `The money ran out in week ${weeks}. That is a real way for a business to end, and a useful thing to understand.`
            : `${view.state.businessName} is still open.`
        }
      />

      <Card title="How it ended" headingLevel={2}>
        {bankrupt ? (
          <>
            <p className="type-body">
              {recentProfit > 0
                ? "Your business was earning a profit in its last weeks, but cash still ran out. Profit and cash are different: money can be owed to you, or tied up, long before it reaches your account."
                : "More money was going out than coming in, and the cash you started with ran out before sales caught up."}
            </p>
            <p className="type-small muted">
              Looking at where the money went, below, shows what to try differently next time.
            </p>
          </>
        ) : (
          <>
            <p className="type-body">
              {coverage === null
                ? "There was not enough trading to measure."
                : coverage >= 1
                  ? `You reached break-even: in the last few weeks your sales covered all of your costs. Your goal for this first quarter was ${formatPercent(GOAL_COST_COVERAGE)} of break-even.`
                  : reachedGoal
                    ? `You reached your goal: in the last few weeks your sales were at ${formatPercent(coverage)} of break-even, and your goal was ${formatPercent(GOAL_COST_COVERAGE)}.`
                    : `In the last few weeks your sales were at ${formatPercent(coverage)} of what you need to break even. Your goal was ${formatPercent(GOAL_COST_COVERAGE)}. ${words.slowToBreakEven}`}
            </p>
            <p className="type-small muted">
              There is no grade. The point is to see what your choices did, and why.
            </p>
          </>
        )}
      </Card>

      <section aria-labelledby="key-numbers" className="gu-stack gu-stack--tight">
        <h2 id="key-numbers" className="type-h2">
          Where you ended
        </h2>
        <div className="gu-grid gu-grid--metrics">
          <MetricCard label="Cash" value={formatMoney(view.state.cash)} />
          <MetricCard
            label="Sales vs break-even"
            value={coverage === null ? "—" : formatPercent(coverage)}
            note="Last four weeks"
          />
          <MetricCard
            label="Profit per month, at this pace"
            value={rate === null ? "—" : formatMoney(rate, { compact: true })}
          />
          <MetricCard
            label={words.customers}
            value={last ? (last.metrics.customers ?? 0).toLocaleString("en-US") : "—"}
            note="Last week"
          />
          <MetricCard
            label="Business health"
            value={view.health.overall.score === null ? "—" : String(view.health.overall.score)}
            {...(view.health.overall.status
              ? { note: STATUS_LABEL[view.health.overall.status] }
              : {})}
          />
        </div>
      </section>

      <section aria-labelledby="shaped" className="gu-stack gu-stack--tight">
        <h2 id="shaped" className="type-h2">
          What shaped your run
        </h2>
        <p className="type-small muted">
          Every week&rsquo;s changes added up. Each bar is how much one thing added to, or took away
          from, where you ended.
        </p>
        <div className="gu-grid gu-grid--cards">
          {[profit, cash].map((effect) =>
            effect ? (
              <Card key={effect.metric}>
                <CauseBreakdown
                  title={effect.metric === "profit" ? "Your last week's profit" : "Your cash"}
                  headingLevel={3}
                  summary={endSummary(effect, view.initialState.cash, view.profile)}
                  rows={driverRows(effect, view.profile)}
                  initialCount={5}
                  onExplain={explain}
                />
              </Card>
            ) : null,
          )}
        </div>
      </section>

      <Card title="Try a different path" headingLevel={2} icon="info">
        <div className="gu-stack gu-stack--tight">
          <p className="type-body">
            Go back to the start of any week and choose differently. It is the same game with the
            same luck, so anything that changes is down to your choices. The weeks before the one
            you pick stay exactly as they were.
          </p>
          <SelectField
            label="Go back to the start of"
            value={rewindWeek}
            onChange={(event) => setRewindWeek(event.target.value)}
            options={view.results.map((_, i) => ({
              value: String(i + 1),
              label: i === 0 ? "Week 1 (the very beginning)" : `Week ${i + 1}`,
            }))}
            helper="A run you go back in is for practice, so it is not offered for sharing."
          />
          <div>
            <Button variant="secondary" onClick={() => game.rewind(Number(rewindWeek))}>
              Go back and try again
            </Button>
          </div>
        </div>
      </Card>

      <ShareCard save={view.save} />

      <div className="gu-actions">
        <ButtonLink href={href.debrief} size="lg">
          See your debrief
        </ButtonLink>
        <ButtonLink href={href.new} variant="secondary">
          Play again
        </ButtonLink>
        <ButtonLink href={href.decisions} variant="secondary">
          Review your decisions
        </ButtonLink>
        <ButtonLink href={href.welcome} variant="ghost">
          Back to start
        </ButtonLink>
        <ButtonLink href={href.export} variant="ghost">
          Export (for playtests)
        </ButtonLink>
      </div>

      <ConceptSheet concept={concept} onClose={() => setConcept(null)} business={view.profile} />
    </>
  );
}

/**
 * A plain statement of where the player ended, not a "rose" or "fell" sentence: these effects
 * add up every week from the start, so they are totals.
 */
function endSummary(effect: Effect, startingCash: number, business: BusinessProfile): string {
  const top = driverRows(effect, business).find(
    (r) => Math.sign(r.value) === Math.sign(effect.delta),
  );
  const because = top ? ` Biggest driver: ${top.label}.` : "";
  if (effect.metric === "cash") {
    return `You started with ${formatMoney(startingCash)} and ended with ${formatMoney(effect.after)}.${because}`;
  }
  return `Your last week's profit was ${formatMoney(effect.after, { signed: true })}.${because}`;
}
