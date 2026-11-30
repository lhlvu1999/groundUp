import { useState } from "react";
import type { HealthDimensionId } from "@groundup/metrics";
import { HEALTH_DIMENSIONS } from "@groundup/metrics";
import { EventSummary } from "../components/EventSummary";
import { HealthSheet } from "../components/HealthSheet";
import { PageHeader } from "../components/shell/AppShell";
import { ButtonLink } from "../components/ui/ButtonLink";
import { Card, HealthCard, MetricCard } from "../components/ui/Card";
import type { ChangeDirection } from "../components/ui/Card";
import { Progress } from "../components/ui/Progress";
import { Callout, EmptyState, NotEnoughData } from "../components/ui/States";
import { track } from "../lib/analytics";
import { formatMoney, formatPercent } from "../lib/format";
import { GOAL_COST_COVERAGE, breakEvenCoverage } from "../lib/goal";
import { useRun } from "../lib/GameContext";
import { dimensionName, healthReasonText, STATUS_LABEL } from "../lib/present";
import { navigate } from "../lib/router";
import { href, path } from "../lib/routes";
import type { GameView } from "../lib/game";

type Change = { direction: ChangeDirection; text: string; srText: string };

function direction(delta: number): ChangeDirection {
  return delta > 0 ? "up" : delta < 0 ? "down" : "flat";
}

/** "12%" with a spoken phrase, or null when there is nothing to compare with. */
function percentChange(current: number, previous: number | undefined): Change | null {
  if (previous === undefined || previous <= 0) return null;
  const ratio = current / previous - 1;
  const d = direction(Math.abs(ratio) < 0.005 ? 0 : ratio);
  const pct = formatPercent(Math.abs(ratio));
  return {
    direction: d,
    text: d === "flat" ? "No change" : pct,
    srText: d === "flat" ? "no change on last week" : `${d} ${pct} on last week`,
  };
}

function moneyChange(delta: number): Change {
  const d = direction(delta);
  const amount = formatMoney(Math.abs(delta), { compact: true });
  return {
    direction: d,
    text: d === "flat" ? "No change" : amount,
    srText: d === "flat" ? "no change on last week" : `${d} ${amount} on last week`,
  };
}

const DIMENSION_WAIT: Partial<Record<HealthDimensionId, string>> = {
  sales: "Sales need at least two weeks of trading to compare.",
  people: "Staffing costs only mean something once sales settle, after about four weeks.",
};

export function HomePage() {
  const { view } = useRun();
  const { words } = view.profile;
  const last = view.snapshots[view.snapshots.length - 1];
  const previous = view.snapshots[view.snapshots.length - 2];
  const waiting = view.undecided.length + view.deferred.length;
  const ended = view.status !== "running";

  const startingCash = view.initialState.cash;
  const cashDelta = last ? view.state.cash - (previous?.metrics.cash ?? startingCash) : null;

  return (
    <>
      <PageHeader
        title="Home"
        description={
          last
            ? "How your business is doing, and what needs your attention."
            : "Your doors are open. Finish the week to see how it goes. If something needs a decision, it will appear under Today."
        }
      />

      {ended ? (
        <Callout tone="warn">
          This run has finished. <a href={href.end}>See how it went</a>.
        </Callout>
      ) : (
        <Card title="Today" headingLevel={2} icon="decisions">
          <p className="type-h3">
            {waiting === 0
              ? "Nothing needs your attention."
              : waiting === 1
                ? "1 thing needs your attention."
                : `${waiting} things need your attention.`}
          </p>
          <div>
            <ButtonLink href={href.today} size="lg">
              {waiting === 0 ? "Finish Your Week" : "Start Your Day"}
            </ButtonLink>
          </div>
        </Card>
      )}

      <div className="gu-grid gu-grid--metrics" role="group" aria-label="Key numbers">
        <MetricCard
          label="Cash"
          value={formatMoney(view.state.cash)}
          {...(cashDelta !== null ? { change: moneyChange(cashDelta) } : {})}
        />
        <MetricCard
          label="Revenue"
          value={last ? formatMoney(last.metrics.revenue ?? 0, { compact: true }) : "—"}
          {...(last && percentChange(last.metrics.revenue ?? 0, previous?.metrics.revenue)
            ? {
                change: percentChange(
                  last.metrics.revenue ?? 0,
                  previous?.metrics.revenue,
                ) as Change,
              }
            : {})}
          {...(!last ? { note: "After your first week" } : {})}
        />
        <MetricCard
          label="Profit"
          value={last ? formatMoney(last.metrics.profit ?? 0, { compact: true }) : "—"}
          {...(last && previous
            ? { change: moneyChange((last.metrics.profit ?? 0) - (previous.metrics.profit ?? 0)) }
            : {})}
          {...(!last ? { note: "After your first week" } : {})}
        />
        <MetricCard
          label={words.customers}
          value={last ? (last.metrics.customers ?? 0).toLocaleString("en-US") : "—"}
          {...(last && percentChange(last.metrics.customers ?? 0, previous?.metrics.customers)
            ? {
                change: percentChange(
                  last.metrics.customers ?? 0,
                  previous?.metrics.customers,
                ) as Change,
              }
            : {})}
          note={last ? "Last week" : "After your first week"}
        />
        {view.state.stock ? (
          <MetricCard
            label="Stock"
            value={`${view.state.stock.units} items`}
            note={`${formatMoney(view.state.stock.value, { compact: true })} tied up in stock`}
          />
        ) : null}
      </div>

      <NeedsAttention view={view} />

      <BusinessHealth view={view} />

      <GoalCard view={view} />

      {view.lastResult ? (
        <p>
          <a className="gu-back" href={href.result}>
            See what happened last week
          </a>
        </p>
      ) : null}
    </>
  );
}

function NeedsAttention({ view }: { view: GameView }) {
  const items = [...view.undecided, ...view.deferred].slice(0, 3);
  if (view.status !== "running") return null;
  return (
    <section aria-labelledby="needs-attention" className="gu-stack gu-stack--tight">
      <h2 id="needs-attention" className="type-h2">
        Needs your attention
      </h2>
      {items.length === 0 ? (
        <EmptyState title="All clear for now" headingLevel={3}>
          New events appear here as your business runs. When you are ready, finish the week to see
          what happens.
        </EmptyState>
      ) : (
        <div className="gu-grid gu-grid--cards">
          {items.map((event) => (
            <EventSummary
              key={event.instanceId}
              view={view}
              event={event}
              headingLevel={3}
              onAction={() => navigate(path.event(event.instanceId))}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function BusinessHealth({ view }: { view: GameView }) {
  const { health } = view;
  const t = view.profile.t;
  const [explaining, setExplaining] = useState(false);
  const overall = health.overall;
  const cappedText =
    overall.cappedBy === "cash"
      ? t("health.capped.cash")
      : overall.cappedBy === "dimension"
        ? t("health.capped.dimension")
        : null;

  return (
    <section aria-labelledby="business-health" className="gu-stack gu-stack--tight">
      <h2 id="business-health" className="type-h2">
        Business health
      </h2>

      <Card>
        {overall.score === null ? (
          <p className="type-body">
            We can score your business after your first week of trading. Until then there is nothing
            honest to measure.
          </p>
        ) : (
          <>
            <p className="type-kpi">
              {overall.score}
              <span className="type-body muted"> / 100</span>
            </p>
            <Progress
              label="Overall health"
              value={overall.score}
              valueText={overall.status ? STATUS_LABEL[overall.status] : ""}
            />
            {cappedText ? <p className="type-small">{cappedText}</p> : null}
            {health.provisional ? <p className="type-small muted">{t("health.early")}</p> : null}
            {overall.coverage.used < overall.coverage.total ? (
              <p className="type-caption muted">
                Based on {overall.coverage.used} of {overall.coverage.total} areas. The rest need
                more weeks of trading.
              </p>
            ) : null}
          </>
        )}
      </Card>

      <p className="type-small">
        <button
          type="button"
          className="gu-linkish gu-hit"
          onClick={() => {
            track("health_sheet_opened", { weeks: view.results.length });
            setExplaining(true);
          }}
        >
          {t("health.how.link")}
        </button>
      </p>
      <HealthSheet open={explaining} onClose={() => setExplaining(false)} business={view.profile} />

      {overall.score !== null ? (
        <div className="gu-grid gu-grid--cards">
          {HEALTH_DIMENSIONS.map((id) => {
            const dim = health.dimensions[id];
            const name = dimensionName(id, view.profile);
            if (dim.score === null || dim.status === null) {
              return (
                <NotEnoughData key={id} name={name}>
                  {DIMENSION_WAIT[id] ?? "Needs more data."}
                </NotEnoughData>
              );
            }
            return (
              <HealthCard
                key={id}
                dimension={name}
                status={dim.status}
                score={dim.score}
                {...(dim.trend ? { trend: dim.trend } : {})}
                {...(dim.reason ? { reason: healthReasonText(dim.reason, view.profile) } : {})}
              />
            );
          })}
        </div>
      ) : null}
    </section>
  );
}

function GoalCard({ view }: { view: GameView }) {
  const coverage = breakEvenCoverage(view.snapshots);
  return (
    <Card title="Your goal" headingLevel={2} icon="info">
      <Progress
        label={`Bring sales up to ${formatPercent(GOAL_COST_COVERAGE)} of break-even`}
        value={Math.max(0, (coverage ?? 0) * 100)}
        max={GOAL_COST_COVERAGE * 100}
        valueText={
          coverage === null
            ? "After your first week"
            : coverage >= 1
              ? "Sales now cover your costs"
              : `Sales are at ${formatPercent(coverage)} of break-even`
        }
      />
      <p className="type-small muted">
        Break-even is when sales cover everything the {view.profile.words.place} costs to run. New{" "}
        {view.profile.words.place}s usually start well below it, so the direction matters most. This
        looks at your last four weeks.
      </p>
    </Card>
  );
}
