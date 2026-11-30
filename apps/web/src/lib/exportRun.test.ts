import { runHeuristics, summarizeExports, isRunExport } from "@groundup/metrics";
import { describe, expect, it } from "vitest";
import { clearLog, readLog, setLogRun, track } from "./analytics";
import { buildRunExport, exportFileName } from "./exportRun";
import { createRun, deriveView, finishWeek, setReflection, stageDecision } from "./game";
import type { SavedRun } from "./game";
import { NOW, seededRun } from "../test/helpers";

/** Two weeks played, the supplier event decided with a prediction, then the week finished. */
function runWithADecision(): SavedRun {
  let run = seededRun(2, "export-seed");
  const event = deriveView(run).undecided.find((e) => e.definitionId === "supplier_price_increase");
  const id = event?.instanceId as string;
  run = stageDecision(
    run,
    {
      eventInstanceId: id,
      optionId: "raise_price",
      prediction: { profit: "up", customers: "down" },
    },
    NOW,
  );
  run = finishWeek(run, deriveView(run).model, NOW);
  return setReflection(run, id, "smaller", NOW);
}

describe("buildRunExport", () => {
  it("describes the run by replaying it", () => {
    const run = runWithADecision();
    const data = buildRunExport({ save: run, log: [], participant: " P03 ", now: NOW });
    const view = deriveView(run);

    expect(data.participant).toBe("P03");
    expect(data.run).toMatchObject({
      seed: "export-seed",
      status: "running",
      weeksPlayed: 3,
      runLengthWeeks: 12,
      location: "downtown",
      startingCash: 5_000_000,
    });
    expect(data.weeks).toHaveLength(3);
    expect(data.weeks.map((w) => w.week)).toEqual([1, 2, 3]);
    expect(data.weeks[2]?.cash).toBe(view.state.cash);
    expect(data.record).toEqual(run.record);
  });

  it("records each decision with what was predicted, what happened, and the reflection", () => {
    const data = buildRunExport({
      save: runWithADecision(),
      log: [],
      participant: "P01",
      now: NOW,
    });
    const supplier = data.decisions.filter((d) => d.event === "supplier_price_increase");
    expect(supplier).toHaveLength(1);
    const d = supplier[0];
    expect(d).toMatchObject({
      week: 3,
      option: "raise_price",
      automatic: false,
      predictedProfit: "up",
      predictedCustomers: "down",
      reflection: "smaller change",
    });
    // A price rise takes customers away, so the engine's own trace must say "down".
    expect(d?.actualCustomers).toBe("down");
    expect(["as_expected", "partly", "different"]).toContain(d?.verdict);
  });

  it("marks decisions that applied by themselves because time ran out", () => {
    const data = buildRunExport({ save: seededRun(8), log: [], participant: "P01", now: NOW });
    const automatic = data.decisions.filter((d) => d.automatic);
    expect(automatic.length).toBeGreaterThan(0);
    expect(automatic.every((d) => d.predictedProfit === null && d.reflection === null)).toBe(true);
    const summary = summarizeExports([data]).participants[0];
    expect(summary?.automaticDecisions).toBe(automatic.length);
    expect(summary?.decisionsMade).toBe(0);
  });

  it("produces a file the summary script accepts, end to end", () => {
    const data = buildRunExport({
      save: runWithADecision(),
      log: [],
      participant: "P01",
      now: NOW,
    });
    const roundTripped: unknown = JSON.parse(JSON.stringify(data));
    expect(isRunExport(roundTripped)).toBe(true);
    const group = summarizeExports([data]);
    expect(group.count).toBe(1);
    expect(group.participants[0]?.predictionsMade).toBe(1);
    expect(group.participants[0]?.weeksPlayed).toBe(3);
  });

  it("leaves out other runs' log entries but keeps the session's", () => {
    const run = seededRun(1);
    const entry = (name: string, runId?: string) => ({
      t: NOW,
      name: name as never,
      session: "s1",
      ...(runId ? { run: runId } : {}),
    });
    const data = buildRunExport({
      save: run,
      log: [
        entry("session_started"),
        entry("event_viewed", run.startedAt),
        entry("event_viewed", "other"),
      ],
      participant: "P01",
      now: NOW,
    });
    expect(data.log.map((e) => e.name)).toEqual(["session_started", "event_viewed"]);
    expect(data.log.every((e) => e.run === undefined || e.run === run.startedAt)).toBe(true);
  });

  it("does not count earlier visits that never touched this run", () => {
    const run = seededRun(1);
    const at = (t: string, name: string, session: string, runId?: string) => ({
      t,
      name: name as never,
      session,
      ...(runId ? { run: runId } : {}),
    });
    const data = buildRunExport({
      save: run,
      log: [
        // An earlier visit: before this run, and about another one.
        at("2026-01-01T09:00:00.000Z", "session_started", "old"),
        at("2026-01-01T09:20:00.000Z", "event_viewed", "old", "other"),
        // This run's visit: starts with no run yet, then opens the business.
        at("2026-01-02T09:00:00.000Z", "session_started", "mine"),
        at("2026-01-02T09:02:00.000Z", "run_started", "mine", run.startedAt),
        at("2026-01-02T09:06:00.000Z", "week_finished", "mine", run.startedAt),
      ],
      participant: "P01",
      now: NOW,
    });
    expect(data.log.map((e) => e.session)).toEqual(["mine", "mine", "mine"]);
    const group = summarizeExports([data]);
    expect(group.participants[0]?.sessions).toBe(1);
    expect(group.participants[0]?.activeMinutes).toBeCloseTo(6, 5);
  });

  it("exports the log alone when there is no business", () => {
    const data = buildRunExport({
      save: null,
      log: [{ t: NOW, name: "session_started", session: "s1" }],
      participant: "P01",
      now: NOW,
    });
    expect(data.run).toBeNull();
    expect(data.weeks).toEqual([]);
    expect(data.log).toHaveLength(1);
  });

  it("does not crash on a save that cannot be replayed", () => {
    const run = seededRun(1);
    const broken: SavedRun = { ...run, record: { ...run.record, engineVersion: "0.0.1" } };
    const data = buildRunExport({ save: broken, log: [], participant: "P01", now: NOW });
    expect(data.run).toBeNull();
  });
});

describe("the findings in an export", () => {
  /** A thin-cash start: the cash finding is high from week 3 (see the Insights tests). */
  const thin = (weeks: number): SavedRun => {
    let run = createRun({
      initial: {
        businessName: "T",
        businessType: "coffee_shop",
        locationId: "downtown",
        startingCash: 2_500_000,
        startDate: "2026-01-05",
      },
      seed: "ins-a",
    });
    for (let i = 0; i < weeks; i++) run = finishWeek(run);
    return run;
  };

  it("records what each week's figures showed, rebuilt by replay", () => {
    const data = buildRunExport({ save: thin(5), log: [], participant: "P01", now: NOW });
    expect(data.weeks.map((w) => w.findings?.length)).toEqual([0, 0, 1, 1, 1]);
    for (const w of data.weeks.slice(2)) {
      expect(w.findings).toEqual([{ id: "cash_runway", severity: "high" }]);
    }
    const view = deriveView(thin(5));
    data.weeks.forEach((w, i) => {
      const expected = runHeuristics(view.snapshots.slice(0, i + 1)).findings;
      expect(w.findings).toEqual(expected.map((f) => ({ id: f.id, severity: f.severity })));
    });
  });

  it("records each finding's own priority, not a fixed one, including an opportunity", () => {
    let run = createRun({
      initial: {
        businessName: "T",
        businessType: "coffee_shop",
        locationId: "downtown",
        startingCash: 5_000_000,
        startDate: "2026-01-05",
      },
      seed: "a",
    });
    for (let i = 0; i < 12; i++) run = finishWeek(run);
    const data = buildRunExport({ save: run, log: [], participant: "P01", now: NOW });
    const view = deriveView(run);
    const real = runHeuristics(view.snapshots).findings.find((f) => f.id === "lost_sales");
    expect(real).toBeDefined();
    expect(real?.severity).not.toBe("high"); // an opportunity is never high
    expect(data.weeks.at(-1)?.findings).toContainEqual({
      id: "lost_sales",
      severity: real?.severity,
    });
  });

  it("records ids and priorities only, never the wording", () => {
    const data = buildRunExport({ save: thin(5), log: [], participant: "P01", now: NOW });
    for (const w of data.weeks)
      for (const f of w.findings ?? []) expect(Object.keys(f).sort()).toEqual(["id", "severity"]);
    expect(JSON.stringify(data.weeks)).not.toMatch(/could run short/);
  });

  it("is empty each week for a run with nothing to show, not missing", () => {
    const data = buildRunExport({
      save: seededRun(2, "calm"),
      log: [],
      participant: "P01",
      now: NOW,
    });
    expect(data.weeks.every((w) => Array.isArray(w.findings))).toBe(true);
  });

  it("reaches the summary as findings shown, and as seen only when Insights was opened with them", () => {
    const save = thin(5);
    const unseen = buildRunExport({ save, log: [], participant: "P01", now: NOW });
    const seen = buildRunExport({
      save,
      log: [
        {
          t: NOW,
          name: "insights_viewed",
          session: "s1",
          run: save.startedAt,
          data: { weeks: 5, findings: [{ id: "cash_runway", severity: "high" }] },
        },
      ],
      participant: "P02",
      now: NOW,
    });
    const group = summarizeExports([unseen, seen]);
    expect(group.findings).toEqual([{ id: "cash_runway", shown: 2, seen: 1 }]);
    expect(group.openedInsights).toBe(1);
  });
});

describe("exportFileName", () => {
  it("makes a safe name from the label and the date", () => {
    expect(exportFileName("P03", "2026-01-05T10:00:00.000Z")).toBe("groundup-P03-2026-01-05.json");
    expect(exportFileName("a b/../c", "2026-01-05T10:00:00.000Z")).toBe(
      "groundup-a-b-c-2026-01-05.json",
    );
    expect(exportFileName("  ", "2026-01-05T10:00:00.000Z")).toBe("groundup-run-2026-01-05.json");
  });
});

describe("the activity log", () => {
  it("tags every entry with the session, and with the run once one is open", () => {
    clearLog();
    setLogRun(null);
    track("session_started");
    setLogRun("run-1");
    track("event_viewed", { event: "x" });
    setLogRun(null);
    const [a, b] = readLog();
    expect(a?.session).toBeTruthy();
    expect(a?.run).toBeUndefined();
    expect(b?.run).toBe("run-1");
    expect(b?.session).toBe(a?.session);
    expect(b?.data).toEqual({ event: "x" });
  });
});
