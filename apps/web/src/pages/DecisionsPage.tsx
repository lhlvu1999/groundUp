import { EventSummary } from "../components/EventSummary";
import { PageHeader } from "../components/shell/AppShell";
import { Badge } from "../components/ui/Badge";
import { ButtonLink } from "../components/ui/ButtonLink";
import { Card } from "../components/ui/Card";
import { EmptyState } from "../components/ui/States";
import { formatMoney, formatPercent } from "../lib/format";
import { REFLECT_CHOICES } from "../lib/game";
import { useRun } from "../lib/GameContext";
import { judgePrediction, VERDICT_TEXT } from "../lib/judge";
import { eventText, findDefinition, optionTitle } from "../lib/present";
import { navigate } from "../lib/router";
import { href, path } from "../lib/routes";

/**
 * Decisions: what still needs deciding, and what was decided before and how it went
 * (UX_SPEC.md §15). The outcome shown is what the decision did in the week it took effect;
 * effects that land later are covered by the week they land in.
 */
export function DecisionsPage() {
  const { view } = useRun();
  const open = [...view.undecided, ...view.deferred];

  const history = [...view.results]
    .reverse()
    .flatMap((result) => result.applied.map((applied) => ({ result, applied })));

  return (
    <>
      <PageHeader
        title="Decisions"
        description="What needs a decision, and what you decided before."
      />

      <section aria-labelledby="needs-decision" className="gu-stack gu-stack--tight">
        <h2 id="needs-decision" className="type-h2">
          Needs a decision
        </h2>
        {open.length === 0 ? (
          <EmptyState
            title={view.status === "running" ? "Nothing is waiting" : "Nothing is waiting any more"}
            headingLevel={3}
            {...(view.status === "running"
              ? {
                  action: (
                    <ButtonLink href={href.today} variant="secondary">
                      View Today
                    </ButtonLink>
                  ),
                }
              : {})}
          >
            New events appear here when they need you.
          </EmptyState>
        ) : (
          <div className="gu-grid gu-grid--cards">
            {open.map((event) => (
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

      <section aria-labelledby="history" className="gu-stack gu-stack--tight">
        <h2 id="history" className="type-h2">
          History
        </h2>
        {history.length === 0 ? (
          <EmptyState
            title="No decisions yet"
            headingLevel={3}
            action={<ButtonLink href={href.today}>View Today</ButtonLink>}
          >
            Decisions will appear here after you respond to business events.
          </EmptyState>
        ) : (
          <div className="gu-list">
            {history.map(({ result, applied }) => {
              const def = findDefinition(view.model, applied.definitionId);
              if (!def) return null;
              const customers = result.trace.effects.find((e) => e.metric === "customers");
              const profit = result.trace.effects.find((e) => e.metric === "profit");
              const verdict = judgePrediction({
                prediction: applied.prediction,
                result,
                decisionSourceId: `${def.id}:${applied.optionId}`,
              }).verdict;
              const reflection = view.save.reflections[applied.eventInstanceId];
              const reflectionLabel = REFLECT_CHOICES.find((c) => c.value === reflection)?.label;
              return (
                <Card key={applied.eventInstanceId} className="gu-list-card">
                  <div className="gu-pill-list">
                    <Badge variant="pending">{`Week ${result.period.index + 1}`}</Badge>
                    {applied.automatic ? (
                      <Badge variant="warning">Went ahead on its own</Badge>
                    ) : null}
                  </div>
                  <p className="type-title">{eventText(def, view.profile).title}</p>
                  <p className="type-body">
                    {applied.automatic ? "Default: " : "You chose: "}
                    <strong>{optionTitle(def, applied.optionId, view.profile)}</strong>
                  </p>
                  <p className="type-small muted">
                    That week:{" "}
                    {customers && customers.before > 0
                      ? `${view.profile.words.customersLower} ${customers.delta >= 0 ? "+" : "−"}${formatPercent(Math.abs(customers.delta / customers.before))}`
                      : `${view.profile.words.customersLower} n/a`}
                    {", "}
                    {profit
                      ? `profit ${formatMoney(profit.delta, { signed: true, compact: true })}`
                      : ""}
                    {" compared with the week before."}
                  </p>
                  {verdict ? <p className="type-small">{VERDICT_TEXT[verdict]}</p> : null}
                  {reflectionLabel ? (
                    <p className="type-small muted">
                      Looking back: {reflectionLabel.toLowerCase()}.
                    </p>
                  ) : null}
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}
