import { useState } from "react";
import { EventSummary, useForecast } from "../components/EventSummary";
import { NarrativeTransition } from "../components/learning/NarrativeTransition";
import { PageHeader } from "../components/shell/AppShell";
import { Button } from "../components/ui/Button";
import { ButtonLink } from "../components/ui/ButtonLink";
import { Card } from "../components/ui/Card";
import { Callout, EmptyState } from "../components/ui/States";
import { describeForecast } from "../lib/forecast";
import { canDefer } from "../lib/game";
import type { GameView } from "../lib/game";
import { useRun } from "../lib/GameContext";
import { eventText, findDefinition, optionTitle } from "../lib/present";
import { navigate } from "../lib/router";
import { href, path } from "../lib/routes";
import type { SimEvent } from "@groundup/engine";

const WEEK_LINES = ["A week passes...", "Your team gets to work..."];

/**
 * The Today queue (UX_SPEC.md §8): one thing at a time, so nothing overwhelms. The player
 * reviews and decides each event, or puts it off (at a cost they can see), then finishes
 * the week. Time never moves on its own.
 */
export function TodayPage() {
  const { game, view } = useRun();
  const [finishing, setFinishing] = useState(false);

  const first = view.undecided[0];
  const decidedCount = view.stagedEntries.length;
  const total = view.undecided.length + view.deferred.length + decidedCount;
  const position = decidedCount + view.deferred.length + 1;

  // A deferred event that has no weeks left will go ahead on its default when the week ends.
  const mustResolve = view.deferred.filter((e) => !canDefer(e, view.state));

  return (
    <>
      <PageHeader
        title="Today"
        description={
          first
            ? `${view.undecided.length} ${view.undecided.length === 1 ? "thing needs" : "things need"} your attention.`
            : total === 0
              ? "Nothing needs your attention this week."
              : "You have dealt with everything for today."
        }
      />

      {first ? (
        <section aria-labelledby="up-next" className="gu-stack gu-stack--tight">
          <h2 id="up-next" className="type-h2">
            Up next
          </h2>
          <p className="type-small muted">
            Item {position} of {total}
            {view.undecided.length > 1 ? `, ${view.undecided.length - 1} more after this one` : ""}
          </p>
          <div className="gu-narrow-card">
            <EventSummary
              view={view}
              event={first}
              headingLevel={3}
              onAction={() => navigate(path.event(first.instanceId))}
            />
          </div>
        </section>
      ) : null}

      {view.stagedEntries.length > 0 ? <DecidedList view={view} /> : null}

      {view.deferred.length > 0 ? <DeferredList view={view} /> : null}

      {!first ? (
        <section aria-labelledby="done-today" className="gu-stack gu-stack--tight">
          <h2 id="done-today" className="type-h2">
            Done for today
          </h2>
          {total === 0 ? (
            <EmptyState title="A quiet week" headingLevel={3}>
              Nothing is waiting for a decision. Finish the week to see how your business does on
              its own.
            </EmptyState>
          ) : null}

          {mustResolve.length > 0 ? (
            <Callout tone="warn">
              <p>
                {mustResolve.length === 1
                  ? "One item cannot wait any longer."
                  : "Some items cannot wait any longer."}{" "}
                If you do not decide, they will go ahead as shown:
              </p>
              <ul>
                {mustResolve.map((event) => {
                  const def = findDefinition(view.model, event.definitionId);
                  return def ? (
                    <li key={event.instanceId}>
                      {eventText(def, view.profile).title}:{" "}
                      {optionTitle(def, def.defaultOptionId, view.profile)}
                    </li>
                  ) : null;
                })}
              </ul>
            </Callout>
          ) : null}

          <div className="gu-actions">
            <Button size="lg" onClick={() => setFinishing(true)}>
              Finish Week
            </Button>
          </div>
        </section>
      ) : (
        <p className="type-small muted">
          You can also{" "}
          <button type="button" className="gu-linkish" onClick={() => setFinishing(true)}>
            finish the week now
          </button>
          . Anything you have not decided will wait, or go ahead as its default if it cannot wait.
        </p>
      )}

      {finishing ? (
        <NarrativeTransition
          lines={WEEK_LINES}
          onDone={() => {
            game.finishWeek();
            navigate(path.result);
          }}
        />
      ) : null}
    </>
  );
}

function DecidedList({ view }: { view: GameView }) {
  const { game } = useRun();
  return (
    <section aria-labelledby="decided" className="gu-stack gu-stack--tight">
      <h2 id="decided" className="type-h2">
        Decided this week
      </h2>
      <div className="gu-list">
        {view.stagedEntries.map(({ event, decision }) => {
          const def = findDefinition(view.model, event.definitionId);
          if (!def) return null;
          return (
            <Card key={event.instanceId} className="gu-list-card">
              <p className="type-title">{eventText(def, view.profile).title}</p>
              <p className="type-body">
                You chose: <strong>{optionTitle(def, decision.optionId, view.profile)}</strong>
              </p>
              <div className="gu-actions">
                <ButtonLink
                  href={href.decide(event.instanceId)}
                  variant="secondary"
                  size="sm"
                  aria-label={`Change your decision on ${eventText(def, view.profile).title}`}
                >
                  Change
                </ButtonLink>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={`Take back your decision on ${eventText(def, view.profile).title}`}
                  onClick={() => game.unstage(event.instanceId)}
                >
                  Take back
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </section>
  );
}

function DeferredList({ view }: { view: GameView }) {
  return (
    <section aria-labelledby="deferred" className="gu-stack gu-stack--tight">
      <h2 id="deferred" className="type-h2">
        Decide later
      </h2>
      <p className="type-small muted">
        Waiting is not free. Each item shows what the engine estimates it costs to leave it.
      </p>
      <div className="gu-list">
        {view.deferred.map((event) => (
          <DeferredRow key={event.instanceId} view={view} event={event} />
        ))}
      </div>
    </section>
  );
}

function DeferredRow({ view, event }: { view: GameView; event: SimEvent }) {
  const def = findDefinition(view.model, event.definitionId);
  const forecast = useForecast(view, event.instanceId);
  if (!def) return null;
  const text = describeForecast(forecast, view.profile);
  const title = eventText(def, view.profile).title;
  return (
    <Card className="gu-list-card">
      <p className="type-title">{title}</p>
      <p className="type-small muted">
        {text.headline
          ? `Estimate if you wait: ${text.headline}.`
          : "Little direct effect if you wait."}
      </p>
      {canDefer(event, view.state) ? null : (
        <p className="type-small">
          This cannot wait another week: it will go ahead as &ldquo;
          {optionTitle(def, def.defaultOptionId, view.profile)}&rdquo;.
        </p>
      )}
      <div>
        <ButtonLink
          href={href.event(event.instanceId)}
          variant="secondary"
          size="sm"
          aria-label={`Review ${title}`}
        >
          Review
        </ButtonLink>
      </div>
    </Card>
  );
}
