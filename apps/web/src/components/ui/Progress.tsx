import { useId } from "react";
import { cx } from "../../lib/cx";

/**
 * A progress bar with a visible label and value (DESIGN_SYSTEM.md §12). Use it for business
 * health, monthly goals and milestones, not for every metric.
 */
export function Progress({
  value,
  max = 100,
  label,
  valueText,
  className,
}: {
  value: number;
  max?: number;
  label: string;
  /** Overrides the visible and announced value, for example "$3,200 of $5,000". */
  valueText?: string;
  className?: string;
}) {
  const labelId = useId();
  const clamped = Math.min(max, Math.max(0, value));
  const percent = max > 0 ? Math.round((clamped / max) * 100) : 0;
  const shown = valueText ?? `${percent}%`;

  return (
    <div className={cx("gu-progress", className)}>
      <div className="gu-progress__head">
        <span id={labelId} className="gu-progress__label">
          {label}
        </span>
        <span className="gu-progress__value tabular">{shown}</span>
      </div>
      <div
        className="gu-progress__track"
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={clamped}
        aria-valuetext={shown}
      >
        <div className="gu-progress__fill" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
