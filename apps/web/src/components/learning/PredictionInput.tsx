import { createElement, useId } from "react";
import type { Direction, Prediction } from "@groundup/engine";
import { cx } from "../../lib/cx";
import { Icon } from "../icons";
import { Button } from "../ui/Button";

export interface PredictionMetricConfig {
  key: keyof Prediction;
  label: string;
  options: { value: Direction; label: string }[];
}

/** The two predictions Stage 0 asks for (UX_SPEC.md §10). `customersLabel` is "Orders" for a store. */
export function predictionMetrics(customersLabel = "Customers"): readonly PredictionMetricConfig[] {
  return [
    {
      key: "profit",
      label: "Profit",
      options: [
        { value: "down", label: "Lower" },
        { value: "flat", label: "About the same" },
        { value: "up", label: "Higher" },
      ],
    },
    {
      key: "customers",
      label: customersLabel,
      options: [
        { value: "down", label: "Fewer" },
        { value: "flat", label: "About the same" },
        { value: "up", label: "More" },
      ],
    },
  ];
}

export const DEFAULT_PREDICTION_METRICS: readonly PredictionMetricConfig[] = predictionMetrics();

/**
 * "What do you expect to happen?" (UX_SPEC.md §10, PRODUCT_SPEC.md §9 step 4b.)
 *
 * Optional and quick: a few taps, skippable in one. It never blocks a decision and never
 * changes the outcome; it exists so the Consequence screen can show expectation against
 * result, which is how intuition improves.
 *
 * Each metric is a group of native radio buttons, so arrow keys move within a group, Tab
 * moves between groups, and screen readers announce "Profit, Lower, 1 of 3".
 */
export function PredictionInput({
  value,
  onChange,
  onSkip,
  title = "What do you expect to happen?",
  headingLevel,
  metrics = DEFAULT_PREDICTION_METRICS,
}: {
  value: Prediction;
  onChange: (next: Prediction) => void;
  onSkip: () => void;
  title?: string;
  /** Required: choose the level that fits the page outline (never skip a level). */
  headingLevel: 2 | 3 | 4;
  metrics?: readonly PredictionMetricConfig[];
}) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const hintId = `${uid}-hint`;

  return (
    <div className="gu-predict" role="group" aria-labelledby={titleId} aria-describedby={hintId}>
      <div className="gu-predict__head">
        {createElement(`h${headingLevel}`, { id: titleId, className: "type-title" }, title)}
        <p id={hintId} className="type-small muted">
          Optional. It takes a few seconds and does not change what happens.
        </p>
      </div>

      {metrics.map((metric) => (
        <fieldset key={metric.key} className="gu-predict__metric">
          <legend className="gu-predict__legend type-small">{metric.label}</legend>
          <div className="gu-segments">
            {metric.options.map((option) => {
              const selected = value[metric.key] === option.value;
              return (
                <label key={option.value} className={cx("gu-segment", selected && "is-selected")}>
                  <input
                    className="gu-segment__input"
                    type="radio"
                    name={`${uid}-${metric.key}`}
                    value={option.value}
                    checked={selected}
                    onChange={() => onChange({ ...value, [metric.key]: option.value })}
                  />
                  <span className="gu-segment__face">
                    {selected ? <Icon name="check" size={16} /> : null}
                    <span>{option.label}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}

      <div className="gu-predict__skip">
        <Button variant="ghost" size="sm" onClick={onSkip} aria-label="Skip prediction">
          Skip
        </Button>
      </div>
    </div>
  );
}
