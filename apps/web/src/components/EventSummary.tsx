import { useMemo } from "react";
import type { SimEvent } from "@groundup/engine";
import { describeForecast, forecastDoNothing } from "../lib/forecast";
import type { Forecast } from "../lib/forecast";
import type { GameView } from "../lib/game";
import { eventText, findDefinition } from "../lib/present";
import { EventCard } from "./ui/Card";

/** The engine's forecast of doing nothing about an event. Recomputed only when a week passes. */
export function useForecast(view: GameView, instanceId: string): Forecast {
  const { state, model, save } = view;
  const weeks = view.results.length;
  return useMemo(
    () =>
      forecastDoNothing({
        state,
        instanceId,
        model,
        seed: save.record.seed,
        business: view.profile,
      }),
    // `state` is rebuilt on every change; the week count and event id identify the situation.
    [weeks, instanceId, save.record.seed],
  );
}

/**
 * An event as a card, with the engine's own estimate of what happens if it goes unanswered.
 * Used on Home, in the Today queue, and in the decisions list.
 */
export function EventSummary({
  view,
  event,
  actionLabel = "Review",
  onAction,
  headingLevel,
}: {
  view: GameView;
  event: SimEvent;
  actionLabel?: string;
  onAction: () => void;
  headingLevel: 2 | 3 | 4;
}) {
  const def = findDefinition(view.model, event.definitionId);
  const forecast = useForecast(view, event.instanceId);
  if (!def) return null;
  const { title, summary } = eventText(def, view.profile);
  const text = describeForecast(forecast, view.profile);
  return (
    <EventCard
      category={def.category}
      severity={def.severity}
      title={title}
      summary={summary}
      impactLabel="Estimate if you do nothing"
      {...(text.headline ? { impactValue: text.headline } : {})}
      actionLabel={actionLabel}
      onAction={onAction}
      headingLevel={headingLevel}
    />
  );
}
