import { describe, expect, it } from "vitest";
import {
  COMPLETION_WEEKS,
  EXPORT_FORMAT,
  EXPORT_FORMAT_VERSION,
  activeMinutes,
  isRunExport,
  renderSummary,
  summarizeExports,
  summarizeParticipant,
} from "./index";
import type { ExportedDecision, ExportedLogEntry, RunExport } from "./index";

const decision = (over: Partial<ExportedDecision> = {}): ExportedDecision => ({
  week: 3,
  event: "supplier_price_increase",
  option: "raise_price",
  automatic: false,
  predictedProfit: null,
  predictedCustomers: null,
  actualProfit: null,
  actualCustomers: null,
  verdict: null,
  reflection: null,
  ...over,
});

const at = (minute: number, name: string, session = "s1"): ExportedLogEntry => ({
  t: new Date(Date.UTC(2026, 0, 5, 10, minute)).toISOString(),
  name,
  session,
});

function makeExport(over: Partial<RunExport> & { played?: number } = {}): RunExport {
  const { played, ...rest } = over;
  const weeksPlayed = played ?? 12;
  return {
    format: EXPORT_FORMAT,
    formatVersion: EXPORT_FORMAT_VERSION,
    exportedAt: "2026-01-05T11:00:00.000Z",
    participant: "P01",
    versions: { engine: "0.2.0", content: "0.3.0" },
    run: {
      seed: "x",
      startedAt: "2026-01-05T10:00:00.000Z",
      status: weeksPlayed >= 12 ? "complete" : "running",
      weeksPlayed,
      runLengthWeeks: 12,
      location: "downtown",
      startingCash: 5_000_000,
    },
    weeks: Array.from({ length: weeksPlayed }, (_, i) => ({
      week: i + 1,
      cash: 4_000_000,
      customers: 500,
      revenue: 250_000,
      profit: 20_000,
      health: 70,
    })),
    decisions: [],
    record: null,
    log: [],
    ...rest,
  };
}

describe("isRunExport", () => {
  it("accepts an export and rejects anything else", () => {
    expect(isRunExport(makeExport())).toBe(true);
    expect(isRunExport(null)).toBe(false);
    expect(isRunExport({})).toBe(false);
    expect(isRunExport({ ...makeExport(), formatVersion: 99 })).toBe(false);
    expect(isRunExport({ ...makeExport(), log: "no" })).toBe(false);
  });
});

describe("activeMinutes", () => {
  it("adds up the gaps within a session", () => {
    const result = activeMinutes([at(0, "a"), at(2, "b"), at(5, "c")]);
    expect(result.sessions).toBe(1);
    expect(result.minutes).toBeCloseTo(5);
  });

  it("does not count time away: a long gap counts as five minutes", () => {
    const result = activeMinutes([at(0, "a"), at(60, "b")]);
    expect(result.minutes).toBeCloseTo(5);
  });

  it("counts sessions separately", () => {
    const result = activeMinutes([at(0, "a", "s1"), at(1, "b", "s1"), at(100, "a", "s2")]);
    expect(result.sessions).toBe(2);
    expect(result.minutes).toBeCloseTo(1);
  });

  it("ignores entries without a usable time", () => {
    expect(activeMinutes([{ t: "not a date", name: "a", session: "s" }]).minutes).toBe(0);
    expect(activeMinutes([]).sessions).toBe(0);
  });
});

describe("summarizeParticipant", () => {
  it("counts decisions, predictions and how many were right", () => {
    const data = makeExport({
      decisions: [
        decision({ week: 3, predictedProfit: "up", actualProfit: "up", verdict: "as_expected" }),
        decision({ week: 9, predictedProfit: "up", actualProfit: "down", verdict: "different" }),
        decision({ week: 10, verdict: null }),
        decision({ week: 11, automatic: true }),
      ],
    });
    const s = summarizeParticipant(data);
    expect(s.decisionsMade).toBe(3);
    expect(s.automaticDecisions).toBe(1);
    expect(s.predictionsMade).toBe(2);
    expect(s.predictionsJudged).toBe(2);
    expect(s.predictionsRight).toBe(1);
    expect(s.judgedEarly).toEqual({ judged: 1, right: 1 });
    expect(s.judgedLate).toEqual({ judged: 1, right: 0 });
  });

  it("does not count a prediction whose effect has not arrived as judged", () => {
    const s = summarizeParticipant(
      makeExport({ decisions: [decision({ predictedProfit: "up", verdict: null })] }),
    );
    expect(s.predictionsMade).toBe(1);
    expect(s.predictionsJudged).toBe(0);
  });

  it("counts a run as completed at the target number of weeks, or when it ends", () => {
    expect(summarizeParticipant(makeExport({ played: COMPLETION_WEEKS })).completed).toBe(true);
    expect(summarizeParticipant(makeExport({ played: COMPLETION_WEEKS - 1 })).completed).toBe(
      false,
    );
    const broke = makeExport({ played: 5 });
    if (broke.run) broke.run.status = "bankrupt";
    expect(summarizeParticipant(broke).completed).toBe(true);
  });

  it("reads taps and sessions from the log, and copes with no run", () => {
    const s = summarizeParticipant(
      makeExport({
        run: null,
        played: 0,
        log: [at(0, "session_started"), at(1, "explain_opened"), at(2, "decision_deferred")],
      }),
    );
    expect(s.explainTaps).toBe(1);
    expect(s.deferrals).toBe(1);
    expect(s.weeksPlayed).toBe(0);
    expect(s.outcome).toBe("none");
    expect(s.completed).toBe(false);
    expect(s.finalCash).toBeNull();
  });
});

describe("summarizeExports", () => {
  it("is honest with no one", () => {
    const g = summarizeExports([]);
    expect(g.completionRate).toBeNull();
    expect(g.meetsCompletionTarget).toBeNull();
    expect(g.accuracy).toBeNull();
    expect(renderSummary(g)).toContain("0 playtesters");
  });

  it("applies the 70% completion target", () => {
    const done = (id: string) => makeExport({ participant: id, played: 9 });
    const quit = (id: string) => makeExport({ participant: id, played: 3 });
    const seven = summarizeExports([
      ...["a", "b", "c", "d", "e", "f", "g"].map(done),
      ...["h", "i", "j"].map(quit),
    ]);
    expect(seven.completionRate).toBeCloseTo(0.7);
    expect(seven.meetsCompletionTarget).toBe(true);
    const six = summarizeExports([
      ...["a", "b", "c", "d", "e", "f"].map(done),
      ...["g", "h", "i", "j"].map(quit),
    ]);
    expect(six.meetsCompletionTarget).toBe(false);
  });

  it("pools prediction accuracy over everyone", () => {
    const a = makeExport({
      participant: "A",
      decisions: [
        decision({ week: 3, predictedProfit: "up", verdict: "as_expected" }),
        decision({ week: 4, predictedProfit: "up", verdict: "as_expected" }),
      ],
    });
    const b = makeExport({
      participant: "B",
      decisions: [
        decision({ week: 3, predictedProfit: "up", verdict: "different" }),
        decision({ week: 10, predictedProfit: "up", verdict: "partly" }),
      ],
    });
    const g = summarizeExports([a, b]);
    expect(g.judgedTotal).toBe(4);
    expect(g.accuracy).toBeCloseTo(0.5);
    expect(g.accuracyEarly).toBeCloseTo(2 / 3);
    expect(g.accuracyLate).toBe(0);
    expect(g.predictionRate).toBe(1);
  });

  it("prints one row per playtester and says how much to trust the trend", () => {
    const text = renderSummary(
      summarizeExports([makeExport({ participant: "P07" }), makeExport({ participant: "P08" })]),
    );
    expect(text).toContain("2 playtesters");
    expect(text).toContain("P07");
    expect(text).toContain("P08");
    expect(text).toContain("MET");
    expect(text).toContain("Supporting evidence only");
  });
});

describe("what the player was shown", () => {
  const withFindings = (shown: Record<number, { id: string; severity: string }[]>): RunExport => {
    const base = makeExport({ played: 6 });
    return { ...base, weeks: base.weeks.map((w) => ({ ...w, findings: shown[w.week] ?? [] })) };
  };
  const cash = { id: "cash_runway", severity: "high" };
  const lost = { id: "lost_sales", severity: "medium" };
  const viewed = (minute: number, findings: unknown): ExportedLogEntry => ({
    ...at(minute, "insights_viewed"),
    data: { weeks: 4, findings },
  });

  it("counts the screens opened: Insights, a chart's table, the health explanation, the debrief", () => {
    const s = summarizeParticipant(
      makeExport({
        log: [
          at(0, "insights_viewed"),
          at(1, "insights_viewed"),
          at(2, "chart_table_opened"),
          at(3, "health_sheet_opened"),
          at(4, "health_sheet_opened"),
          at(5, "health_sheet_opened"),
          at(6, "debrief_viewed"),
        ],
      }),
    );
    expect(s.insightsViews).toBe(2);
    expect(s.chartTableOpens).toBe(1);
    expect(s.healthSheetOpens).toBe(3);
    expect(s.debriefViews).toBe(1);
  });

  it("lists the findings that showed at the end of some week, once each, from the replay", () => {
    const s = summarizeParticipant(withFindings({ 3: [cash], 4: [cash, lost], 5: [lost] }));
    expect(s.findingsShown).toEqual(["cash_runway", "lost_sales"]);
  });

  it("lists the findings that were on the Insights page when it was opened, not those that were not", () => {
    const s = summarizeParticipant({
      ...withFindings({ 3: [cash], 4: [cash, lost] }),
      log: [viewed(0, [cash]), viewed(1, [cash])],
    });
    expect(s.findingsShown).toEqual(["cash_runway", "lost_sales"]);
    expect(s.findingsSeen).toEqual(["cash_runway"]); // lost sales showed, but was never opened onto
  });

  it("says nothing was seen when Insights was never opened", () => {
    const s = summarizeParticipant(withFindings({ 3: [cash] }));
    expect(s.insightsViews).toBe(0);
    expect(s.findingsSeen).toEqual([]);
  });

  it("copes with an export made before findings were recorded", () => {
    const s = summarizeParticipant(makeExport());
    expect(s.findingsShown).toEqual([]);
    expect(s.findingsSeen).toEqual([]);
  });

  it("ignores anything in a file that is not a finding, since a file can hold anything", () => {
    const base = makeExport({ played: 3 });
    const s = summarizeParticipant({
      ...base,
      weeks: base.weeks.map((w) => ({
        ...w,
        findings: [cash, null, 7, { severity: "high" }, { id: 4 }] as never,
      })),
      log: [
        viewed(0, "not a list"),
        viewed(1, [lost, "x", null, {}]),
        { ...at(2, "insights_viewed"), data: { findings: 5 } },
        at(3, "insights_viewed"),
      ],
    });
    expect(s.findingsShown).toEqual(["cash_runway"]);
    expect(s.findingsSeen).toEqual(["lost_sales"]);
    expect(s.insightsViews).toBe(4);
  });

  it("counts, across everyone, who opened each screen and who was shown and who saw each finding", () => {
    const a = {
      ...withFindings({ 3: [cash], 4: [cash, lost] }),
      participant: "P01",
      log: [
        viewed(0, [cash, lost]),
        at(1, "health_sheet_opened"),
        at(2, "debrief_viewed"),
        at(3, "money_table_opened"),
        at(4, "money_table_opened"),
      ],
    };
    const b = {
      ...withFindings({ 3: [cash] }),
      participant: "P02",
      log: [at(0, "chart_table_opened")],
    };
    const c = { ...withFindings({ 4: [lost] }), participant: "P03", log: [viewed(0, [])] };
    const g = summarizeExports([a, b, c]);
    expect(g.openedInsights).toBe(2); // P01 and P03
    expect(g.openedChartTable).toBe(1);
    expect(g.openedMoneyTable).toBe(1); // P01, who opened it twice, counts once
    expect(g.openedHealthSheet).toBe(1);
    expect(g.openedDebrief).toBe(1);
    expect(g.findings).toEqual([
      { id: "cash_runway", shown: 2, seen: 1 }, // shown to P01 and P02; only P01 saw it
      { id: "lost_sales", shown: 2, seen: 1 }, // shown to P01 and P03; P03 opened Insights with none showing
    ]);
  });

  it("counts each time the money table was opened, and prints how many opened it; an export from before it existed has none", () => {
    const some = summarizeExports([
      {
        ...makeExport(),
        participant: "P01",
        log: [at(0, "money_table_opened"), at(1, "money_table_opened")],
      },
    ]);
    expect(some.participants[0]?.moneyTableOpens).toBe(2);
    expect(renderSummary(some)).toContain("the money table 1");
    const none = summarizeExports([makeExport()]);
    expect(none.participants[0]?.moneyTableOpens).toBe(0);
    expect(renderSummary(none)).toContain("the money table 0");
  });

  it("says so when no finding showed, and lists them with who saw them when some did", () => {
    expect(renderSummary(summarizeExports([makeExport()]))).toContain(
      "Findings: none was showing at the end of any week.",
    );
    const text = renderSummary(
      summarizeExports([
        { ...withFindings({ 3: [cash] }), log: [viewed(0, [cash])] },
        withFindings({ 3: [cash] }),
      ]),
    );
    expect(text).toContain("cash_runway: shown to 2, seen by 1");
    expect(text).toContain("Insights 1");
  });

  it("puts the Insights and debrief counts in each playtester's row", () => {
    const text = renderSummary(
      summarizeExports([
        makeExport({
          log: [at(0, "insights_viewed"), at(1, "insights_viewed"), at(2, "debrief_viewed")],
        }),
      ]),
    );
    const [header, row] = text.split("\n").slice(-2) as [string, string];
    expect(header).toContain("insights");
    expect(header).toContain("debrief");
    const cells = (line: string) => line.trim().split(/\s{2,}/);
    expect(cells(row)[cells(header).indexOf("insights")]).toBe("2");
    expect(cells(row)[cells(header).indexOf("debrief")]).toBe("1");
  });
});
