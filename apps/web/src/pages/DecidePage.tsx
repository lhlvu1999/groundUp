import { useState } from "react";
import type { Prediction } from "@groundup/engine";
import { PredictionInput, predictionMetrics } from "../components/learning/PredictionInput";
import { PageHeader } from "../components/shell/AppShell";
import { Button } from "../components/ui/Button";
import { ButtonLink } from "../components/ui/ButtonLink";
import { DecisionOptionCard, DecisionOptionGroup } from "../components/ui/Card";
import { Callout } from "../components/ui/States";
import { track } from "../lib/analytics";
import { useRun } from "../lib/GameContext";
import { eventText, findDefinition, optionViews } from "../lib/present";
import { navigate } from "../lib/router";
import { href, path } from "../lib/routes";

/**
 * The decision screen (UX_SPEC.md §10): the options as cards with trade-off tags, no number
 * and no recommendation. After choosing, the player can say what they expect (optional),
 * then confirms. Nothing is ever labelled best, correct or recommended.
 */
export function DecidePage({ id }: { id: string }) {
  const { game, view } = useRun();
  const event = view.state.activeEvents.find((e) => e.instanceId === id);
  const def = event ? findDefinition(view.model, event.definitionId) : undefined;
  const existing = view.stagedEntries.find((s) => s.event.instanceId === id)?.decision;

  const [choice, setChoice] = useState<string | undefined>(existing?.optionId);
  const [prediction, setPrediction] = useState<Prediction>(existing?.prediction ?? {});

  if (!event || !def) {
    return (
      <>
        <PageHeader
          title="This decision is no longer open"
          back={{ href: href.today, label: "Back to Today" }}
        />
        <Callout>Decisions close when a week passes.</Callout>
      </>
    );
  }

  const { title } = eventText(def, view.profile);
  const options = optionViews(def, view.profile);
  const predicted = Object.values(prediction).some(Boolean);

  function confirm() {
    if (!choice || !def) return;
    track("option_chosen", { event: def.id, option: choice });
    track(predicted ? "prediction_made" : "prediction_skipped", { event: def.id });
    game.stage({
      eventInstanceId: id,
      optionId: choice,
      ...(predicted ? { prediction } : {}),
    });
    navigate(path.today);
  }

  return (
    <>
      <PageHeader
        title="What do you want to do?"
        pageTitle={`Decide: ${title}`}
        description={title}
        back={{ href: href.event(id), label: "Back to the details" }}
      />

      <DecisionOptionGroup legend="Your options" hideLegend>
        {options.map((option) => (
          <DecisionOptionCard
            key={option.id}
            name="decision"
            value={option.id}
            title={option.title}
            tradeoffs={option.tradeoffs}
            {...(option.isDefault ? { note: "This happens if you do not decide in time." } : {})}
            checked={choice === option.id}
            onSelect={setChoice}
          />
        ))}
      </DecisionOptionGroup>

      {choice ? (
        <div className="gu-narrow-card">
          <PredictionInput
            headingLevel={2}
            value={prediction}
            onChange={setPrediction}
            onSkip={() => setPrediction({})}
            metrics={predictionMetrics(view.profile.words.customers)}
          />
        </div>
      ) : (
        <p className="type-small muted">Pick an option to continue.</p>
      )}

      <div className="gu-actions">
        <Button size="lg" onClick={confirm} disabled={!choice}>
          Confirm decision
        </Button>
        <ButtonLink href={href.today} variant="ghost">
          Cancel
        </ButtonLink>
      </div>
    </>
  );
}
