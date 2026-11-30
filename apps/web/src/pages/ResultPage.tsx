import { useState } from "react";
import type { ConceptId } from "@groundup/content";
import type { AppliedDecision, Effect, StepResult } from "@groundup/engine";
import { ConceptSheet } from "../components/ConceptSheet";
import { CauseBreakdown } from "../components/learning/CauseBreakdown";
import { MoneyTable } from "../components/learning/MoneyTable";
import { ReflectChips } from "../components/learning/ReflectChips";
import { PageHeader } from "../components/shell/AppShell";
import { ButtonLink } from "../components/ui/ButtonLink";
import { Card, MetricCard } from "../components/ui/Card";
import type { ChangeDirection } from "../components/ui/Card";
import { Callout, EmptyState } from "../components/ui/States";
import { track } from "../lib/analytics";
import { formatMoney, formatPercent, formatSigned } from "../lib/format";
import { useRun } from "../lib/GameContext";
import { VERDICT_TEXT, decisionContribution, judgePrediction } from "../lib/judge";
import { moneyTable } from "../lib/moneyTable";
import { eventText, findDefinition, optionTitle } from "../lib/present";
import { href } from "../lib/routes";
import { driverRows, summarizeEffect } from "../lib/traceAdapter";

const effectOf = (result: StepResult, metric: Effect["metric"]): Effect | undefined =>
  result.trace.effects.find((e) => e.metric === metric);

function change(
  delta: number,
  text: string,
  noun: string,
): { direction: ChangeDirection; text: string; srText: string } {
  const direction: ChangeDirection = delta > 0 ? "up" : delta < 0 ? "down" : "flat";
  return {
    direction,
    text: direction === "flat" ? "No change" : text,
    srText: direction === "flat" ? `${noun} did not change` : `${noun} ${direction} ${text}`,
  };
}

const PREDICT_WORD = {
  profit: { down: "lower", flat: "about the same", up: "higher" },
  customers: { down: "fewer", flat: "about the same", up: "more" },
} as const;

/**
 * "Here's what happened" (UX_SPEC.md §11): the week's results, why they happened (from the
 * engine's causal trace, never invented), how they compared with what the player expected,
 * and a moment to reflect. No grades: this is for learning.
 */
export function ResultPage() {
  const { game, view } = useRun();
  const { words } = view.profile;
  const result = view.lastResult;
  const [concept, setConcept] = useState<ConceptId | null>(null);

  if (!result) {
    return (
      <>
        <PageHeader title="Here's what happened" />
        <EmptyState
          title="Nothing has happened yet"
          headingLevel={2}
          action={<ButtonLink href={href.today}>Go to Today</ButtonLink>}
        >
          Finish your first week and the results will appear here.
        </EmptyState>
      </>
    );
  }

  const customers = effectOf(result, "customers");
  const revenue = effectOf(result, "revenue");
  const profit = effectOf(result, "profit");
  const cash = effectOf(result, "cash");
  const week = result.period.index + 1;
  const ended = view.status !== "running";
  const explain = (id: ConceptId) => {
    track("explain_opened", { concept: id });
    setConcept(id);
  };

  return (
    <>
      <PageHeader title="Here's what happened" description={`Week ${week}`} />

      {result.applied.length > 0 ? (
        <section aria-labelledby="your-decisions" className="gu-stack gu-stack--tight">
          <h2 id="your-decisions" className="type-h2">
            Your decisions
          </h2>
          <div className="gu-list">
            {result.applied.map((applied) => (
              <DecisionOutcome
                key={applied.eventInstanceId}
                applied={applied}
                result={result}
                reflection={view.save.reflections[applied.eventInstanceId]}
                onReflect={(choice) => game.reflect(applied.eventInstanceId, choice)}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="results" className="gu-stack gu-stack--tight">
        <h2 id="results" className="type-h2">
          How the week went
        </h2>
        <div className="gu-grid gu-grid--metrics">
          {customers ? (
            <MetricCard
              label={words.customers}
              value={customers.after.toLocaleString("en-US")}
              {...(customers.before > 0
                ? {
                    change: change(
                      customers.delta,
                      formatPercent(Math.abs(customers.delta / customers.before)),
                      words.customersLower,
                    ),
                  }
                : {})}
            />
          ) : null}
          {revenue ? (
            <MetricCard
              label="Revenue"
              value={formatMoney(revenue.after, { compact: true })}
              {...(revenue.before > 0
                ? {
                    change: change(
                      revenue.delta,
                      formatPercent(Math.abs(revenue.delta / revenue.before)),
                      "revenue",
                    ),
                  }
                : {})}
            />
          ) : null}
          {profit ? (
            <MetricCard
              label="Profit"
              value={formatMoney(profit.after, { compact: true })}
              change={change(
                profit.delta,
                formatMoney(Math.abs(profit.delta), { compact: true }),
                "profit",
              )}
            />
          ) : null}
          {cash ? (
            <MetricCard
              label="Cash"
              value={formatMoney(cash.after)}
              change={change(
                cash.delta,
                formatMoney(Math.abs(cash.delta), { compact: true }),
                "cash",
              )}
            />
          ) : null}
        </div>
      </section>

      {result.state.last ? (
        <section aria-labelledby="money" className="gu-stack gu-stack--tight">
          <h2 id="money" className="type-h2">
            Where the money went
          </h2>
          <MoneyTable
            data={moneyTable(result.state.last, view.model.params, view.profile)}
            onOpen={() => track("money_table_opened")}
          />
        </section>
      ) : null}

      <section aria-labelledby="why" className="gu-stack gu-stack--tight">
        <h2 id="why" className="type-h2">
          Why it happened
        </h2>
        <p className="type-small muted">
          These come straight from the simulation: each bar is how much one thing added to or took
          away from the number.
        </p>
        <div className="gu-grid gu-grid--cards">
          {[customers, profit, cash].map((effect) =>
            effect ? (
              <Card key={effect.metric}>
                <CauseBreakdown
                  title={
                    effect.metric === "customers"
                      ? words.customers
                      : effect.metric === "profit"
                        ? "Profit"
                        : "Cash"
                  }
                  headingLevel={3}
                  summary={summarizeEffect(effect, driverRows(effect, view.profile), view.profile)}
                  rows={driverRows(effect, view.profile)}
                  onExplain={explain}
                />
              </Card>
            ) : null,
          )}
        </div>
      </section>

      {!ended && result.newEvents.length > 0 ? (
        <Callout>
          {result.newEvents.length === 1
            ? "1 new thing needs your attention."
            : `${result.newEvents.length} new things need your attention.`}
        </Callout>
      ) : null}

      <div className="gu-actions">
        <ButtonLink href={ended ? href.end : href.home} size="lg">
          {ended ? "See how it went" : "Continue"}
        </ButtonLink>
        <ButtonLink href={href.decisions} variant="ghost">
          Review your decisions
        </ButtonLink>
      </div>

      <ConceptSheet concept={concept} onClose={() => setConcept(null)} business={view.profile} />
    </>
  );
}

function DecisionOutcome({
  applied,
  result,
  reflection,
  onReflect,
}: {
  applied: AppliedDecision;
  result: StepResult;
  reflection: Parameters<typeof ReflectChips>[0]["value"];
  onReflect: Parameters<typeof ReflectChips>[0]["onChange"];
}) {
  const { view } = useRun();
  const def = findDefinition(view.model, applied.definitionId);
  if (!def) return null;

  const sourceId = `${def.id}:${applied.optionId}`;
  const judgement = judgePrediction({
    prediction: applied.prediction,
    result,
    decisionSourceId: sourceId,
  });
  const profitEffect = effectOf(result, "profit");
  const customersEffect = effectOf(result, "customers");
  const profitAmount = decisionContribution(profitEffect, sourceId);
  const customerPts =
    customersEffect && customersEffect.before > 0
      ? (decisionContribution(customersEffect, sourceId) / customersEffect.before) * 100
      : 0;

  return (
    <Card title={eventText(def, view.profile).title} headingLevel={3} className="gu-list-card">
      <p className="type-body">
        {applied.automatic ? (
          <>
            Time ran out, so <strong>{optionTitle(def, applied.optionId, view.profile)}</strong>{" "}
            went ahead.
          </>
        ) : (
          <>
            You chose: <strong>{optionTitle(def, applied.optionId, view.profile)}</strong>
          </>
        )}
      </p>

      {!applied.automatic && !judgement.arrivesLater ? (
        <p className="type-small">
          What this decision did this week: profit {formatMoney(profitAmount, { signed: true })},
          {view.profile.words.customersLower} {formatSigned(customerPts, 1)} pts.
        </p>
      ) : null}

      {!applied.automatic && judgement.arrivesLater ? (
        <p className="type-small muted">
          This decision&rsquo;s effects arrive in a later week, so there is nothing to see yet.
        </p>
      ) : null}

      {applied.prediction && (judgement.profit || judgement.customers) ? (
        <div className="gu-stack gu-stack--tight">
          <p className="type-small">
            <strong>You expected:</strong>{" "}
            {[
              judgement.profit ? `profit ${PREDICT_WORD.profit[judgement.profit.predicted]}` : null,
              judgement.customers
                ? `${PREDICT_WORD.customers[judgement.customers.predicted]} ${view.profile.words.customersLower}`
                : null,
            ]
              .filter(Boolean)
              .join(", ")}
            .
          </p>
          {judgement.verdict ? (
            <p className="type-small">{VERDICT_TEXT[judgement.verdict]}</p>
          ) : null}
        </div>
      ) : null}

      {!applied.automatic ? <ReflectChips value={reflection} onChange={onReflect} /> : null}
    </Card>
  );
}
