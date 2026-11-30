import { useEffect, useMemo, useRef } from "react";
import { Redirect } from "../components/Redirect";
import { PageHeader } from "../components/shell/AppShell";
import { ButtonLink } from "../components/ui/ButtonLink";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/States";
import { track } from "../lib/analytics";
import { attempts, conceptsThatCameUp, predictionSummary, turningPoints } from "../lib/debrief";
import type { PathOutcome } from "../lib/debrief";
import { formatMoney, formatPercent } from "../lib/format";
import { GOAL_COST_COVERAGE, breakEvenCoverage } from "../lib/goal";
import { useRun } from "../lib/GameContext";
import { eventText, findDefinition, optionTitle } from "../lib/present";
import { href, path } from "../lib/routes";

/**
 * The end-of-run debrief (UX_SPEC.md §24): what shaped the run, and what else could have
 * happened. Every "what if" is the engine's own replay of the same game with one decision
 * changed (see lib/debrief.ts). It never says which choice was right: it shows where each one
 * led, in the order the options were listed.
 */

const ended = (o: PathOutcome): string =>
  o.status === "bankrupt"
    ? `Ran out of cash in week ${o.weeks}`
    : `Made it through ${o.weeks} weeks`;

const share = (o: PathOutcome): string => (o.coverage === null ? "—" : formatPercent(o.coverage));

export function DebriefPage() {
  const { view } = useRun();
  const points = useMemo(
    () => (view.status === "running" ? [] : turningPoints(view)),
    // The run is rebuilt on every change; the saved run identifies it.
    [view.save],
  );
  const tries = useMemo(() => (view.status === "running" ? [] : attempts(view)), [view.save]);
  // Once per visit, also when development mode runs effects twice.
  const logged = useRef(false);
  useEffect(() => {
    if (logged.current || view.status === "running") return;
    logged.current = true;
    track("debrief_viewed", { status: view.status, weeks: view.results.length });
  }, []);
  if (view.status === "running") return <Redirect to={path.home} />;

  const { profile } = view;
  const bankrupt = view.status === "bankrupt";
  const coverage = breakEvenCoverage(view.snapshots);
  const concepts = conceptsThatCameUp(view);
  const predictions = predictionSummary(view);
  const half = (x: { judged: number; matched: number }) => `${x.matched} of ${x.judged}`;

  return (
    <>
      <PageHeader
        title="Debrief"
        description="What shaped your run, and what else could have happened."
        back={{ href: href.end, label: "Back to your results" }}
      />

      <Card title="Where you ended" headingLevel={2}>
        <dl className="gu-keyvalue">
          <div style={{ display: "contents" }}>
            <dt>How it ended</dt>
            <dd>
              {bankrupt
                ? `Ran out of cash in week ${view.results.length}`
                : `Made it through ${view.results.length} weeks`}
            </dd>
          </div>
          <div style={{ display: "contents" }}>
            <dt>Cash at the end</dt>
            <dd>{formatMoney(view.state.cash)}</dd>
          </div>
          <div style={{ display: "contents" }}>
            <dt>Sales against break-even</dt>
            <dd>{coverage === null ? "—" : formatPercent(coverage)}</dd>
          </div>
          <div style={{ display: "contents" }}>
            <dt>Your goal</dt>
            <dd>{formatPercent(GOAL_COST_COVERAGE)} of break-even</dd>
          </div>
        </dl>
        <p className="type-small muted">There is no grade. This is what your choices led to.</p>
      </Card>

      {tries.length > 0 ? (
        <section aria-labelledby="attempts" className="gu-stack gu-stack--tight">
          <h2 id="attempts" className="type-h2">
            Your attempts
          </h2>
          <Card>
            <table className="gu-compare">
              <caption>
                The same game with the same luck each time. Only what you chose is different.
              </caption>
              <thead>
                <tr>
                  <th scope="col">Attempt</th>
                  <th scope="col">How it ended</th>
                  <th scope="col" className="gu-compare__num">
                    Cash at the end
                  </th>
                  <th scope="col" className="gu-compare__num">
                    Sales against break-even
                  </th>
                </tr>
              </thead>
              <tbody>
                {tries.map((t) => (
                  <tr key={t.number} className={t.current ? "is-yours" : undefined}>
                    <th scope="row">
                      Attempt {t.number}
                      {t.current ? " (this one)" : ""}
                      {t.wentBackTo !== null ? `, then went back to week ${t.wentBackTo}` : ""}
                    </th>
                    <td>{ended(t.outcome)}</td>
                    <td className="gu-compare__num">{formatMoney(t.outcome.cash)}</td>
                    <td className="gu-compare__num">{share(t.outcome)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </section>
      ) : null}

      <section aria-labelledby="turning-points" className="gu-stack gu-stack--tight">
        <h2 id="turning-points" className="type-h2">
          Turning points
        </h2>
        <p className="type-small muted">
          The choices that changed the most, biggest first. Each shows where every option would have
          led, with everything else the same, including the luck. After a different choice later
          events can come out differently, and anything you did not answer goes ahead on its own.
        </p>
        {points.length === 0 ? (
          <EmptyState title="No single choice changed the outcome much" headingLevel={3}>
            {view.save.record.decisions.flat().length === 0
              ? "You did not make any choices this run, so there was nothing to compare."
              : "Each of your choices led to roughly the same place as its alternatives."}
          </EmptyState>
        ) : (
          points.map((point) => {
            const def = findDefinition(view.model, point.definitionId);
            if (!def) return null;
            const yours = point.alternatives.find((a) => a.chosen)!;
            return (
              <Card
                key={point.eventInstanceId}
                title={`Week ${point.week}: ${eventText(def, profile).title}`}
                headingLevel={3}
              >
                <table className="gu-compare">
                  <caption>You chose: {optionTitle(def, point.chosenOptionId, profile)}</caption>
                  <thead>
                    <tr>
                      <th scope="col">Option</th>
                      <th scope="col" className="gu-compare__num">
                        Cash at the end
                      </th>
                      <th scope="col" className="gu-compare__num">
                        Sales against break-even
                      </th>
                      <th scope="col" className="gu-compare__num">
                        Cash compared with yours
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {point.alternatives.map((alt) => (
                      <tr key={alt.optionId} className={alt.chosen ? "is-yours" : undefined}>
                        <th scope="row">
                          {optionTitle(def, alt.optionId, profile)}
                          {alt.chosen ? " (your choice)" : ""}
                          {alt.outcome.status === "bankrupt" && !alt.chosen
                            ? `, ran out of cash in week ${alt.outcome.weeks}`
                            : ""}
                        </th>
                        <td className="gu-compare__num">{formatMoney(alt.outcome.cash)}</td>
                        <td className="gu-compare__num">{share(alt.outcome)}</td>
                        <td className="gu-compare__num">
                          {alt.chosen
                            ? "—"
                            : formatMoney(alt.outcome.cash - yours.outcome.cash, { signed: true })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            );
          })
        )}
      </section>

      <section aria-labelledby="learned" className="gu-stack gu-stack--tight">
        <h2 id="learned" className="type-h2">
          What you learned
        </h2>
        {concepts.length === 0 ? (
          <p className="type-body">Not enough happened in this run to point to a business idea.</p>
        ) : (
          <>
            <p className="type-small muted">
              These business ideas explained the most about what happened in your run.
            </p>
            <div className="gu-grid gu-grid--cards">
              {concepts.map((c) => (
                <Card key={c.id} title={profile.t(`concept.${c.id}.title`)} headingLevel={3}>
                  <p className="type-body">{profile.t(`concept.${c.id}.beginner`)}</p>
                </Card>
              ))}
            </div>
          </>
        )}
        <Card title="Your predictions" headingLevel={3}>
          {predictions.made === 0 ? (
            <p className="type-body">
              You did not use the Predict step. Next time, try it: saying what you expect, before
              you see it, is how a feel for a business builds up.
            </p>
          ) : (
            <>
              <p className="type-body">
                You said what you expected on {predictions.made} decision
                {predictions.made === 1 ? "" : "s"}.{" "}
                {predictions.judged === 0
                  ? "None had played out far enough to check."
                  : `${predictions.matched} of the ${predictions.judged} we could check turned out as you expected.`}
              </p>
              {predictions.firstHalf.judged >= 2 && predictions.secondHalf.judged >= 2 ? (
                <p className="type-small muted">
                  In the first half of the run, {half(predictions.firstHalf)} matched; in the second
                  half, {half(predictions.secondHalf)}.
                </p>
              ) : null}
            </>
          )}
        </Card>
      </section>

      <section aria-labelledby="next" className="gu-stack gu-stack--tight">
        <h2 id="next" className="type-h2">
          What next
        </h2>
        <div className="gu-actions">
          <ButtonLink href={href.new} size="lg">
            Play again
          </ButtonLink>
          <ButtonLink href={href.end} variant="secondary">
            Go back to an earlier week
          </ButtonLink>
          <ButtonLink href={href.decisions} variant="ghost">
            Review your decisions
          </ButtonLink>
        </div>
        <p className="type-small muted">
          Play again lets you pick{" "}
          {profile.id === "online_store" ? "a different channel" : "a different place"} or budget.
        </p>
      </section>
    </>
  );
}
