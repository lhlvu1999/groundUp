import type { InitialConditions } from "@groundup/engine";
import { FocusLayout } from "../components/shell/FocusLayout";
import { PageHeader } from "../components/shell/AppShell";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Callout } from "../components/ui/States";
import { formatMoney, formatPercent } from "../lib/format";
import { profileFor } from "../lib/business";
import { useGame } from "../lib/GameContext";
import { GOAL_COST_COVERAGE, SIMULATION_START_DATE } from "../lib/goal";
import { navigate } from "../lib/router";
import { href, path } from "../lib/routes";

/** Turns the player's setup choices into the engine's starting conditions, or null if incomplete. */
export function initialFromDraft(draft: {
  businessType?: string;
  locationId?: string;
  budgetId?: string;
  name?: string;
}): InitialConditions | null {
  const profile = profileFor(draft.businessType);
  const budget = profile.budgets.find((b) => b.id === draft.budgetId);
  const location = draft.locationId ? profile.model.locations[draft.locationId] : undefined;
  if (!budget || !location || !draft.name) return null;
  return {
    businessName: draft.name,
    businessType: profile.id,
    locationId: location.id,
    startingCash: budget.startingCash,
    startDate: SIMULATION_START_DATE,
  };
}

/**
 * "Meet Your Business" (UX_SPEC.md §6 step 5): the player sees what they are starting with
 * and what they are aiming for, then opens the doors.
 */
export function MeetPage() {
  const { draft, view, startRun } = useGame();
  const initial = initialFromDraft(draft);

  if (!initial) {
    // Reached without finishing setup (for example after a reload): go back and finish.
    return (
      <FocusLayout badge>
        <div className="gu-stack">
          <PageHeader title="Let's finish setting up" description="We need a few choices first." />
          <div>
            <Button onClick={() => navigate(path.new)}>Continue setup</Button>
          </div>
        </div>
      </FocusLayout>
    );
  }

  const profile = profileFor(initial.businessType);
  const { words } = profile;
  const location = profile.model.locations[initial.locationId];
  const params = profile.model.params;
  const rows: [string, string][] = [
    [words.site, location?.name ?? ""],
    ["Starting cash", formatMoney(initial.startingCash)],
    [words.monthlyCost, formatMoney(location?.monthlyRent ?? 0)],
    [words.teamRow, String(params.start.employees)],
    [words.customers, words.noCustomersYet],
    ["Business value", formatMoney(initial.startingCash)],
  ];

  return (
    <FocusLayout badge>
      <div className="gu-stack">
        <PageHeader
          title={initial.businessName}
          description="Here is the business you are about to open."
          back={{ href: href.new, label: "Change my choices" }}
        />

        <Card title="Where you start" headingLevel={2}>
          <dl className="gu-keyvalue">
            {rows.map(([label, value]) => (
              <div key={label} style={{ display: "contents" }}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </Card>

        <Card title="Your goal" headingLevel={2} icon="info">
          <p className="type-body">
            This is your first quarter: {params.runLengthWeeks} weeks to bring your sales up to{" "}
            {formatPercent(GOAL_COST_COVERAGE)} of what the {words.place} needs to cover its costs.
          </p>
          <p className="type-small muted">
            {words.newBusinessNote} What counts is that sales keep climbing. You will make decisions
            as events come up. Nothing is labelled right or wrong: you see what happens, and why.
          </p>
        </Card>

        {view ? (
          <Callout tone="warn">
            You already have a saved business ({view.state.businessName}). Opening the doors here
            will replace it.
          </Callout>
        ) : null}

        <div className="gu-actions">
          <Button
            size="lg"
            onClick={() => {
              startRun(initial);
              navigate(path.home);
            }}
          >
            Open the Doors
          </Button>
        </div>
      </div>
    </FocusLayout>
  );
}
