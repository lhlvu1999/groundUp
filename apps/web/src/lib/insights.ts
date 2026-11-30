import type { MetricSnapshot } from "@groundup/engine";
import { HEURISTIC_IDS, netMargin, runHeuristics } from "@groundup/metrics";
import type { Finding, FindingsReport, HeuristicId } from "@groundup/metrics";
import type { BusinessProfile } from "./business";
import { formatMoney, formatPercent } from "./format";
import type { GameView } from "./game";

/**
 * What the Insights screen shows (UX_SPEC.md §13): how the figures moved, which way each is going,
 * and what the findings rules saw, in the business's own words. Pure functions of a run's weekly
 * figures; nothing is stored and nothing is guessed.
 */

// ─── Trends ────────────────────────────────────────────────────────────────

export type TrendId = "revenue" | "profit" | "cash" | "customers" | "labor" | "margin";
export type TrendUnit = "money" | "count" | "percent";

export interface TrendPoint {
  /** The week, from 1. */
  week: number;
  /** Cents, a count, or a ratio (0.12 is 12%), by `unit`. */
  value: number;
}

export interface Trend {
  id: TrendId;
  title: string;
  unit: TrendUnit;
  /** What the figure means, for the chart's own caption: "per week" or "of sales". */
  per: string;
  points: TrendPoint[];
  /** What to say instead of a chart while there are no points. */
  waiting?: string;
}

/** One value as the screen shows it. */
export function formatTrendValue(unit: TrendUnit, value: number, compact = false): string {
  if (unit === "money") return formatMoney(value, { compact });
  if (unit === "percent") return formatPercent(value);
  return Math.round(value).toLocaleString("en-US");
}

/** The six trends the spec asks for, one point per week played. */
export function trends(snapshots: readonly MetricSnapshot[], profile: BusinessProfile): Trend[] {
  const per = (pick: (s: MetricSnapshot, i: number) => number | null): TrendPoint[] =>
    snapshots.flatMap((s, i) => {
      const value = pick(s, i);
      return value === null ? [] : [{ week: i + 1, value }];
    });
  const metric = (key: keyof MetricSnapshot["metrics"]) => (s: MetricSnapshot) =>
    s.metrics[key] ?? 0;
  return [
    {
      id: "revenue",
      title: "Revenue",
      unit: "money",
      per: "per week",
      points: per(metric("revenue")),
    },
    {
      id: "profit",
      title: "Profit",
      unit: "money",
      per: "per week",
      points: per(metric("profit")),
    },
    {
      id: "cash",
      title: "Cash",
      unit: "money",
      per: "at the end of each week",
      points: per(metric("cash")),
    },
    {
      id: "customers",
      title: profile.words.customers,
      unit: "count",
      per: "per week",
      points: per(metric("customers")),
    },
    {
      id: "labor",
      title: "Team cost",
      unit: "money",
      per: "per week",
      points: per(metric("labor")),
    },
    {
      id: "margin",
      title: "Profit margin",
      unit: "percent",
      per: "of sales, over the latest four weeks",
      // The share of sales left as profit over four whole weeks, so it starts in week 4: a launch
      // week's loss against almost no sales would dwarf everything after it.
      points: per((_, i) => (i < 3 ? null : netMargin(snapshots.slice(i - 3, i + 1)))),
      waiting: "Needs four weeks of figures.",
    },
  ];
}

/** Keeps a minus sign on the same line as its number when a sentence wraps. */
const keepMinus = (text: string): string => text.replace(/−(?=[$\d])/g, "−\u2060");

/** A plain sentence for a chart: where it started, where it is, and its highest and lowest. */
export function trendSummary(trend: Trend): string {
  const { points, unit, title } = trend;
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return `${title}: no figures yet.`;
  const f = (v: number) => formatTrendValue(unit, v);
  if (points.length === 1) return `${title} in week ${first.week}: ${f(first.value)}.`;
  let hi = first;
  let lo = first;
  for (const p of points) {
    if (p.value > hi.value) hi = p;
    if (p.value < lo.value) lo = p;
  }
  const span = `between week ${first.week} and week ${last.week}`;
  const movement =
    last.value === first.value
      ? `${title} stayed at ${f(last.value)} ${span}.`
      : `${title} ${last.value > first.value ? "rose" : "fell"} from ${f(first.value)} to ${f(last.value)} ${span}.`;
  const range =
    hi.value === lo.value
      ? ""
      : ` Highest: ${f(hi.value)} in week ${hi.week}. Lowest: ${f(lo.value)} in week ${lo.week}.`;
  return keepMinus(movement + range);
}

// ─── What changed ──────────────────────────────────────────────────────────

export interface Change {
  id: "revenue" | "profit" | "cash" | "customers";
  from: number;
  to: number;
  unit: TrendUnit;
  /** (to − from) ÷ |from|, or null when there was nothing to compare with. */
  ratio: number | null;
  direction: "up" | "down";
}

/** Changes smaller than this, in cents or in people, are not worth a line. */
const MIN_MONEY_CHANGE = 5_000;
const MIN_COUNT_CHANGE = 10;
/** A change must be at least this big, relative to where it started. */
export const MIN_RELATIVE_CHANGE = 0.05;
/** Past this (500%) the percentage is left out: it is a swing, not a rate. */
export const MAX_SHOWN_RATIO = 5;

/**
 * How the latest week moved from the one before, largest first, leaving out what barely moved. A
 * move is ranked by its size relative to where it started, capped so that a rise from almost
 * nothing cannot push out a real one.
 */
export function topChanges(snapshots: readonly MetricSnapshot[], limit = 3): Change[] {
  const now = snapshots[snapshots.length - 1];
  const before = snapshots[snapshots.length - 2];
  if (!now || !before) return [];
  const kinds: { id: Change["id"]; unit: TrendUnit }[] = [
    { id: "revenue", unit: "money" },
    { id: "profit", unit: "money" },
    { id: "cash", unit: "money" },
    { id: "customers", unit: "count" },
  ];
  const found: Change[] = [];
  for (const { id, unit } of kinds) {
    const from = before.metrics[id] ?? 0;
    const to = now.metrics[id] ?? 0;
    const delta = to - from;
    if (Math.abs(delta) < (unit === "money" ? MIN_MONEY_CHANGE : MIN_COUNT_CHANGE)) continue;
    // A percentage only means something against a real starting figure on the same side of zero.
    const ratio =
      from !== 0 && Math.sign(from) === Math.sign(to) && Math.abs(delta / from) <= MAX_SHOWN_RATIO
        ? delta / Math.abs(from)
        : null;
    if (ratio !== null && Math.abs(ratio) < MIN_RELATIVE_CHANGE) continue;
    found.push({ id, from, to, unit, ratio, direction: delta > 0 ? "up" : "down" });
  }
  const size = (c: Change) => (c.ratio === null ? 5 : Math.min(5, Math.abs(c.ratio)));
  return found.sort((a, b) => size(b) - size(a)).slice(0, limit);
}

/** "Revenue: $8,000, then $9,600 (up 20%)". */
export function changeText(change: Change, profile: BusinessProfile): string {
  const names = {
    revenue: "Revenue",
    profit: "Profit",
    cash: "Cash",
    customers: profile.words.customers,
  } as const;
  const f = (v: number) => formatTrendValue(change.unit, v);
  const size =
    change.ratio === null ? "" : ` (${change.direction} ${formatPercent(Math.abs(change.ratio))})`;
  return keepMinus(`${names[change.id]}: ${f(change.from)}, then ${f(change.to)}${size}`);
}

// ─── Findings, in words ────────────────────────────────────────────────────

/**
 * A number as the wording wants it: money with its sign, shares as whole percents, weeks of cash to
 * one decimal when small, anything else rounded. The name says which (`…Cents`, `…Pct`, `…Weeks`).
 */
export function formatFindingValue(name: string, value: number): string {
  if (name.endsWith("Cents")) return formatMoney(value);
  if (name.endsWith("Pct")) return String(Math.round(Math.abs(value)));
  if (name.endsWith("Weeks")) return value < 10 ? value.toFixed(1) : String(Math.round(value));
  return String(Math.round(value));
}

export interface FindingView {
  id: HeuristicId;
  kind: Finding["kind"];
  severity: Finding["severity"];
  title: string;
  explanation: string;
  evidence: string[];
  /** Likely causes seen in the figures; one line saying none stands out when there are none. */
  causes: string[];
  actions: string[];
  /** The estimate and its basis in one sentence, or null. */
  impact: string | null;
  confidence: { level: Finding["confidence"]["level"]; label: string; reasons: string[] };
}

const fill = (values: Record<string, number>): Record<string, string> =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, formatFindingValue(k, v)]));

export function findingView(finding: Finding, profile: BusinessProfile): FindingView {
  const t = profile.t;
  const values = fill(finding.values);
  const key = (part: string) => `finding.${finding.id}.${part}`;
  return {
    id: finding.id,
    kind: finding.kind,
    severity: finding.severity,
    title: t(key("title")),
    explanation: t(key("explanation"), values),
    evidence: finding.evidence.map((e) => t(key(`evidence.${e}`), values)),
    causes:
      finding.causes.length > 0
        ? finding.causes.map((c) => t(key(`cause.${c}`), values))
        : [t("finding.no_causes")],
    actions: finding.actions.map((a) => t(key(`action.${a}`), values)),
    impact: finding.impact
      ? t(key("impact"), {
          ...values,
          amount: formatMoney(finding.impact.cents),
          weeks: String(finding.impact.basisWeeks),
        })
      : null,
    confidence: {
      level: finding.confidence.level,
      label: t(`finding.confidence.level.${finding.confidence.level}`),
      reasons: finding.confidence.reasons.map((r) =>
        t(`finding.confidence.${r.key}`, fill(r.values)),
      ),
    },
  };
}

/** What could not be checked yet, in words: "Team cost against sales needs 6 weeks of figures. There are 4 so far." */
export function skippedText(
  skipped: FindingsReport["skipped"][number],
  profile: BusinessProfile,
): string {
  return profile.t("finding.skipped", {
    name: profile.t(`finding.${skipped.id}.check`),
    needWeeks: String(skipped.needWeeks),
    haveWeeks: String(skipped.haveWeeks),
  });
}

// ─── The whole screen ──────────────────────────────────────────────────────

export interface Insights {
  weeks: number;
  trends: Trend[];
  changes: Change[];
  risks: FindingView[];
  opportunities: FindingView[];
  /** The checks that ran and found nothing, by name. */
  clear: string[];
  waiting: string[];
}

export function insightsFor(view: GameView): Insights {
  const report = runHeuristics(view.snapshots);
  const views = report.findings.map((f) => findingView(f, view.profile));
  const found = new Set(report.findings.map((f) => f.id));
  return {
    weeks: report.weeks,
    trends: trends(view.snapshots, view.profile),
    changes: topChanges(view.snapshots),
    risks: views.filter((f) => f.kind === "risk"),
    opportunities: views.filter((f) => f.kind === "opportunity"),
    clear: HEURISTIC_IDS.filter((id) => report.checked.includes(id) && !found.has(id)).map((id) =>
      view.profile.t(`finding.${id}.check`),
    ),
    waiting: report.skipped.map((s) => skippedText(s, view.profile)),
  };
}

/**
 * What the activity log records when Insights is opened: how many weeks there were and which
 * findings were on the page, as rule ids and priorities. Never the wording, so the log stays small
 * (the server accepts at most 500 characters of data per entry) and says nothing a person typed.
 */
export function insightsViewedData(insights: Insights): {
  weeks: number;
  findings: { id: HeuristicId; severity: FindingView["severity"] }[];
} {
  return {
    weeks: insights.weeks,
    findings: [...insights.risks, ...insights.opportunities].map((f) => ({
      id: f.id,
      severity: f.severity,
    })),
  };
}
