import { createElement, useId } from "react";
import type { CSSProperties, ElementType, ReactNode } from "react";
import { cx } from "../../lib/cx";
import { Icon } from "../icons";
import type { IconName } from "../icons";
import { TradeoffTags } from "../learning/TradeoffTag";
import type { TradeoffItem } from "../learning/TradeoffTag";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Progress } from "./Progress";

/**
 * Cards are the main surface (DESIGN_SYSTEM.md §9). Each variant is its own component so a
 * screen can never put the wrong things in the wrong slots.
 *
 * Headings: a card's title is a real heading. `headingLevel` is required wherever a component
 * renders a heading, because levels must not skip: an h1 followed directly by an h3 fails the
 * heading-order accessibility rule, and a default would be wrong on half the pages.
 */

type HeadingLevel = 2 | 3 | 4;

function Heading({
  level,
  id,
  className,
  children,
}: {
  level: HeadingLevel;
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return createElement(`h${level}`, { id, className }, children);
}

// ─── Standard ──────────────────────────────────────────────────────────────

/** A titled card must say which heading level it is, so a page can never skip a level. */
type CardTitleProps =
  { title: string; headingLevel: HeadingLevel } | { title?: undefined; headingLevel?: undefined };

export function Card({
  as: Tag = "section",
  icon,
  title,
  headingLevel,
  footer,
  className,
  children,
}: {
  as?: ElementType;
  icon?: IconName;
  footer?: ReactNode;
  className?: string;
  children?: ReactNode;
} & CardTitleProps) {
  const titleId = useId();
  return (
    <Tag className={cx("gu-card", className)} {...(title ? { "aria-labelledby": titleId } : {})}>
      {title && headingLevel ? (
        <div className="gu-card__head">
          {icon ? <Icon name={icon} size={20} /> : null}
          <Heading level={headingLevel} id={titleId} className="gu-card__title type-title">
            {title}
          </Heading>
        </div>
      ) : null}
      {children ? <div className="gu-card__body">{children}</div> : null}
      {footer ? <div className="gu-card__footer">{footer}</div> : null}
    </Tag>
  );
}

// ─── Metric ────────────────────────────────────────────────────────────────

export type ChangeDirection = "up" | "down" | "flat";

export function MetricCard({
  label,
  value,
  change,
  note,
  className,
}: {
  label: string;
  value: string;
  change?: {
    direction: ChangeDirection;
    /** Visible text, for example "12%". */
    text: string;
    /** Full phrase for screen readers, for example "up 12% on last week". */
    srText?: string;
  };
  note?: string;
  className?: string;
}) {
  return (
    <div className={cx("gu-card gu-metric", className)}>
      <dl className="gu-metric__list">
        <dt className="gu-metric__label type-small">{label}</dt>
        {/* The figure is sized to fit its card: --chars is how many characters it has. */}
        <dd
          className="gu-metric__value type-kpi"
          style={{ "--chars": Math.max(1, value.length) } as CSSProperties}
        >
          {value}
        </dd>
      </dl>
      {change ? (
        <p className={cx("gu-metric__change", `gu-metric__change--${change.direction}`)}>
          <Icon name={change.direction === "flat" ? "flat" : change.direction} size={16} />
          <span aria-hidden={change.srText ? true : undefined}>{change.text}</span>
          {change.srText ? <span className="sr-only">{change.srText}</span> : null}
        </p>
      ) : null}
      {note ? <p className="gu-metric__note type-caption muted">{note}</p> : null}
    </div>
  );
}

// ─── Event ─────────────────────────────────────────────────────────────────

export type EventSeverity = "info" | "watch" | "important" | "critical";

const SEVERITY: Record<
  EventSeverity,
  { label: string; variant: "pending" | "warning" | "high-impact" }
> = {
  info: { label: "For your information", variant: "pending" },
  watch: { label: "Worth watching", variant: "warning" },
  important: { label: "High impact", variant: "high-impact" },
  critical: { label: "Critical", variant: "high-impact" },
};

export function EventCard({
  category,
  severity,
  title,
  summary,
  impactLabel,
  impactValue,
  actionLabel = "Review",
  onAction,
  headingLevel,
  className,
}: {
  category: string;
  severity: EventSeverity;
  title: string;
  summary: string;
  /** For example "Impact if you do nothing". */
  impactLabel?: string;
  /** For example "−$780 a month". Pre-formatted; this component never computes numbers. */
  impactValue?: string;
  actionLabel?: string;
  onAction?: () => void;
  /** Required: choose the level that fits the page outline (never skip a level). */
  headingLevel: HeadingLevel;
  className?: string;
}) {
  const titleId = useId();
  const sev = SEVERITY[severity];
  return (
    <article className={cx("gu-card gu-event", className)} aria-labelledby={titleId}>
      <div className="gu-event__meta">
        <Badge variant={sev.variant}>{sev.label}</Badge>
        <span className="gu-event__category type-caption">{category}</span>
      </div>
      <Heading level={headingLevel} id={titleId} className="gu-event__title type-title">
        {title}
      </Heading>
      <p className="gu-event__summary type-small muted">{summary}</p>
      {impactValue ? (
        <p className="gu-event__impact">
          <span className="type-caption muted">{impactLabel ?? "Impact"}</span>
          <strong className="gu-event__impact-value tabular">{impactValue}</strong>
        </p>
      ) : null}
      <div className="gu-event__cta">
        <Button variant="primary" size="md" onClick={onAction} fullWidth>
          {actionLabel}
        </Button>
      </div>
    </article>
  );
}

// ─── Decision option ───────────────────────────────────────────────────────

/**
 * One choice in a decision. A real radio input sits inside, so keyboard use and screen
 * readers work without extra code. The selected state is shown with a thicker border, a
 * check mark and a tinted background, never by colour alone. No option is ever labelled
 * best, correct or recommended in Simulation Mode (UX_SPEC.md §10).
 */
export function DecisionOptionCard({
  name,
  value,
  title,
  description,
  tradeoffs = [],
  note,
  badge,
  extra,
  disabled = false,
  checked,
  onSelect,
}: {
  name: string;
  value: string;
  title: string;
  description?: string;
  tradeoffs?: readonly TradeoffItem[];
  /** A short factual caption, for example "Happens if you do not decide in time". */
  note?: string;
  /** A small label next to the title, for example "Coming soon". */
  badge?: string;
  /** Extra content under the description, for example ratings. */
  extra?: ReactNode;
  disabled?: boolean;
  checked: boolean;
  onSelect: (value: string) => void;
}) {
  const uid = useId();
  const titleId = `${uid}-title`;
  const detailId = `${uid}-detail`;
  const hasDetail = Boolean(description) || Boolean(note) || Boolean(extra) || tradeoffs.length > 0;
  return (
    <label className={cx("gu-option", checked && "is-selected", disabled && "is-disabled")}>
      <input
        className="gu-option__input"
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onSelect(value)}
        aria-labelledby={titleId}
        aria-describedby={hasDetail ? detailId : undefined}
      />
      <span className="gu-option__body">
        <span className="gu-option__head">
          <span id={titleId} className="gu-option__title type-title">
            {title}
          </span>
          {badge ? <span className="gu-option__badge type-caption">{badge}</span> : null}
          <span className="gu-option__mark" aria-hidden="true">
            {checked ? <Icon name="check" size={18} /> : null}
          </span>
        </span>
        {hasDetail ? (
          <span id={detailId} className="gu-option__detail">
            {description ? <span className="gu-option__desc type-small">{description}</span> : null}
            {extra}
            <TradeoffTags items={tradeoffs} />
            {note ? <span className="gu-option__note type-caption">{note}</span> : null}
          </span>
        ) : null}
      </span>
    </label>
  );
}

/** A labelled group of options. Two columns from tablet width, one on mobile. */
export function DecisionOptionGroup({
  legend,
  hideLegend = false,
  children,
}: {
  legend: string;
  /** Keep the legend for screen readers when the page heading already shows it. */
  hideLegend?: boolean;
  children: ReactNode;
}) {
  return (
    <fieldset className="gu-options">
      <legend className={hideLegend ? "sr-only" : "gu-options__legend type-h3"}>{legend}</legend>
      <div className="gu-options__grid">{children}</div>
    </fieldset>
  );
}

// ─── Health ────────────────────────────────────────────────────────────────

export type HealthStatus = "strong" | "good" | "attention" | "risk";
export type HealthTrend = "improving" | "steady" | "worsening";

const HEALTH: Record<HealthStatus, { label: string; icon: IconName }> = {
  strong: { label: "Strong", icon: "checkCircle" },
  good: { label: "Good", icon: "check" },
  attention: { label: "Needs attention", icon: "risk" },
  risk: { label: "At risk", icon: "alert" },
};

const TREND: Record<HealthTrend, { label: string; icon: IconName }> = {
  improving: { label: "Improving", icon: "trendUp" },
  steady: { label: "Steady", icon: "flat" },
  worsening: { label: "Worsening", icon: "trendDown" },
};

/**
 * One health dimension. Status is always words plus an icon, never a coloured dot alone
 * (DESIGN_SYSTEM.md §11).
 */
export function HealthCard({
  dimension,
  status,
  trend,
  score,
  reason,
  className,
}: {
  dimension: string;
  status: HealthStatus;
  trend?: HealthTrend;
  /** 0 to 100. Omit when there is not enough data, and say so in `reason`. */
  score?: number;
  reason?: string;
  className?: string;
}) {
  const info = HEALTH[status];
  return (
    <div className={cx("gu-card gu-health", `gu-health--${status}`, className)}>
      <p className="gu-health__dimension type-small">{dimension}</p>
      <p className="gu-health__status type-title">
        <Icon name={info.icon} size={20} />
        <span>{info.label}</span>
      </p>
      {trend ? (
        <p className="gu-health__trend type-small">
          <Icon name={TREND[trend].icon} size={16} />
          <span>{TREND[trend].label}</span>
        </p>
      ) : null}
      {score !== undefined ? <Progress value={score} label={`${dimension} score`} /> : null}
      {reason ? <p className="gu-health__reason type-small muted">{reason}</p> : null}
    </div>
  );
}
