import { useState } from "react";
import { FocusLayout } from "../components/shell/FocusLayout";
import { PageHeader } from "../components/shell/AppShell";
import { Button } from "../components/ui/Button";
import { DecisionOptionCard, DecisionOptionGroup } from "../components/ui/Card";
import { TextField } from "../components/ui/Field";
import { Progress } from "../components/ui/Progress";
import { RatingRow } from "../components/ui/States";
import { formatMoney } from "../lib/format";
import { COMING_SOON, PLAYABLE_BUSINESSES, profileFor } from "../lib/business";
import { useGame } from "../lib/GameContext";
import { navigate } from "../lib/router";
import { href, path } from "../lib/routes";
import { suggestNames } from "../lib/present";

/**
 * Setting up a simulation: business, where (a location, or a sales channel for a store),
 * starting budget, name (UX_SPEC.md §6). The coffee shop and the online store can be played;
 * the others are shown as coming soon so the shape of the product is visible.
 */

const BUDGET_NOTE: Record<string, string> = {
  hard: "Little room for mistakes.",
  normal: "A realistic start.",
  easy: "Room to learn as you go.",
};

const stepTitles = (siteQuestion: string): string[] => [
  "What kind of business do you want to run?",
  siteQuestion,
  "How much money do you start with?",
  "What will you call it?",
];

export const MAX_NAME_LENGTH = 40;

export function NewRunPage() {
  const { draft, updateDraft } = useGame();
  // The business being SET UP (the draft), not the one in a saved run: a player with an old
  // coffee shop saved can still start a store.
  const business = profileFor(draft.businessType);
  const [step, setStep] = useState(0);
  const [nameError, setNameError] = useState<string | null>(null);
  const [name, setName] = useState(draft.name ?? "");

  const locations = Object.values(business.model.locations);

  const canContinue =
    step === 0
      ? true
      : step === 1
        ? Boolean(draft.locationId)
        : step === 2
          ? Boolean(draft.budgetId)
          : true;

  function next() {
    if (step === 3) {
      const trimmed = name.trim();
      if (trimmed.length === 0) {
        setNameError("Give your business a name.");
        return;
      }
      if (trimmed.length > MAX_NAME_LENGTH) {
        setNameError(`Keep it to ${MAX_NAME_LENGTH} characters or fewer.`);
        return;
      }
      updateDraft({ name: trimmed });
      navigate(path.meet);
      return;
    }
    setStep(step + 1);
  }

  return (
    <FocusLayout badge>
      <div className="gu-stack">
        <PageHeader
          title={stepTitles(business.words.siteQuestion)[step] ?? ""}
          {...(step === 0 ? { back: { href: href.welcome, label: "Back to start" } } : {})}
        />
        <Progress
          label="Setting up your business"
          value={step + 1}
          max={4}
          valueText={`Step ${step + 1} of 4`}
        />

        {step === 0 ? (
          <DecisionOptionGroup legend="Business type" hideLegend>
            {PLAYABLE_BUSINESSES.map((option) => (
              <DecisionOptionCard
                key={option.id}
                name="business"
                value={option.id}
                title={option.title}
                description={option.description}
                checked={business.id === option.id}
                onSelect={() => {
                  if (business.id === option.id) return;
                  // The places, budgets and name ideas belong to one business: start those over.
                  updateDraft({
                    businessType: option.id,
                    locationId: undefined,
                    budgetId: undefined,
                    name: undefined,
                  });
                  setName("");
                  setNameError(null);
                }}
              />
            ))}
            {COMING_SOON.map((option) => (
              <DecisionOptionCard
                key={option.id}
                name="business"
                value={option.id}
                title={option.title}
                badge="Coming soon"
                disabled
                checked={false}
                onSelect={() => {}}
              />
            ))}
          </DecisionOptionGroup>
        ) : null}

        {step === 1 ? (
          <DecisionOptionGroup legend={business.words.site} hideLegend>
            {locations.map((location) => (
              <DecisionOptionCard
                key={location.id}
                name="location"
                value={location.id}
                title={location.name}
                extra={
                  <span className="gu-ratings">
                    <RatingRow
                      label={business.words.ratings.traffic}
                      value={location.ratings.traffic}
                    />
                    <RatingRow
                      label={business.words.ratings.cost}
                      value={location.ratings.rent}
                      symbol="$"
                      emptySymbol={"·"}
                      hint={business.words.ratings.costHint}
                    />
                    <RatingRow
                      label={business.words.ratings.competition}
                      value={location.ratings.competition}
                      hint="higher means tougher"
                    />
                    <RatingRow
                      label={business.words.ratings.growth}
                      value={location.ratings.growth}
                    />
                  </span>
                }
                checked={draft.locationId === location.id}
                onSelect={(value) => updateDraft({ locationId: value })}
              />
            ))}
          </DecisionOptionGroup>
        ) : null}

        {step === 2 ? (
          <DecisionOptionGroup legend="Starting budget" hideLegend>
            {business.budgets.map((budget) => (
              <DecisionOptionCard
                key={budget.id}
                name="budget"
                value={budget.id}
                title={`${budget.label}: ${formatMoney(budget.startingCash)}`}
                description={BUDGET_NOTE[budget.id] ?? ""}
                checked={draft.budgetId === budget.id}
                onSelect={(value) => updateDraft({ budgetId: value })}
              />
            ))}
          </DecisionOptionGroup>
        ) : null}

        {step === 3 ? (
          <div className="gu-stack gu-stack--tight">
            <TextField
              label="Business name"
              value={name}
              maxLength={MAX_NAME_LENGTH + 10}
              autoComplete="off"
              onChange={(event) => {
                setName(event.target.value);
                setNameError(null);
              }}
              helper="You can use one of our ideas or write your own."
              error={nameError}
            />
            <div className="gu-pill-list" role="group" aria-label="Name ideas">
              {suggestNames(draft.locationId ?? "", business).map((idea) => (
                <Button
                  key={idea}
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setName(idea);
                    setNameError(null);
                  }}
                >
                  {idea}
                </Button>
              ))}
            </div>
          </div>
        ) : null}

        <div className="gu-actions gu-actions--between">
          {step > 0 ? (
            <Button variant="secondary" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          ) : (
            <span />
          )}
          <Button onClick={next} disabled={!canContinue}>
            {step === 3 ? "See your business" : "Next"}
          </Button>
        </div>
      </div>
    </FocusLayout>
  );
}
