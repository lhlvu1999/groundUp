import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { formatTrendValue, trendSummary } from "../../lib/insights";
import type { Trend } from "../../lib/insights";

/**
 * A line chart for one figure over the weeks played (DESIGN_SYSTEM.md §20, the dataviz rules):
 * a title, the weeks it covers, its unit, a sentence saying what it shows, a readout for any
 * week by pointer or by arrow keys, and the same figures as a table. One line, one axis, a
 * hairline grid, a zero line when the figure goes below zero, and the latest value labelled.
 */

const DEFAULT_WIDTH = 300;
const H = 160;
const PAD = { left: 56, right: 12, top: 10, bottom: 24 };

/** Clean tick values that span the data and include zero. */
export function niceTicks(min: number, max: number, wanted = 4): number[] {
  const lo = Math.min(0, min);
  const hi = Math.max(0, max);
  if (hi === lo) return [0, 1];
  const rough = (hi - lo) / wanted;
  const power = 10 ** Math.floor(Math.log10(rough));
  const unit = [1, 2, 5, 10].map((m) => m * power).find((s) => s >= rough) ?? 10 * power;
  const ticks: number[] = [];
  for (
    let v = Math.floor(lo / unit) * unit;
    v <= Math.ceil(hi / unit) * unit + unit / 1e6;
    v += unit
  ) {
    ticks.push(Math.round(v / unit) * unit);
  }
  return ticks;
}

export function LineChart({ trend, onTableOpen }: { trend: Trend; onTableOpen?: () => void }) {
  const { points, unit, title, per } = trend;
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  // What a screen reader hears when an arrow key moves the chart. Only the keys fill it, so nothing
  // is announced when the page loads or when a mouse passes over the chart.
  const [announce, setAnnounce] = useState("");
  // Drawn at its real size, so the numbers on the axes are as readable as any other text.
  const plotRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(DEFAULT_WIDTH);
  useEffect(() => {
    const el = plotRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry?.contentRect.width ?? 0);
      if (width >= 160) setW(width);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const PLOT_W = W - PAD.left - PAD.right;
  const PLOT_H = H - PAD.top - PAD.bottom;

  const first = points[0];
  const last = points[points.length - 1];
  const tableId = `${id}-table`;
  if (!first || !last) {
    return (
      <figure className="gu-chart">
        <figcaption className="gu-chart__head">
          <span className="type-title">{title}</span>
        </figcaption>
        <p className="type-small muted">{trend.waiting ?? "No figures yet."}</p>
      </figure>
    );
  }

  const ticks = niceTicks(
    Math.min(...points.map((p) => p.value)),
    Math.max(...points.map((p) => p.value)),
  );
  const yMin = ticks[0] as number;
  const yMax = ticks[ticks.length - 1] as number;
  const span = last.week - first.week;
  const x = (week: number) =>
    PAD.left + (span === 0 ? PLOT_W / 2 : ((week - first.week) / span) * PLOT_W);
  const y = (value: number) => PAD.top + PLOT_H - ((value - yMin) / (yMax - yMin)) * PLOT_H;

  const shownIndex = active ?? points.length - 1;
  const shown = points[shownIndex] as (typeof points)[number];
  const path = points
    .map((p, i) => `${i === 0 ? "M" : "L"}${x(p.week).toFixed(1)},${y(p.value).toFixed(1)}`)
    .join(" ");
  const f = (v: number) => formatTrendValue(unit, v);
  /** The same words as the figure above the chart, for one week: "$270 in week 1". */
  const readout = (index: number) => {
    const p = points[index] as (typeof points)[number];
    return `${f(p.value)} in week ${p.week}${index === points.length - 1 ? " (latest)" : ""}`;
  };
  const axis = (v: number) => formatTrendValue(unit, v, true);

  const nearest = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    const at = ((event.clientX - box.left) / box.width) * W;
    let best = 0;
    points.forEach((p, i) => {
      if (
        Math.abs(x(p.week) - at) < Math.abs(x((points[best] as (typeof points)[number]).week) - at)
      )
        best = i;
    });
    setActive(best);
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = active ?? points.length - 1;
    const next =
      event.key === "ArrowLeft"
        ? at - 1
        : event.key === "ArrowRight"
          ? at + 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? points.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    const index = Math.min(points.length - 1, Math.max(0, next));
    setActive(index);
    setAnnounce(readout(index));
  };

  const xTicks = [
    ...new Set([
      first.week,
      points[Math.floor((points.length - 1) / 2)]?.week ?? first.week,
      last.week,
    ]),
  ];

  return (
    <figure className="gu-chart">
      <figcaption className="gu-chart__head">
        <span className="type-title">{title}</span>
        <span className="type-small muted">
          {first.week === last.week ? `Week ${first.week}` : `Weeks ${first.week} to ${last.week}`}
          {", "}
          {per}
        </span>
      </figcaption>
      <p className="gu-chart__latest">
        <span className="gu-chart__value">{f(shown.value)}</span>
        <span className="type-small muted">
          {" "}
          in week {shown.week}
          {active === null || shownIndex === points.length - 1 ? " (latest)" : ""}
        </span>
      </p>

      <div
        className="gu-chart__plot"
        ref={plotRef}
        role="group"
        tabIndex={0}
        aria-label={`${title} by week. Use the left and right arrow keys to read each week.`}
        onPointerMove={nearest}
        onPointerLeave={() => setActive(null)}
        onBlur={() => {
          setActive(null);
          setAnnounce("");
        }}
        onKeyDown={onKey}
      >
        <svg
          width={W}
          height={H}
          viewBox={`0 0 ${W} ${H}`}
          aria-hidden="true"
          focusable="false"
          className="gu-chart__svg"
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                className={tick === 0 && yMin < 0 ? "gu-chart__zero" : "gu-chart__grid"}
              />
              <text
                x={PAD.left - 6}
                y={y(tick)}
                className="gu-chart__tick"
                textAnchor="end"
                dominantBaseline="middle"
              >
                {axis(tick)}
              </text>
            </g>
          ))}
          {xTicks.map((week) => (
            <text
              key={week}
              x={x(week)}
              y={H - 6}
              className="gu-chart__tick"
              // The ends lean inward so the first and last labels are never cut off.
              textAnchor={
                xTicks.length === 1 || (week !== first.week && week !== last.week)
                  ? "middle"
                  : week === first.week
                    ? "start"
                    : "end"
              }
            >
              Wk {week}
            </text>
          ))}
          {points.length > 1 ? <path d={path} className="gu-chart__line" /> : null}
          {active !== null ? (
            <line
              x1={x(shown.week)}
              x2={x(shown.week)}
              y1={PAD.top}
              y2={PAD.top + PLOT_H}
              className="gu-chart__cross"
            />
          ) : null}
          <circle cx={x(shown.week)} cy={y(shown.value)} r={6} className="gu-chart__ring" />
          <circle cx={x(shown.week)} cy={y(shown.value)} r={4} className="gu-chart__dot" />
        </svg>
      </div>
      <span className="sr-only" role="status" aria-atomic="true">
        {announce}
      </span>

      <p className="type-caption muted">{trendSummary(trend)}</p>

      <details
        className="gu-chart__table"
        onToggle={(event) => {
          if (event.currentTarget.open) onTableOpen?.();
        }}
      >
        <summary>Show {title.toLowerCase()} as a table</summary>
        <table id={tableId}>
          <caption className="sr-only">
            {title} by week, {per}
          </caption>
          <thead>
            <tr>
              <th scope="col">Week</th>
              <th scope="col">{title}</th>
            </tr>
          </thead>
          <tbody>
            {points.map((p) => (
              <tr key={p.week}>
                <th scope="row">{p.week}</th>
                <td>{f(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
