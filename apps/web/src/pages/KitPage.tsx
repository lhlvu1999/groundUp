import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { coffeeShopEvents, coffeeShopModel, conceptText, text } from "@groundup/content";
import type { ConceptId } from "@groundup/content";
import { runGame } from "@groundup/engine";
import type { Effect, Prediction } from "@groundup/engine";
import { PageHeader } from "../components/shell/AppShell";
import { Badge } from "../components/ui/Badge";
import type { BadgeVariant } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import {
  Card,
  DecisionOptionCard,
  DecisionOptionGroup,
  EventCard,
  HealthCard,
  MetricCard,
} from "../components/ui/Card";
import { SelectField, TextField } from "../components/ui/Field";
import { Progress } from "../components/ui/Progress";
import { Sheet } from "../components/ui/Sheet";
import { CauseBreakdown } from "../components/learning/CauseBreakdown";
import { NarrativeTransition } from "../components/learning/NarrativeTransition";
import { PredictionInput } from "../components/learning/PredictionInput";
import { TradeoffTags } from "../components/learning/TradeoffTag";
import { tradeoffDirection } from "../lib/tradeoff";
import { driverRows, summarizeEffect } from "../lib/traceAdapter";

/**
 * The design kit: every component, in every state, using real content and a real simulated
 * trace. It is the M4 acceptance surface: open it at mobile, tablet and desktop widths,
 * tab through it, and switch reduced motion on.
 */

const COLOR_TOKENS = [
  "--color-bg",
  "--color-surface",
  "--color-surface-subtle",
  "--color-text-primary",
  "--color-text-secondary",
  "--color-border",
  "--color-border-strong",
  "--color-nav",
  "--color-brand",
  "--color-brand-strong",
  "--color-brand-subtle",
  "--color-brand-text",
  "--color-success",
  "--color-success-text",
  "--color-success-subtle",
  "--color-warning",
  "--color-warning-text",
  "--color-warning-subtle",
  "--color-danger",
  "--color-danger-text",
  "--color-danger-subtle",
  "--color-info",
  "--color-info-text",
  "--color-info-subtle",
] as const;

const TYPE_SCALE = [
  ["type-display", "Display 40/48"],
  ["type-h1", "H1 32/40"],
  ["type-h2", "H2 24/32"],
  ["type-h3", "H3 20/28"],
  ["type-title", "Title 16/24"],
  ["type-body", "Body 16/24"],
  ["type-small", "Small 14/20"],
  ["type-caption", "Caption 12/16"],
] as const;

const BADGES: BadgeVariant[] = [
  "simulation",
  "live",
  "new",
  "warning",
  "high-impact",
  "pending",
  "resolved",
];

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="kit-section" aria-labelledby={`kit-${id}`}>
      <div className="kit-section__head">
        <h2 id={`kit-${id}`} className="type-h2">
          {title}
        </h2>
        {description ? <p className="type-body muted">{description}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Example({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="kit-example">
      <p className="kit-example__label type-caption">{label}</p>
      {children}
    </div>
  );
}

/** One real game, played headlessly, so the kit shows the engine's actual explanation. */
function useRealTrace(): { customers: Effect; profit: Effect } {
  return useMemo(() => {
    const game = runGame({
      initial: {
        businessName: "Northstar Coffee",
        businessType: "coffee_shop",
        locationId: "downtown",
        startingCash: 5_000_000,
        startDate: "2026-01-05",
      },
      seed: "design-kit",
      model: coffeeShopModel,
      maxPeriods: 4,
      policy: (state) =>
        state.activeEvents.map((event) => {
          const def = coffeeShopModel.events.find((e) => e.id === event.definitionId);
          const optionId =
            event.definitionId === "supplier_price_increase"
              ? "raise_price"
              : (def?.defaultOptionId ?? "");
          return { eventInstanceId: event.instanceId, optionId };
        }),
    });
    // The supplier event is raised for week 3 and decided in that week's step.
    const result = game.results[2];
    const customers = result?.trace.effects.find((e) => e.metric === "customers");
    const profit = result?.trace.effects.find((e) => e.metric === "profit");
    if (!customers || !profit) throw new Error("Design kit: expected a traced week");
    return { customers, profit };
  }, []);
}

export function KitPage({
  reducedMotion,
  onReducedMotionChange,
}: {
  reducedMotion: boolean;
  onReducedMotionChange: (value: boolean) => void;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [concept, setConcept] = useState<ConceptId | null>(null);
  const [transitionPlaying, setTransitionPlaying] = useState(false);
  const [prediction, setPrediction] = useState<Prediction>({});
  const [loading, setLoading] = useState(false);
  const [choice, setChoice] = useState("keep_price");
  const trace = useRealTrace();

  const supplier = coffeeShopEvents.find((e) => e.id === "supplier_price_increase");

  return (
    <>
      <PageHeader
        title="Design kit"
        description="Every component in every state, built on real content and a real simulated week. Resize the window to see mobile, tablet and desktop."
        actions={
          <label className="kit-check">
            <input
              type="checkbox"
              checked={reducedMotion}
              onChange={(event) => onReducedMotionChange(event.target.checked)}
            />
            <span>Force reduced motion</span>
          </label>
        }
      />

      <Section
        id="foundations"
        title="Foundations"
        description="Tokens from the design system. Text colours are checked for WCAG AA in tests."
      >
        <ul className="kit-swatches" aria-label="Colour tokens">
          {COLOR_TOKENS.map((token) => (
            <li key={token} className="kit-swatch">
              <span
                className="kit-swatch__chip"
                style={{ background: `var(${token})` }}
                aria-hidden="true"
              />
              <code className="type-caption">{token.replace("--color-", "")}</code>
            </li>
          ))}
        </ul>
        <Card title="Type scale" headingLevel={3}>
          {TYPE_SCALE.map(([className, label]) => (
            <p key={className} className={className}>
              {label}
            </p>
          ))}
        </Card>
      </Section>

      <Section id="buttons" title="Buttons" description="Primary is for the one dominant action.">
        <Example label="Variants">
          <div className="kit-row">
            <Button variant="primary">Start Simulation</Button>
            <Button variant="secondary">Learn more</Button>
            <Button variant="ghost">Not now</Button>
            <Button variant="danger">Delete run</Button>
          </div>
        </Example>
        <Example label="Sizes (small is 32px tall with a 44px touch target)">
          <div className="kit-row">
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
          </div>
        </Example>
        <Example label="States">
          <div className="kit-row">
            <Button disabled>Disabled</Button>
            <Button
              loading={loading}
              onClick={() => {
                setLoading(true);
                setTimeout(() => setLoading(false), 1500);
              }}
            >
              {loading ? "Saving" : "Click to load"}
            </Button>
          </div>
        </Example>
      </Section>

      <Section
        id="badges"
        title="Badges"
        description="The word carries the meaning, not the colour."
      >
        <div className="kit-row">
          {BADGES.map((variant) => (
            <Badge key={variant} variant={variant} />
          ))}
        </div>
      </Section>

      <Section id="cards" title="Cards">
        <Example label="Metric (values are samples for layout only)">
          <div className="gu-grid gu-grid--metrics">
            <MetricCard
              label="Cash"
              value="$38,420"
              change={{ direction: "down", text: "3%", srText: "down 3% on last week" }}
            />
            <MetricCard
              label="Revenue"
              value="$22.8k"
              change={{ direction: "up", text: "12%", srText: "up 12% on last week" }}
            />
            <MetricCard
              label="Profit"
              value="$3.2k"
              change={{ direction: "flat", text: "No change", srText: "no change on last week" }}
            />
            <MetricCard label="Customers" value="1,240" note="Per week" />
          </div>
        </Example>

        <Example label="Event (text from the real content; the impact figure is a sample)">
          <div className="gu-grid gu-grid--cards">
            {supplier ? (
              <EventCard
                headingLevel={3}
                category={supplier.category}
                severity={supplier.severity}
                title={text(supplier.titleKey)}
                summary={text(supplier.summaryKey)}
                impactLabel="Impact if you do nothing"
                impactValue={"−$780 a month"}
                onAction={() => setSheetOpen(true)}
              />
            ) : null}
            <EventCard
              headingLevel={3}
              category="operations"
              severity="watch"
              title={text("event.saturday_rush.title")}
              summary={text("event.saturday_rush.summary")}
            />
            <EventCard
              headingLevel={3}
              category="seasonal"
              severity="info"
              title={text("event.cold_snap.title")}
              summary={text("event.cold_snap.summary")}
            />
          </div>
        </Example>

        <Example label="Health (status is words plus an icon, never a dot alone)">
          <div className="gu-grid gu-grid--cards">
            <HealthCard dimension="Sales" status="strong" trend="improving" score={82} />
            <HealthCard dimension="Profitability" status="good" trend="steady" score={68} />
            <HealthCard
              dimension="Operations"
              status="attention"
              trend="worsening"
              score={47}
              reason="Waits grew and capacity is nearly full."
            />
            <HealthCard dimension="Cash" status="risk" score={31} />
          </div>
        </Example>

        <Example label="Progress">
          <Card title="Monthly goal" headingLevel={3}>
            <Progress label="Profit toward $5,000" value={3200} max={5000} valueText="64%" />
          </Card>
        </Example>
      </Section>

      <Section
        id="options"
        title="Decision options"
        description="Real options from the supplier price event. Nothing is labelled best, correct or recommended."
      >
        {supplier ? (
          <DecisionOptionGroup legend="What do you want to do?">
            {supplier.options.map((option) => (
              <DecisionOptionCard
                key={option.id}
                name="kit-supplier"
                value={option.id}
                title={text(option.labelKey)}
                tradeoffs={option.tradeoffs.map((tag) => ({
                  id: tag,
                  label: text(`tradeoff.${tag}`),
                  direction: tradeoffDirection(tag),
                }))}
                checked={choice === option.id}
                onSelect={setChoice}
              />
            ))}
          </DecisionOptionGroup>
        ) : null}
      </Section>

      <Section id="fields" title="Fields">
        <div className="gu-grid gu-grid--fields">
          <TextField
            label="Business name"
            helper="Shown on your dashboard."
            defaultValue="Northstar Coffee"
          />
          <TextField
            label="Starting cash"
            required
            error="Enter a number, for example 50000."
            defaultValue="fifty thousand"
          />
          <SelectField
            label="Location"
            helper="You can change this later in settings."
            options={[
              { value: "downtown", label: "Downtown" },
              { value: "residential", label: "Residential" },
              { value: "university", label: "University" },
            ]}
          />
        </div>
      </Section>

      <Section
        id="sheet"
        title="Sheet and modal"
        description="A bottom sheet on mobile, a centred modal on desktop. For explanations and quick actions."
      >
        <Button variant="secondary" onClick={() => setSheetOpen(true)}>
          Open sheet
        </Button>
      </Section>

      <Section
        id="learning"
        title="Learning components"
        description="The predict, decide, understand and reflect loop."
      >
        <Example label="Trade-off tags: neutral colour, arrows show direction only">
          <TradeoffTags
            items={["margin_up", "demand_risk", "profit_down", "cash_now", "capacity_down"].map(
              (tag) => ({
                id: tag,
                label: text(`tradeoff.${tag}`),
                direction: tradeoffDirection(tag),
              }),
            )}
          />
        </Example>

        <Example label="Prediction input">
          <div className="kit-narrow">
            <PredictionInput
              headingLevel={3}
              value={prediction}
              onChange={setPrediction}
              onSkip={() => setPrediction({})}
            />
            <p className="type-small muted" aria-live="polite">
              Current value: <code>{JSON.stringify(prediction)}</code>
            </p>
          </div>
        </Example>

        <Example label="Cause breakdown, from a real simulated week (raised the price 6%)">
          <div className="gu-grid gu-grid--cards">
            <Card>
              <CauseBreakdown
                headingLevel={3}
                title="Customers"
                summary={summarizeEffect(trace.customers)}
                rows={driverRows(trace.customers)}
                onExplain={setConcept}
              />
            </Card>
            <Card>
              <CauseBreakdown
                headingLevel={3}
                title="Profit"
                summary={summarizeEffect(trace.profit)}
                rows={driverRows(trace.profit)}
                onExplain={setConcept}
              />
            </Card>
          </div>
        </Example>

        <Example label="Narrative transition (Skip or Escape ends it)">
          <Button variant="secondary" onClick={() => setTransitionPlaying(true)}>
            Play transition
          </Button>
        </Example>
      </Section>

      <Sheet
        open={sheetOpen || concept !== null}
        onClose={() => {
          setSheetOpen(false);
          setConcept(null);
        }}
        title={concept ? text(`concept.${concept}.title`) : "About this sheet"}
        footer={
          <Button
            onClick={() => {
              setSheetOpen(false);
              setConcept(null);
            }}
          >
            Got it
          </Button>
        }
      >
        {concept ? (
          <div className="kit-stack">
            <p>{conceptText(concept, "beginner")}</p>
          </div>
        ) : (
          <p>
            A sheet traps focus, closes with Escape or the close button, and returns focus to what
            opened it.
          </p>
        )}
      </Sheet>

      {transitionPlaying ? (
        <NarrativeTransition
          lines={["A week passes...", "Your team gets to work..."]}
          onDone={() => setTransitionPlaying(false)}
        />
      ) : null}
    </>
  );
}
