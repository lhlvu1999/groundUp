import { createElement, useId, useState } from "react";
import type { ConceptId } from "@groundup/content";
import { formatMoney, formatSigned } from "../../lib/format";
import type { DriverRow, DriverUnit } from "../../lib/traceAdapter";
import { cx } from "../../lib/cx";
import { Icon } from "../icons";

/** How a driver's value is written, for example "−9.6 pts" or "−$780". */
export function formatDriverValue(value: number, unit: DriverUnit): string {
  if (unit === "usd") return formatMoney(Math.round(value * 100), { signed: true });
  if (unit === "pts") return `${formatSigned(value, 1)} pts`;
  return formatSigned(value, 0);
}

/**
 * "Why it happened" (UX_SPEC.md §11): the drivers behind one change, taken from the
 * engine's causal trace.
 *
 * - The direction of each driver is conveyed by its sign and an arrow as well as its side of
 *   the bar, and the bars are neutral in colour: a rising cost is not "good" or "bad" here,
 *   it is just what moved the number.
 * - A text summary always accompanies the visual bars (DESIGN_SYSTEM.md §20).
 * - Shows the top few drivers, with the rest one tap away.
 */
export function CauseBreakdown({
  title,
  summary,
  rows,
  initialCount = 3,
  headingLevel,
  onExplain,
}: {
  title: string;
  /** Plain-language restatement of the change, always shown. */
  summary: string;
  rows: readonly DriverRow[];
  initialCount?: number;
  /** Required: choose the level that fits the page outline (never skip a level). */
  headingLevel: 2 | 3 | 4;
  /** Called with a concept id when the user asks "explain this" for a driver. */
  onExplain?: (conceptId: ConceptId) => void;
}) {
  const uid = useId();
  const listId = `${uid}-list`;
  const titleId = `${uid}-title`;
  const [expanded, setExpanded] = useState(false);

  const visible = expanded ? rows : rows.slice(0, initialCount);
  const maxAbs = Math.max(0, ...rows.map((r) => Math.abs(r.value)));

  return (
    <section className="gu-cause" aria-labelledby={titleId}>
      {createElement(
        `h${headingLevel}`,
        { id: titleId, className: "gu-cause__title type-title" },
        title,
      )}
      <p className="gu-cause__summary type-small">{summary}</p>

      {rows.length === 0 ? (
        <p className="type-small muted">Nothing specific moved this number.</p>
      ) : (
        <ul id={listId} className="gu-cause__list">
          {visible.map((row) => {
            const positive = row.value >= 0;
            const width = maxAbs > 0 ? Math.max(4, (Math.abs(row.value) / maxAbs) * 100) : 0;
            return (
              <li key={row.id} className="gu-cause__row">
                <span className="gu-cause__label">
                  <span>{row.label}</span>
                  {row.conceptId && onExplain ? (
                    <button
                      type="button"
                      className="gu-cause__explain"
                      aria-label={`Explain ${row.label}`}
                      onClick={() => onExplain(row.conceptId as ConceptId)}
                    >
                      Explain
                    </button>
                  ) : null}
                </span>
                <span className="gu-cause__bar" aria-hidden="true">
                  <span className="gu-cause__axis" />
                  <span
                    className={cx(
                      "gu-cause__fill",
                      positive ? "gu-cause__fill--pos" : "gu-cause__fill--neg",
                    )}
                    style={{ width: `${width / 2}%` }}
                  />
                </span>
                <span className="gu-cause__value tabular">
                  <Icon name={positive ? "up" : "down"} size={14} />
                  <span>{formatDriverValue(row.value, row.unit)}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {rows.length > initialCount ? (
        <button
          type="button"
          className="gu-cause__toggle"
          aria-expanded={expanded}
          aria-controls={listId}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Show fewer" : `Show all (${rows.length})`}
        </button>
      ) : null}
    </section>
  );
}
