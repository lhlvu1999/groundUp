/**
 * Playtest measures (STAGE0_PLAN.md D5 and §9).
 *
 * The web app writes one JSON file per playtester ("Export run"). This module defines that
 * format and turns a folder of them into the numbers the gate review needs. It is pure: it
 * reads plain data and never touches files, the clock or the network, so the same code runs in
 * the browser tests and in the command-line script.
 */

export const EXPORT_FORMAT = "groundup-run-export";
export const EXPORT_FORMAT_VERSION = 1;

/** The exit criterion for A1: how many weeks a playtester must finish. */
export const COMPLETION_WEEKS = 8;
/** The exit criterion for A1: the share of playtesters who must get that far. */
export const COMPLETION_TARGET = 0.7;
/** Longest gap between two events that still counts as the person being at the screen. */
export const IDLE_GAP_MS = 5 * 60 * 1000;

type Direction = "down" | "flat" | "up";
export type Verdict = "as_expected" | "partly" | "different";

export interface ExportedLogEntry {
  t: string;
  name: string;
  session?: string;
  run?: string;
  data?: Record<string, unknown>;
}

/** One finding as the playtest records it: which rule, and how high a priority it showed at. */
export interface ExportedFinding {
  id: string;
  severity: string;
}

export interface ExportedWeek {
  week: number;
  cash: number;
  customers: number;
  revenue: number;
  profit: number;
  health: number | null;
  /**
   * What the findings rules showed at the end of this week, rebuilt by replay (so it is exact and
   * cannot be lost when the log is trimmed). Absent in exports made before findings existed.
   */
  findings?: ExportedFinding[];
}

export interface ExportedDecision {
  week: number;
  event: string;
  option: string;
  /** True when the event expired and its default option applied. */
  automatic: boolean;
  predictedProfit: Direction | null;
  predictedCustomers: Direction | null;
  actualProfit: Direction | null;
  actualCustomers: Direction | null;
  /** Null when no prediction was made, or its effect arrives in a later week. */
  verdict: Verdict | null;
  reflection: string | null;
}

export interface RunExport {
  format: typeof EXPORT_FORMAT;
  formatVersion: typeof EXPORT_FORMAT_VERSION;
  exportedAt: string;
  /** A label the facilitator types, such as "P03". Never a name. */
  participant: string;
  /** `model` is the fingerprint of the rules the run was played on (absent on older runs). */
  versions: { engine: string; content: string; model?: string };
  run: null | {
    seed: string;
    startedAt: string;
    status: "running" | "bankrupt" | "complete";
    weeksPlayed: number;
    runLengthWeeks: number;
    location: string;
    startingCash: number;
  };
  weeks: ExportedWeek[];
  decisions: ExportedDecision[];
  /** The engine's own replayable record, so the run can be re-simulated exactly. */
  record: unknown;
  log: ExportedLogEntry[];
}

export function isRunExport(x: unknown): x is RunExport {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return (
    o.format === EXPORT_FORMAT &&
    o.formatVersion === EXPORT_FORMAT_VERSION &&
    typeof o.participant === "string" &&
    Array.isArray(o.weeks) &&
    Array.isArray(o.decisions) &&
    Array.isArray(o.log)
  );
}

// ─── One playtester ────────────────────────────────────────────────────────

export interface ParticipantSummary {
  participant: string;
  weeksPlayed: number;
  /** Reached the number of weeks the exit criterion asks for, or the run ended. */
  completed: boolean;
  outcome: "complete" | "bankrupt" | "running" | "none";
  decisionsMade: number;
  automaticDecisions: number;
  predictionsMade: number;
  /** Predictions that could be compared with what happened. */
  predictionsJudged: number;
  predictionsRight: number;
  /** Judged predictions in the first half of the run, then the second. */
  judgedEarly: { judged: number; right: number };
  judgedLate: { judged: number; right: number };
  deferrals: number;
  reflections: number;
  explainTaps: number;
  /**
   * Times they opened Insights, the health explanation and the debrief, a chart's table, and the
   * "Where the money went" table. An export from before that table existed has none.
   */
  insightsViews: number;
  healthSheetOpens: number;
  debriefViews: number;
  chartTableOpens: number;
  moneyTableOpens: number;
  /** Findings that were showing at the end of at least one week of this run, by replay. */
  findingsShown: string[];
  /** Of those, the ones that were on the Insights page when they opened it. */
  findingsSeen: string[];
  sessions: number;
  activeMinutes: number;
  decisionsPerSession: number;
  finalCash: number | null;
  finalHealth: number | null;
}

const countLog = (log: ExportedLogEntry[], name: string): number =>
  log.filter((e) => e.name === name).length;

/** The ids in a list of findings, ignoring anything that is not one: a file can hold anything. */
function findingIds(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((f) =>
    typeof f === "object" && f !== null && typeof (f as { id?: unknown }).id === "string"
      ? [(f as { id: string }).id]
      : [],
  );
}

const unique = (ids: string[]): string[] => [...new Set(ids)].sort();

/** Time actually spent at the screen: gaps longer than five minutes count as being away. */
export function activeMinutes(log: ExportedLogEntry[]): { sessions: number; minutes: number } {
  const bySession = new Map<string, number[]>();
  for (const entry of log) {
    const time = Date.parse(entry.t);
    if (Number.isNaN(time)) continue;
    const key = entry.session ?? "unknown";
    const times = bySession.get(key) ?? [];
    times.push(time);
    bySession.set(key, times);
  }
  let ms = 0;
  for (const times of bySession.values()) {
    times.sort((a, b) => a - b);
    for (let i = 1; i < times.length; i++) {
      ms += Math.min((times[i] as number) - (times[i - 1] as number), IDLE_GAP_MS);
    }
  }
  return { sessions: bySession.size, minutes: ms / 60_000 };
}

export function summarizeParticipant(data: RunExport): ParticipantSummary {
  const weeksPlayed = data.run?.weeksPlayed ?? 0;
  const outcome = data.run?.status ?? "none";
  const chosen = data.decisions.filter((d) => !d.automatic);
  const judged = data.decisions.filter((d) => d.verdict !== null);
  const isRight = (d: ExportedDecision) => d.verdict === "as_expected";
  const half = Math.max(1, Math.ceil((data.run?.runLengthWeeks ?? 12) / 2));
  const early = judged.filter((d) => d.week <= half);
  const late = judged.filter((d) => d.week > half);
  const { sessions, minutes } = activeMinutes(data.log);
  const last = data.weeks[data.weeks.length - 1];

  return {
    participant: data.participant,
    weeksPlayed,
    completed: weeksPlayed >= COMPLETION_WEEKS || outcome === "complete" || outcome === "bankrupt",
    outcome,
    decisionsMade: chosen.length,
    automaticDecisions: data.decisions.length - chosen.length,
    predictionsMade: chosen.filter((d) => d.predictedProfit || d.predictedCustomers).length,
    predictionsJudged: judged.length,
    predictionsRight: judged.filter(isRight).length,
    judgedEarly: { judged: early.length, right: early.filter(isRight).length },
    judgedLate: { judged: late.length, right: late.filter(isRight).length },
    deferrals: countLog(data.log, "decision_deferred"),
    reflections: chosen.filter((d) => d.reflection !== null).length,
    explainTaps: countLog(data.log, "explain_opened"),
    insightsViews: countLog(data.log, "insights_viewed"),
    healthSheetOpens: countLog(data.log, "health_sheet_opened"),
    debriefViews: countLog(data.log, "debrief_viewed"),
    chartTableOpens: countLog(data.log, "chart_table_opened"),
    moneyTableOpens: countLog(data.log, "money_table_opened"),
    findingsShown: unique(data.weeks.flatMap((w) => findingIds(w.findings))),
    findingsSeen: unique(
      data.log
        .filter((e) => e.name === "insights_viewed")
        .flatMap((e) => findingIds(e.data?.findings)),
    ),
    sessions,
    activeMinutes: minutes,
    decisionsPerSession: sessions > 0 ? chosen.length / sessions : 0,
    finalCash: last ? last.cash : null,
    finalHealth: last ? last.health : null,
  };
}

// ─── Everyone ──────────────────────────────────────────────────────────────

export interface GroupSummary {
  participants: ParticipantSummary[];
  count: number;
  completed: number;
  /** Share who finished the weeks the exit criterion asks for. Null with no one. */
  completionRate: number | null;
  meetsCompletionTarget: boolean | null;
  bankrupt: number;
  predictionRate: number | null;
  /** Share of judged predictions that came out "as expected". */
  accuracy: number | null;
  accuracyEarly: number | null;
  accuracyLate: number | null;
  judgedTotal: number;
  /** How many playtesters opened each screen at least once. */
  openedInsights: number;
  openedHealthSheet: number;
  openedDebrief: number;
  openedChartTable: number;
  openedMoneyTable: number;
  /**
   * For each finding that showed to anyone: how many playtesters had it showing at the end of some
   * week, and how many of them had it on screen when they opened Insights. The gap between the two
   * is the people who were never told.
   */
  findings: { id: string; shown: number; seen: number }[];
  meanActiveMinutes: number | null;
  meanDecisionsPerSession: number | null;
}

const ratio = (num: number, den: number): number | null => (den > 0 ? num / den : null);
const mean = (xs: number[]): number | null =>
  xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : null;

export function summarizeExports(exports: RunExport[]): GroupSummary {
  const participants = exports.map(summarizeParticipant);
  const sum = (pick: (p: ParticipantSummary) => number) =>
    participants.reduce((acc, p) => acc + pick(p), 0);
  const completed = participants.filter((p) => p.completed).length;
  const completionRate = ratio(completed, participants.length);

  return {
    participants,
    count: participants.length,
    completed,
    completionRate,
    meetsCompletionTarget: completionRate === null ? null : completionRate >= COMPLETION_TARGET,
    bankrupt: participants.filter((p) => p.outcome === "bankrupt").length,
    predictionRate: ratio(
      sum((p) => p.predictionsMade),
      sum((p) => p.decisionsMade),
    ),
    accuracy: ratio(
      sum((p) => p.predictionsRight),
      sum((p) => p.predictionsJudged),
    ),
    accuracyEarly: ratio(
      sum((p) => p.judgedEarly.right),
      sum((p) => p.judgedEarly.judged),
    ),
    accuracyLate: ratio(
      sum((p) => p.judgedLate.right),
      sum((p) => p.judgedLate.judged),
    ),
    judgedTotal: sum((p) => p.predictionsJudged),
    openedInsights: participants.filter((p) => p.insightsViews > 0).length,
    openedHealthSheet: participants.filter((p) => p.healthSheetOpens > 0).length,
    openedDebrief: participants.filter((p) => p.debriefViews > 0).length,
    openedChartTable: participants.filter((p) => p.chartTableOpens > 0).length,
    openedMoneyTable: participants.filter((p) => p.moneyTableOpens > 0).length,
    findings: unique(participants.flatMap((p) => p.findingsShown)).map((id) => ({
      id,
      shown: participants.filter((p) => p.findingsShown.includes(id)).length,
      seen: participants.filter((p) => p.findingsSeen.includes(id)).length,
    })),
    meanActiveMinutes: mean(participants.map((p) => p.activeMinutes)),
    meanDecisionsPerSession: mean(participants.map((p) => p.decisionsPerSession)),
  };
}

// ─── Plain-text report ─────────────────────────────────────────────────────

const pct = (x: number | null): string => (x === null ? "n/a" : `${Math.round(x * 100)}%`);
const num = (x: number | null, digits = 1): string => (x === null ? "n/a" : x.toFixed(digits));

export function renderSummary(group: GroupSummary): string {
  const lines: string[] = [];
  const target = `${Math.round(COMPLETION_TARGET * 100)}%`;
  lines.push(`Playtest summary: ${group.count} playtester${group.count === 1 ? "" : "s"}`);
  lines.push("");
  lines.push(
    `A1 completion (${COMPLETION_WEEKS} weeks): ${group.completed} of ${group.count} = ${pct(group.completionRate)}  (target ${target}) ` +
      (group.meetsCompletionTarget === null ? "" : group.meetsCompletionTarget ? "MET" : "NOT MET"),
  );
  lines.push(`  ran out of cash: ${group.bankrupt}`);
  lines.push(
    `Predictions made on ${pct(group.predictionRate)} of decisions; ${group.judgedTotal} could be compared with the result`,
  );
  lines.push(
    `  accuracy (as expected): ${pct(group.accuracy)}; first half ${pct(group.accuracyEarly)}, second half ${pct(group.accuracyLate)}`,
  );
  lines.push(
    "  Supporting evidence only: a few decisions per person is too few to call a trend. Weight the teach-back.",
  );
  lines.push(
    `Time at the screen: ${num(group.meanActiveMinutes)} min on average; ${num(group.meanDecisionsPerSession)} decisions per session`,
  );
  lines.push(
    `Screens opened (of ${group.count}): Insights ${group.openedInsights}, a chart's table ${group.openedChartTable}, the money table ${group.openedMoneyTable}, the health explanation ${group.openedHealthSheet}, the debrief ${group.openedDebrief}`,
  );
  if (group.findings.length === 0) {
    lines.push("Findings: none was showing at the end of any week.");
  } else {
    lines.push("Findings (showing at the end of some week / on screen when they opened Insights):");
    for (const f of group.findings) {
      lines.push(`  ${f.id}: shown to ${f.shown}, seen by ${f.seen}`);
    }
  }
  lines.push("");

  const header = [
    "who",
    "weeks",
    "outcome",
    "decided",
    "auto",
    "predicted",
    "right/judged",
    "deferred",
    "explain",
    "insights",
    "debrief",
    "min",
    "cash",
    "health",
  ];
  const rows = group.participants.map((p) => [
    p.participant,
    String(p.weeksPlayed),
    p.outcome,
    String(p.decisionsMade),
    String(p.automaticDecisions),
    String(p.predictionsMade),
    `${p.predictionsRight}/${p.predictionsJudged}`,
    String(p.deferrals),
    String(p.explainTaps),
    String(p.insightsViews),
    String(p.debriefViews),
    num(p.activeMinutes),
    p.finalCash === null ? "n/a" : `$${Math.round(p.finalCash / 100).toLocaleString("en-US")}`,
    p.finalHealth === null ? "n/a" : String(p.finalHealth),
  ]);
  const widths = header.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => (r[i] as string).length)),
  );
  const fmt = (cells: string[]) =>
    cells
      .map((c, i) => c.padEnd(widths[i] as number))
      .join("  ")
      .trimEnd();
  lines.push(fmt(header));
  for (const row of rows) lines.push(fmt(row));
  return lines.join("\n");
}
