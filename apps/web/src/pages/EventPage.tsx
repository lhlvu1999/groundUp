import { useEffect } from "react";
import { useForecast } from "../components/EventSummary";
import { PageHeader } from "../components/shell/AppShell";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { ButtonLink } from "../components/ui/ButtonLink";
import { Card } from "../components/ui/Card";
import type { EventSeverity } from "../components/ui/Card";
import { Callout } from "../components/ui/States";
import { track } from "../lib/analytics";
import { evidenceRows } from "../lib/evidence";
import { describeForecast, formatLever } from "../lib/forecast";
import { canDefer } from "../lib/game";
import { useRun } from "../lib/GameContext";
import { eventText, findDefinition, optionTitle, weekLabel } from "../lib/present";
import { navigate } from "../lib/router";
import { href, path } from "../lib/routes";

const SEVERITY_LABEL: Record<
  EventSeverity,
  { label: string; variant: "pending" | "warning" | "high-impact" }
> = {
  info: { label: "For your information", variant: "pending" },
  watch: { label: "Worth watching", variant: "warning" },
  important: { label: "High impact", variant: "high-impact" },
  critical: { label: "Critical", variant: "high-impact" },
};

/**
 * Event detail (UX_SPEC.md §9): what happened, what it means for your numbers, and what
 * happens if you do nothing. The estimate comes from the engine, not from written copy.
 */
export function EventPage({ id }: { id: string }) {
  const { game, view } = useRun();
  const event = view.state.activeEvents.find((e) => e.instanceId === id);
  const def = event ? findDefinition(view.model, event.definitionId) : undefined;
  const forecast = useForecast(view, id);

  useEffect(() => {
    if (event) track("event_viewed", { event: event.definitionId });
  }, [event?.definitionId]);

  if (!event || !def) {
    return (
      <>
        <PageHeader
          title="This decision is no longer open"
          back={{ href: href.today, label: "Back to Today" }}
        />
        <Callout>
          Decisions close when a week passes. You can see what you decided in the Decisions list.
        </Callout>
        <p>
          <ButtonLink href={href.decisions} variant="secondary">
            See your decisions
          </ButtonLink>
        </p>
      </>
    );
  }

  const { title, summary } = eventText(def, view.profile);
  const text = describeForecast(forecast, view.profile);
  const staged = view.stagedEntries.find((s) => s.event.instanceId === id);
  const severity = SEVERITY_LABEL[def.severity];
  const evidence = evidenceRows(def.category, view);
  const deferrable = canDefer(event, view.state);

  return (
    <>
      <PageHeader title={title} back={{ href: href.today, label: "Back to Today" }} />

      <div className="gu-pill-list">
        <Badge variant={severity.variant}>{severity.label}</Badge>
        <Badge variant="pending">{def.category}</Badge>
        <Badge variant="pending">{weekLabel(event.raisedAt)}</Badge>
        <Badge variant="simulation" />
      </div>

      <Card title="What happened" headingLevel={2}>
        <p className="type-body">{summary}</p>
      </Card>

      <Card title="If you do nothing" headingLevel={2} icon="risk">
        {forecast.leverChanges.length > 0 ? (
          <dl className="gu-keyvalue">
            {forecast.leverChanges.map((change) => (
              <div key={change.key} style={{ display: "contents" }}>
                <dt>{change.label}</dt>
                <dd>
                  {formatLever(change, change.from)} {"→"} {formatLever(change, change.to)}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
        {text.profit ? <p className="type-body">{text.profit}</p> : null}
        {text.customers ? <p className="type-body">{text.customers}</p> : null}
        {!text.profit && !text.customers && forecast.leverChanges.length === 0 ? (
          <p className="type-body">No direct effect on your numbers over the next few weeks.</p>
        ) : null}
        <p className="type-caption muted">
          Estimate. The game is simulated forward {forecast.weeks} week
          {forecast.weeks === 1 ? "" : "s"} with and without this event. Other events and your other
          decisions are not included.
        </p>
      </Card>

      <Card title="Where you stand" headingLevel={2}>
        <dl className="gu-keyvalue">
          {evidence.map((row) => (
            <div key={row.label} style={{ display: "contents" }}>
              <dt>{row.label}</dt>
              <dd>{row.value}</dd>
            </div>
          ))}
        </dl>
      </Card>

      {staged ? (
        <Callout>
          You chose <strong>{optionTitle(def, staged.decision.optionId, view.profile)}</strong>. It
          takes effect when you finish the week.
        </Callout>
      ) : null}

      <div className="gu-actions">
        <ButtonLink href={href.decide(id)} size="lg">
          {staged ? "Change my response" : "Choose a Response"}
        </ButtonLink>
        {staged ? (
          <Button
            variant="ghost"
            onClick={() => {
              game.unstage(id);
              navigate(path.today);
            }}
          >
            Take it back
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              game.defer(id);
              navigate(path.today);
            }}
          >
            Decide later
          </Button>
        )}
      </div>

      {!staged && !deferrable ? (
        <Callout tone="warn">
          This cannot wait. If you do not decide this week, &ldquo;
          {optionTitle(def, def.defaultOptionId, view.profile)}
          &rdquo; will go ahead.
        </Callout>
      ) : null}
    </>
  );
}
