import { createElement } from "react";
import type { ReactNode } from "react";
import { Icon } from "../icons";

/**
 * Every empty state teaches the next action (UX_SPEC.md §19): never just "No data".
 */
export function EmptyState({
  title,
  headingLevel,
  children,
  action,
}: {
  title: string;
  headingLevel: 2 | 3 | 4;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="gu-empty">
      {createElement(`h${headingLevel}`, { className: "gu-empty__title type-title" }, title)}
      <p className="type-small muted">{children}</p>
      {action}
    </div>
  );
}

/**
 * Shown instead of a score when there is not enough data to give an honest one
 * (DESIGN_SYSTEM.md §29): it says what is missing and never shows a made-up number.
 */
export function NotEnoughData({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="gu-empty">
      <p className="type-small muted gu-health__dimension">{name}</p>
      <p className="type-title">
        <Icon name="info" size={18} /> <span>Not enough data yet</span>
      </p>
      <p className="type-small muted">{children}</p>
    </div>
  );
}

/** A short factual note. Warnings use the amber style; everything else is informational. */
export function Callout({
  tone = "info",
  children,
}: {
  tone?: "info" | "warn";
  children: ReactNode;
}) {
  return (
    <div className={tone === "warn" ? "gu-callout gu-callout--warn" : "gu-callout"} role="note">
      <Icon name={tone === "warn" ? "risk" : "info"} size={18} />
      <div>{children}</div>
    </div>
  );
}

/** "★★★☆☆" for people who see it, "Traffic: 3 out of 5" for people who hear it. */
export function RatingRow({
  label,
  value,
  max = 5,
  symbol = "★",
  emptySymbol = "☆",
  hint,
}: {
  label: string;
  value: number;
  max?: number;
  symbol?: string;
  emptySymbol?: string;
  /** For example "higher means tougher". Spoken, not shown. */
  hint?: string;
}) {
  return (
    <span className="gu-rating">
      <span>{label}</span>
      <span className="gu-rating__symbols" aria-hidden="true">
        {symbol.repeat(value)}
        {emptySymbol.repeat(Math.max(0, max - value))}
      </span>
      <span className="sr-only">{`${value} out of ${max}${hint ? `, ${hint}` : ""}`}</span>
    </span>
  );
}
