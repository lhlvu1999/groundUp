import { beforeEach, describe, expect, it, vi } from "vitest";
import { SHARE_CONSENT_VERSION, redactForSharing, summarizeExports } from "@groundup/metrics";
import type { RunExport } from "@groundup/metrics";
import { createApp } from "./app";
import { buildReport, renderReport } from "./analytics";
import pg from "pg";
import { openDb, pgDb, pgliteDb, survivePoolErrors } from "./db";
import type { Db } from "./db";
import { deleteByLabel } from "./delete-label";
import { CHANNELS, LOCATIONS, makeExport, uuid } from "./fixtures";
import { migrate } from "./migrate";
import { submissionSchema } from "./schema";
import { purgeRuns } from "./purge";
import { deleteRun, saveRun } from "./store";
import { RejectedRun } from "./verify";

let db: Db;

/**
 * By default the tests run on PGlite. Set TEST_DATABASE_URL to run the same tests on a real
 * Postgres (see apps/api/README.md). That database is wiped before every test, so the name
 * must end in "_test": anything else is refused.
 */
async function freshDb(): Promise<Db> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return pgliteDb();
  if (!/_test$/.test(new URL(url).pathname.slice(1))) {
    throw new Error("TEST_DATABASE_URL must point at a database whose name ends in _test");
  }
  const real = pgDb(url);
  await real.exec("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  return real;
}

beforeEach(async () => {
  await db?.close().catch(() => {});
  db = await freshDb();
  await migrate(db);
});

const submit = (data: RunExport, clientRunId = uuid()) =>
  submissionSchema.parse({
    clientRunId,
    consentVersion: SHARE_CONSENT_VERSION,
    mode: "simulation",
    export: redactForSharing(data),
  });

const count = async (table: string) =>
  (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table}`)).rows[0]!.n;

describe("migrations", () => {
  it("apply once and are a no-op the second time", async () => {
    const fresh = await freshDb();
    expect(await migrate(fresh)).toEqual(["001_init.sql", "002_synthetic_source.sql"]);
    expect(await migrate(fresh)).toEqual([]);
    const tables = await fresh.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY 1",
    );
    expect(tables.rows.map((t) => t.table_name)).toEqual([
      "run_decisions",
      "run_events",
      "run_weeks",
      "runs",
      "schema_migrations",
    ]);
  });
});

describe("saving a run", () => {
  it("stores the run, its weeks, decisions and activity, replay-verified and without the name", async () => {
    const data = makeExport({ seed: "alpha", maxWeeks: 12 });
    const saved = await saveRun(db, submit(data), { source: "player" });
    expect(saved.existed).toBe(false);
    expect(saved.deleteToken).toMatch(/^[0-9a-f]{48}$/);

    const run = (await db.query<Record<string, unknown>>("SELECT * FROM runs")).rows[0]!;
    expect(run.verified).toBe(true);
    expect(run.source).toBe("player");
    expect(run.participant_label).toBeNull();
    expect(run.status).toBe(data.run!.status);
    expect(run.weeks_played).toBe(data.weeks.length);
    expect(run.final_cash).toBe(data.weeks[data.weeks.length - 1]!.cash);
    expect(run.sessions).toBe(1);
    expect((run.record as { initial: { businessName: string } }).initial.businessName).toBe("");
    expect(JSON.stringify(run)).not.toContain("Corner Bean");
    // Only a hash of the token is kept.
    expect(run.delete_token_hash).not.toBe(saved.deleteToken);
    expect(String(run.delete_token_hash)).toHaveLength(64);

    expect(await count("run_weeks")).toBe(data.weeks.length);
    expect(await count("run_decisions")).toBe(data.decisions.length);
    expect(await count("run_events")).toBe(data.log.length);
  });

  it("blanks the business name itself, even when the client did not", async () => {
    for (const business of ["coffee_shop", "online_store"] as const) {
      const data = makeExport({ business, seed: `named-${business}`, maxWeeks: 12 });
      const typed = (data.record as { initial: { businessName: string } }).initial.businessName;
      expect(typed).not.toBe(""); // the fixture carries a typed name, as a real run does
      // Not passed through redactForSharing: this is a client that skipped it.
      const raw = submissionSchema.parse({
        clientRunId: uuid(),
        consentVersion: SHARE_CONSENT_VERSION,
        mode: "simulation",
        export: data,
      });
      await saveRun(db, raw, { source: "player" });
    }

    const rows = (
      await db.query<{
        record: { initial: Record<string, unknown> } & Record<string, unknown>;
        verified: boolean;
      }>("SELECT record, verified FROM runs ORDER BY business_category")
    ).rows;
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(row.record.initial.businessName).toBe("");
      expect(row.verified).toBe(true);
    }
    expect(JSON.stringify(rows)).not.toContain("Corner Bean");
    expect(JSON.stringify(rows)).not.toContain("Hearth");
    // Only the name is blanked: the rest of the record is exactly what was sent.
    const sent = makeExport({ business: "coffee_shop", seed: "named-coffee_shop", maxWeeks: 12 });
    const coffee = rows.find((r) => r.record.initial.businessType === "coffee_shop")!;
    const sentRecord = sent.record as { initial: Record<string, unknown> };
    expect(coffee.record).toEqual({
      ...sentRecord,
      initial: { ...sentRecord.initial, businessName: "" },
    });
  });

  it("stores the same client run once, and says so", async () => {
    const data = makeExport({ seed: "alpha", maxWeeks: 12 });
    const id = uuid();
    const first = await saveRun(db, submit(data, id), { source: "player" });
    const second = await saveRun(db, submit(data, id), { source: "player" });
    expect(second.existed).toBe(true);
    expect(second.id).toBe(first.id);
    expect(second.deleteToken).toBeUndefined();
    expect(await count("runs")).toBe(1);
    expect(await count("run_weeks")).toBe(data.weeks.length);
  });

  it("rejects numbers that the replay does not reproduce, and stores nothing", async () => {
    const data = makeExport({ seed: "alpha", maxWeeks: 12 });
    data.weeks[3]!.cash += 100_000;
    await expect(saveRun(db, submit(data), { source: "player" })).rejects.toThrow(RejectedRun);
    expect(await count("runs")).toBe(0);
    expect(await count("run_weeks")).toBe(0);
  });

  it("rejects a record and run that disagree", async () => {
    const data = makeExport({ seed: "alpha", maxWeeks: 12 });
    data.run!.seed = "beta";
    await expect(saveRun(db, submit(data), { source: "player" })).rejects.toThrow(
      /disagree \(seed\)/,
    );
  });

  it("rejects an outcome that the replay does not reproduce", async () => {
    const data = makeExport({ seed: "alpha", location: LOCATIONS[0], startingCash: 2_500_000 });
    data.run!.status = data.run!.status === "bankrupt" ? "complete" : "bankrupt";
    await expect(saveRun(db, submit(data), { source: "player" })).rejects.toThrow(RejectedRun);
  });

  it("does not take a player's unfinished run", async () => {
    const data = makeExport({ seed: "alpha", maxWeeks: 4 });
    expect(data.run!.status).toBe("running");
    await expect(saveRun(db, submit(data), { source: "player" })).rejects.toThrow(/has ended/);
    // The same run is fine from a facilitator's import.
    const saved = await saveRun(db, submit(data), { source: "playtest", participantLabel: "P01" });
    expect(saved.existed).toBe(false);
    const row = (await db.query<{ participant_label: string }>("SELECT * FROM runs")).rows[0]!;
    expect(row.participant_label).toBe("P01");
  });

  it("accepts a run from another engine version, unverified", async () => {
    const data = makeExport({ seed: "alpha", maxWeeks: 12 });
    (data.record as { engineVersion: string }).engineVersion = "0.0.1";
    await saveRun(db, submit(data), { source: "player" });
    expect(
      (await db.query<{ verified: boolean }>("SELECT verified FROM runs")).rows[0]!.verified,
    ).toBe(false);
  });

  it("verifies a run stamped with the rules in use, and one from before runs were stamped", async () => {
    for (const modelHash of [undefined, null] as const) {
      const data = makeExport({ seed: `pin-${String(modelHash)}`, maxWeeks: 12, modelHash });
      await saveRun(db, submit(data), { source: "player" });
    }
    const rows = (await db.query<{ verified: boolean }>("SELECT verified FROM runs")).rows;
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.verified)).toBe(true);
  });

  it("accepts a run played on rules that are not kept, unverified, instead of calling it forged", async () => {
    const data = makeExport({ seed: "alpha", maxWeeks: 12, modelHash: "m-00000000000000" });
    await saveRun(db, submit(data), { source: "player" });
    expect(
      (await db.query<{ verified: boolean }>("SELECT verified FROM runs")).rows[0]!.verified,
    ).toBe(false);
  });

  it("still rejects a stamped run whose weeks the replay does not reproduce", async () => {
    const data = makeExport({ seed: "alpha", maxWeeks: 12 });
    data.weeks[3]!.cash += 100;
    await expect(saveRun(db, submit(data), { source: "player" })).rejects.toThrow();
  });

  it("stores a live business's weekly figures in the same tables", async () => {
    const sim = makeExport({ seed: "alpha", maxWeeks: 12 });
    const live = submissionSchema.parse({
      clientRunId: uuid(),
      consentVersion: SHARE_CONSENT_VERSION,
      mode: "live",
      live: {
        category: "salon",
        weeks: sim.weeks.slice(0, 5),
        decisions: [],
      },
    });
    await saveRun(db, live, { source: "player" });
    const row = (await db.query<Record<string, unknown>>("SELECT * FROM runs")).rows[0]!;
    expect(row.mode).toBe("live");
    expect(row.business_category).toBe("salon");
    expect(row.record).toBeNull();
    expect(await count("run_weeks")).toBe(5);

    // Live runs never leak into the simulation numbers.
    const report = await buildReport(db);
    expect(report.simulation.runs).toBe(0);
    expect(report.runsByModeAndSource).toEqual([{ mode: "live", source: "player", runs: 1 }]);
  });
});

describe("deleting a run", () => {
  it("needs the token, and removes everything the run owns", async () => {
    const saved = await saveRun(db, submit(makeExport({ seed: "alpha", maxWeeks: 12 })), {
      source: "player",
    });
    expect(await deleteRun(db, saved.id, "wrong")).toBe(false);
    expect(await deleteRun(db, "not-a-uuid", saved.deleteToken!)).toBe(false);
    expect(await count("runs")).toBe(1);

    expect(await deleteRun(db, saved.id, saved.deleteToken!)).toBe(true);
    for (const table of ["runs", "run_weeks", "run_decisions", "run_events"]) {
      expect(await count(table)).toBe(0);
    }
    expect(await deleteRun(db, saved.id, saved.deleteToken!)).toBe(false);
  });
});

describe("validation", () => {
  const base = () => ({
    clientRunId: uuid(),
    consentVersion: SHARE_CONSENT_VERSION,
    mode: "simulation",
    export: redactForSharing(makeExport({ seed: "alpha", maxWeeks: 12 })),
  });

  it("accepts the export the app makes", () => {
    expect(submissionSchema.safeParse(base()).success).toBe(true);
  });

  it("bounds every list and string", () => {
    const tooLong = base();
    tooLong.export.log = Array.from({ length: 2001 }, () => ({
      t: "2026-02-01T10:00:00.000Z",
      name: "x",
    }));
    expect(submissionSchema.safeParse(tooLong).success).toBe(false);

    const longText = base();
    longText.export.decisions[0]!.reflection = "x".repeat(41);
    expect(submissionSchema.safeParse(longText).success).toBe(false);

    const bigData = base();
    bigData.export.log = [
      { t: "2026-02-01T10:00:00.000Z", name: "x", data: { note: "y".repeat(600) } },
    ];
    expect(submissionSchema.safeParse(bigData).success).toBe(false);
  });

  it("keeps the findings the player was shown each week, and nothing but ids and priorities", () => {
    const data = base();
    // A thin-cash start, so that findings really did show.
    data.export = redactForSharing(
      makeExport({ seed: "alpha", maxWeeks: 12, startingCash: 2_500_000, optionIndex: 0 }),
    );
    const shown = data.export.weeks.filter((w) => (w.findings?.length ?? 0) > 0);
    expect(shown.length).toBeGreaterThan(0);
    const parsed = submissionSchema.parse(data);
    // Parsing must not strip them: the database keeps what the schema keeps.
    if (parsed.mode !== "simulation") throw new Error("expected a simulation");
    expect(parsed.export.weeks.map((w) => w.findings)).toEqual(
      data.export.weeks.map((w) => w.findings),
    );
  });

  it("accepts an export made before findings were recorded", () => {
    const data = base();
    for (const w of data.export.weeks) delete (w as { findings?: unknown }).findings;
    expect(submissionSchema.safeParse(data).success).toBe(true);
  });

  it("rejects a finding with an unknown priority, an id that is not a rule name, or too many", () => {
    const wrong = (findings: unknown) => {
      const data = base();
      (data.export.weeks[0] as { findings?: unknown }).findings = findings;
      return submissionSchema.safeParse(data).success;
    };
    expect(wrong([{ id: "cash_runway", severity: "high" }])).toBe(true);
    expect(wrong([{ id: "cash_runway", severity: "urgent" }])).toBe(false);
    expect(wrong([{ id: "Cash runway!", severity: "high" }])).toBe(false);
    expect(wrong([{ id: "x".repeat(41), severity: "high" }])).toBe(false);
    expect(wrong([{ id: "cash_runway" }])).toBe(false);
    expect(wrong(Array.from({ length: 11 }, () => ({ id: "cash_runway", severity: "high" })))).toBe(
      false,
    );
  });

  it("accepts the Insights log entry at its widest, and stores its data", async () => {
    const data = makeExport({ seed: "alpha", maxWeeks: 12 });
    data.log = [
      {
        t: "2026-02-01T10:00:00.000Z",
        name: "insights_viewed",
        data: {
          weeks: 12,
          findings: [
            "unprofitable_growth",
            "labor_efficiency",
            "cash_runway",
            "working_capital",
            "lost_sales",
          ].map((id) => ({ id, severity: "medium" })),
        },
      },
      { t: "2026-02-01T10:01:00.000Z", name: "chart_table_opened", data: { chart: "revenue" } },
      { t: "2026-02-01T10:02:00.000Z", name: "health_sheet_opened", data: { weeks: 12 } },
      {
        t: "2026-02-01T10:03:00.000Z",
        name: "debrief_viewed",
        data: { status: "complete", weeks: 12 },
      },
    ];
    const parsed = submit(data);
    await saveRun(db, parsed, { source: "player" });
    const rows = await db.query<{ name: string; data: { findings?: unknown[] } }>(
      "SELECT name, data FROM run_events ORDER BY name",
    );
    expect(rows.rows.map((r) => r.name)).toEqual([
      "chart_table_opened",
      "debrief_viewed",
      "health_sheet_opened",
      "insights_viewed",
    ]);
    expect(rows.rows.find((r) => r.name === "insights_viewed")?.data.findings).toHaveLength(5);
  });

  it("requires a real uuid and rejects an unknown mode", () => {
    expect(submissionSchema.safeParse({ ...base(), clientRunId: "abc" }).success).toBe(false);
    expect(submissionSchema.safeParse({ ...base(), mode: "other" }).success).toBe(false);
  });
});

describe("analytics", () => {
  async function fill(): Promise<RunExport[]> {
    const exports = [
      makeExport({ seed: "a", location: LOCATIONS[0], startingCash: 5_000_000, optionIndex: 1 }),
      makeExport({ seed: "b", location: LOCATIONS[1], startingCash: 5_000_000, optionIndex: 0 }),
      makeExport({ seed: "c", location: LOCATIONS[2], startingCash: 2_500_000, optionIndex: 0 }),
      makeExport({ seed: "d", location: LOCATIONS[0], startingCash: 2_500_000, optionIndex: 2 }),
      makeExport({ seed: "e", location: LOCATIONS[1], startingCash: 10_000_000, optionIndex: 1 }),
      // Left after 5 weeks, so it does not count as finishing.
      makeExport({ seed: "f", maxWeeks: 5, optionIndex: 1 }),
    ];
    for (const [i, e] of exports.entries()) {
      await saveRun(db, submit(e), {
        source: "playtest",
        participantLabel: `P0${i + 1}`,
      });
    }
    return exports;
  }

  it("agrees with the playtest summary on completion, accuracy and time", async () => {
    const exports = await fill();
    const local = summarizeExports(exports);
    const report = await buildReport(db);

    expect(report.simulation.runs).toBe(local.count);
    expect(report.simulation.completed).toBe(local.completed);
    expect(report.simulation.completionRate).toBeCloseTo(local.completionRate!, 10);
    expect(report.simulation.meetsCompletionTarget).toBe(local.meetsCompletionTarget);
    expect(report.simulation.bankrupt).toBe(local.bankrupt);
    expect(report.predictions.judged).toBe(local.judgedTotal);
    expect(report.predictions.accuracy).toBeCloseTo(local.accuracy!, 10);
    expect(report.predictions.accuracyEarly).toBeCloseTo(local.accuracyEarly!, 10);
    expect(report.predictions.accuracyLate).toBeCloseTo(local.accuracyLate!, 10);
    expect(report.predictions.predictionRate).toBeCloseTo(local.predictionRate!, 10);
    expect(report.simulation.meanActiveMinutes).toBeCloseTo(local.meanActiveMinutes!, 6);
  });

  it("splits by budget and location, and shares sum to 100% per event", async () => {
    const exports = await fill();
    const report = await buildReport(db);
    expect(report.segments.reduce((n, s) => n + s.runs, 0)).toBe(exports.length);
    expect(new Set(report.segments.map((s) => s.budget))).toEqual(
      new Set([2_500_000, 5_000_000, 10_000_000]),
    );

    const byEvent = new Map<string, number>();
    for (const o of report.options)
      byEvent.set(o.event, (byEvent.get(o.event) ?? 0) + (o.share ?? 0));
    expect(byEvent.size).toBeGreaterThan(0);
    for (const total of byEvent.values()) expect(total).toBeCloseTo(1, 10);

    const chosen = report.options.reduce((n, o) => n + o.chosen + o.automatic, 0);
    expect(chosen).toBe(exports.reduce((n, e) => n + e.decisions.length, 0));
  });

  it("filters by source and counts activity", async () => {
    await fill();
    await saveRun(db, submit(makeExport({ seed: "z", maxWeeks: 12 })), { source: "player" });
    expect((await buildReport(db)).simulation.runs).toBe(7);
    expect((await buildReport(db, { source: "player" })).simulation.runs).toBe(1);
    expect((await buildReport(db, { source: "playtest" })).simulation.runs).toBe(6);
    expect((await buildReport(db)).simulation.explainTapsPerRun).toBe(1);
  });

  it("keeps synthetic testers out of the numbers unless asked for", async () => {
    await fill();
    for (const seed of ["s1", "s2", "s3"]) {
      await saveRun(db, submit(makeExport({ seed, participant: `T-clicker-${seed}` })), {
        source: "synthetic",
        participantLabel: `T-clicker-${seed}`,
      });
    }
    expect((await buildReport(db)).simulation.runs).toBe(6);
    expect((await buildReport(db)).runsByModeAndSource.map((r) => r.source)).toEqual(["playtest"]);
    expect((await buildReport(db, { source: "synthetic" })).simulation.runs).toBe(3);
    expect((await buildReport(db, { source: "all" })).simulation.runs).toBe(9);
    expect((await buildReport(db, { source: "playtest" })).simulation.runs).toBe(6);
    const label = (
      await db.query<{ participant_label: string }>(
        "SELECT participant_label FROM runs WHERE source = 'synthetic' ORDER BY 1 LIMIT 1",
      )
    ).rows[0];
    expect(label?.participant_label).toBe("T-clicker-s1");
  });

  it("reports an empty database without dividing by zero", async () => {
    const report = await buildReport(db);
    expect(report.simulation.runs).toBe(0);
    expect(report.simulation.completionRate).toBeNull();
    expect(report.predictions.accuracy).toBeNull();
    expect(renderReport(report)).toContain("Runs: none");
  });

  it("renders a readable report", async () => {
    await fill();
    const text = renderReport(await buildReport(db));
    expect(text).toContain("Completion (8 weeks)");
    expect(text).toContain("By business, starting budget and location");
    expect(text).toContain("What people chose");
  });
});

describe("http", () => {
  const origin = "https://app.example.com";
  const body = (data = makeExport({ seed: "alpha", maxWeeks: 12 }), id = uuid()) =>
    JSON.stringify({
      clientRunId: id,
      consentVersion: SHARE_CONSENT_VERSION,
      mode: "simulation",
      export: redactForSharing(data),
    });
  const post = (app: ReturnType<typeof createApp>, payload: string, headers = {}) =>
    app.request("/v1/runs", {
      method: "POST",
      headers: { "content-type": "application/json", origin, ...headers },
      body: payload,
    });

  it("takes an upload, once, and hands back a delete token only the first time", async () => {
    const app = createApp({ db, allowedOrigins: [origin] });
    const payload = body();
    const first = await post(app, payload);
    expect(first.status).toBe(201);
    const { id, deleteToken } = (await first.json()) as { id: string; deleteToken: string };
    expect(deleteToken).toBeTruthy();
    expect(first.headers.get("access-control-allow-origin")).toBe(origin);

    const again = await post(app, payload);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual({ id, alreadyShared: true });
  });

  it("keeps no typed business name from an upload that skipped the app's redaction", async () => {
    const app = createApp({ db, allowedOrigins: [origin] });
    const data = makeExport({ seed: "alpha", maxWeeks: 12 });
    const res = await post(
      app,
      JSON.stringify({
        clientRunId: uuid(),
        consentVersion: SHARE_CONSENT_VERSION,
        mode: "simulation",
        export: data, // not redacted
      }),
    );
    expect(res.status).toBe(201);
    const stored = (await db.query<{ record: unknown }>("SELECT record FROM runs")).rows[0]!;
    expect(JSON.stringify(stored.record)).not.toContain("Corner Bean");
  });

  it("ignores a source in the body: uploads are always from players", async () => {
    const app = createApp({ db, allowedOrigins: [origin] });
    const payload = JSON.parse(body()) as Record<string, unknown>;
    payload.source = "playtest";
    await post(app, JSON.stringify(payload));
    expect((await db.query<{ source: string }>("SELECT source FROM runs")).rows[0]!.source).toBe(
      "player",
    );
  });

  it("answers bad input with 400 and field names, never the values", async () => {
    const app = createApp({ db, allowedOrigins: [origin] });
    const payload = JSON.parse(body());
    payload.export.weeks[0].cash = "secret-looking-value";
    const res = await post(app, JSON.stringify(payload));
    expect(res.status).toBe(400);
    const text = await res.text();
    expect(text).toContain("export.weeks.0.cash");
    expect(text).not.toContain("secret-looking-value");

    expect((await post(app, "{not json")).status).toBe(400);
  });

  it("answers a forged run with 422", async () => {
    const app = createApp({ db, allowedOrigins: [origin] });
    const data = makeExport({ seed: "alpha", maxWeeks: 12 });
    data.weeks[0]!.profit += 1;
    const res = await post(app, body(data));
    expect(res.status).toBe(422);
    expect(await count("runs")).toBe(0);
  });

  it("refuses a body that is too large", async () => {
    const app = createApp({ db, allowedOrigins: [origin] });
    const res = await post(app, "x".repeat(1_000_001));
    expect(res.status).toBe(413);
  });

  it("only lets listed origins read the answer", async () => {
    const app = createApp({ db, allowedOrigins: [origin] });
    const other = await post(app, body(), { origin: "https://evil.example.com" });
    expect(other.headers.get("access-control-allow-origin")).toBeNull();
    const preflight = await app.request("/v1/runs", {
      method: "OPTIONS",
      headers: { origin, "access-control-request-method": "POST" },
    });
    expect(preflight.headers.get("access-control-allow-origin")).toBe(origin);
  });

  it("limits uploads per address, and the limit resets", async () => {
    let t = 0;
    const app = createApp({
      db,
      allowedOrigins: [origin],
      rateLimit: { max: 2, windowMs: 1000 },
      now: () => t,
    });
    const ip = { "x-forwarded-for": "203.0.113.9" };
    expect((await post(app, "{}", ip)).status).toBe(400);
    expect((await post(app, "{}", ip)).status).toBe(400);
    expect((await post(app, "{}", ip)).status).toBe(429);
    expect((await post(app, "{}", { "x-forwarded-for": "203.0.113.10" })).status).toBe(400);
    t = 1001;
    expect((await post(app, "{}", ip)).status).toBe(400);
  });

  it("lets a player delete their run with the token, and no one else", async () => {
    const app = createApp({ db, allowedOrigins: [origin] });
    const { id, deleteToken } = (await (await post(app, body())).json()) as {
      id: string;
      deleteToken: string;
    };
    const del = (token?: string) =>
      app.request(`/v1/runs/${id}`, {
        method: "DELETE",
        headers: token ? { authorization: `Bearer ${token}`, origin } : { origin },
      });
    expect((await del()).status).toBe(404);
    expect((await del("wrong")).status).toBe(404);
    expect(await count("runs")).toBe(1);
    expect((await del(deleteToken)).status).toBe(204);
    expect(await count("runs")).toBe(0);
    expect((await del(deleteToken)).status).toBe(404);
  });

  it("serves analytics only with the admin token, and not at all without one configured", async () => {
    const off = createApp({ db });
    expect((await off.request("/v1/analytics")).status).toBe(404);

    const app = createApp({ db, adminToken: "s3cret", allowedOrigins: [origin] });
    await post(app, body());
    expect((await app.request("/v1/analytics")).status).toBe(401);
    expect(
      (await app.request("/v1/analytics", { headers: { authorization: "Bearer nope" } })).status,
    ).toBe(401);
    const ok = await app.request("/v1/analytics", { headers: { authorization: "Bearer s3cret" } });
    expect(ok.status).toBe(200);
    const report = (await ok.json()) as { simulation: { runs: number } };
    expect(report.simulation.runs).toBe(1);
    expect(
      (
        await app.request("/v1/analytics?source=synthetic", {
          headers: { authorization: "Bearer s3cret" },
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await app.request("/v1/analytics?source=bogus", {
          headers: { authorization: "Bearer s3cret" },
        })
      ).status,
    ).toBe(400);
  });

  it("has a health check", async () => {
    const res = await createApp({ db }).request("/health");
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe("more than one business", () => {
  /** The record's starting conditions, typed loosely so a test can tamper with them. */
  const initialOf = (data: RunExport) =>
    (data.record as unknown as { initial: { businessType?: string; locationId: string } }).initial;

  const storeRun = (
    seed: string,
    extra: Parameters<typeof makeExport>[0] extends infer A ? Partial<A> : never = {},
  ) => makeExport({ business: "online_store", seed, startingCash: 1_000_000, ...extra });

  it("replays an online-store run with the store's own model, and files it under its business", async () => {
    const saved = await saveRun(db, submit(storeRun("store-1", { maxWeeks: 12 })), {
      source: "player",
    });
    const run = (
      await db.query<Record<string, unknown>>("SELECT * FROM runs WHERE id = $1", [saved.id])
    ).rows[0]!;
    expect(run.verified).toBe(true);
    expect(run.business_category).toBe("online_store");
    expect(run.location).toBe(CHANNELS[0]);
    expect(await count("run_weeks")).toBe(12);
    expect((run.record as { initial: { businessType: string } }).initial.businessType).toBe(
      "online_store",
    );
  });

  it("still files a coffee run as a coffee shop, and an old record with no type too", async () => {
    const coffee = makeExport({ seed: "coffee-1", maxWeeks: 12 });
    const old = makeExport({ seed: "coffee-2", maxWeeks: 12 });
    delete initialOf(old).businessType;
    const a = await saveRun(db, submit(coffee), { source: "player" });
    const b = await saveRun(db, submit(old), { source: "player" });
    const rows = await db.query<{ id: string; business_category: string; verified: boolean }>(
      "SELECT id, business_category, verified FROM runs",
    );
    for (const id of [a.id, b.id]) {
      const row = rows.rows.find((r) => r.id === id)!;
      expect(row.business_category).toBe("coffee_shop");
      expect(row.verified).toBe(true);
    }
  });

  it("rejects a forged store run, as it does for a coffee run", async () => {
    const forged = storeRun("store-2", { maxWeeks: 12 });
    forged.weeks[3]!.revenue += 100;
    await expect(saveRun(db, submit(forged), { source: "player" })).rejects.toThrow(RejectedRun);
    expect(await count("runs")).toBe(0);
  });

  it("rejects a record that claims one business but plays another's place", async () => {
    // A store record whose channel is really a coffee location cannot be replayed as a store.
    const confused = storeRun("store-3", { maxWeeks: 12 });
    initialOf(confused).locationId = LOCATIONS[0] as string;
    confused.run!.location = LOCATIONS[0] as string;
    await expect(saveRun(db, submit(confused), { source: "player" })).rejects.toThrow(RejectedRun);

    // And a coffee record relabelled as a store fails the same way.
    const relabelled = makeExport({ seed: "coffee-3", maxWeeks: 12 });
    initialOf(relabelled).businessType = "online_store";
    await expect(saveRun(db, submit(relabelled), { source: "player" })).rejects.toThrow(
      RejectedRun,
    );
    expect(await count("runs")).toBe(0);
  });

  it("refuses a business the server does not know, at the door", () => {
    const odd = storeRun("store-4", { maxWeeks: 12 });
    initialOf(odd).businessType = "florist";
    expect(() => submit(odd)).toThrow();
  });

  it("reports per business, and filters by business", async () => {
    await saveRun(db, submit(makeExport({ seed: "c1", maxWeeks: 12 })), {
      source: "playtest",
      participantLabel: "P01",
    });
    await saveRun(db, submit(makeExport({ seed: "c2", maxWeeks: 12 })), {
      source: "playtest",
      participantLabel: "P02",
    });
    await saveRun(db, submit(storeRun("s1", { maxWeeks: 12 })), {
      source: "playtest",
      participantLabel: "P03",
    });
    await saveRun(db, submit(storeRun("s2", { maxWeeks: 12, startingCash: 500_000 })), {
      source: "playtest",
      participantLabel: "P04",
    });

    const all = await buildReport(db);
    expect(all.simulation.runs).toBe(4);
    expect(all.byBusiness.map((b) => [b.business, b.runs])).toEqual([
      ["coffee_shop", 2],
      ["online_store", 2],
    ]);
    // Segments are labelled with their business, so a store budget is never read as a café's.
    expect(new Set(all.segments.map((s) => s.business))).toEqual(
      new Set(["coffee_shop", "online_store"]),
    );
    expect(
      all.segments
        .filter((s) => s.business === "online_store")
        .every((s) => CHANNELS.includes(s.location)),
    ).toBe(true);

    const store = await buildReport(db, { business: "online_store" });
    expect(store.filter.business).toBe("online_store");
    expect(store.simulation.runs).toBe(2);
    expect(store.byBusiness).toHaveLength(1);
    expect(store.options.every((o) => !LOCATIONS.includes(o.event))).toBe(true);
    // Store events never appear in a coffee report.
    const coffee = await buildReport(db, { business: "coffee_shop" });
    expect(coffee.simulation.runs).toBe(2);
    expect(coffee.options.some((o) => o.event === "shipping_rate_increase")).toBe(false);
    expect(store.options.some((o) => o.event === "shipping_rate_increase")).toBe(true);

    await expect(buildReport(db, { business: "x'; DROP TABLE runs; --" })).rejects.toThrow(
      /Unknown business/,
    );
    expect(await count("runs")).toBe(4);

    const text = renderReport(all);
    expect(text).toContain("By business (the totals above pool them)");
    expect(text).toContain("online_store");
  });

  it("serves the business filter on the analytics endpoint, and refuses an unknown one", async () => {
    const origin = "https://app.example.com";
    const app = createApp({ db, adminToken: "s3cret", allowedOrigins: [origin] });
    const upload = (data: RunExport) =>
      app.request("/v1/runs", {
        method: "POST",
        headers: { "content-type": "application/json", origin },
        body: JSON.stringify({
          clientRunId: uuid(),
          consentVersion: SHARE_CONSENT_VERSION,
          mode: "simulation",
          export: redactForSharing(data),
        }),
      });
    expect((await upload(storeRun("h1", { maxWeeks: 12 }))).status).toBe(201);
    expect((await upload(makeExport({ seed: "h2", maxWeeks: 12 }))).status).toBe(201);
    const get = (q: string) =>
      app.request(`/v1/analytics${q}`, { headers: { authorization: "Bearer s3cret" } });
    const store = (await (await get("?business=online_store")).json()) as {
      simulation: { runs: number };
    };
    expect(store.simulation.runs).toBe(1);
    expect((await get("?business=bogus")).status).toBe(400);
  });
});

describe("retention", () => {
  /** Stores a run and says it arrived `daysAgo` days ago. */
  async function arrived(
    seed: string,
    daysAgo: number,
    source: "player" | "playtest" | "synthetic",
  ) {
    const saved = await saveRun(db, submit(makeExport({ seed, maxWeeks: 12 })), {
      source,
      ...(source !== "player" ? { participantLabel: `T-${seed}` } : {}),
    });
    await db.query(
      "UPDATE runs SET received_at = now() - ($2::int * interval '1 day') WHERE id = $1",
      [saved.id, daysAgo],
    );
    return saved.id;
  }

  it("counts what it would remove and removes nothing unless told to", async () => {
    await arrived("old", 400, "player");
    await arrived("new", 10, "player");
    const dry = await purgeRuns(db, { olderThanDays: 365 });
    expect(dry).toMatchObject({ runs: 1, applied: false, scope: "real" });
    expect(dry.oldest).not.toBeNull();
    expect(await count("runs")).toBe(2);
  });

  it("removes runs received before the cutoff, with their weeks, decisions and activity", async () => {
    const oldId = await arrived("old", 400, "player");
    await arrived("new", 10, "player");
    const result = await purgeRuns(db, { olderThanDays: 365, apply: true });
    expect(result).toMatchObject({ runs: 1, applied: true });
    expect(await count("runs")).toBe(1);
    const left = await db.query("SELECT id FROM runs WHERE id = $1", [oldId]);
    expect(left.rows).toHaveLength(0);
    // The children of the removed run went with it; the kept run's stay.
    expect(await count("run_weeks")).toBe(12);
    const orphans = await db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM run_decisions d LEFT JOIN runs r ON r.id = d.run_id WHERE r.id IS NULL",
    );
    expect(orphans.rows[0]!.n).toBe(0);
  });

  it("leaves a run received exactly inside the limit alone", async () => {
    await arrived("edge", 364, "player");
    expect((await purgeRuns(db, { olderThanDays: 365, apply: true })).runs).toBe(0);
    expect(await count("runs")).toBe(1);
  });

  it("covers real people by default, and only touches synthetic testers when asked", async () => {
    await arrived("p", 500, "player");
    await arrived("t", 500, "playtest");
    await arrived("s", 500, "synthetic");
    expect((await purgeRuns(db, { olderThanDays: 365, apply: true })).runs).toBe(2);
    const left = await db.query<{ source: string }>("SELECT source FROM runs");
    expect(left.rows.map((r) => r.source)).toEqual(["synthetic"]);
    expect(
      (await purgeRuns(db, { olderThanDays: 365, scope: "synthetic", apply: true })).runs,
    ).toBe(1);
    expect(await count("runs")).toBe(0);
  });

  it("can be limited to one source, or take everything", async () => {
    await arrived("p", 500, "player");
    await arrived("t", 500, "playtest");
    expect((await purgeRuns(db, { olderThanDays: 365, scope: "player", apply: true })).runs).toBe(
      1,
    );
    expect((await purgeRuns(db, { olderThanDays: 365, scope: "all", apply: true })).runs).toBe(1);
  });

  it("refuses a nonsensical number of days, so a typo cannot empty the database", async () => {
    await arrived("x", 500, "player");
    for (const days of [0, -5, 1.5, Number.NaN, 100_000]) {
      await expect(purgeRuns(db, { olderThanDays: days, apply: true })).rejects.toThrow(
        /whole number/,
      );
    }
    await expect(
      purgeRuns(db, { olderThanDays: 30, scope: "x'; DROP TABLE runs; --" as never, apply: true }),
    ).rejects.toThrow(/Unknown scope/);
    expect(await count("runs")).toBe(1);
  });
});

describe("deleting a participant's data by label", () => {
  async function labelled(
    seed: string,
    label: string,
    source: "playtest" | "synthetic" = "playtest",
  ) {
    const saved = await saveRun(db, submit(makeExport({ seed, maxWeeks: 12 })), {
      source,
      participantLabel: label,
    });
    return saved.id;
  }
  const storedLabels = async () =>
    (
      await db.query<{ l: string | null }>("SELECT participant_label AS l FROM runs ORDER BY 1")
    ).rows
      .map((r) => r.l)
      .sort();

  it("reports what it would remove and removes nothing unless told to", async () => {
    await labelled("a", "P03");
    const dry = await deleteByLabel(db, { label: "P03" });
    expect(dry).toMatchObject({ label: "P03", runs: 1, applied: false, sources: ["playtest"] });
    expect(dry.oldest).not.toBeNull();
    expect(await count("runs")).toBe(1);
  });

  it("removes every run with that label, with its weeks, decisions and activity, and only those", async () => {
    await labelled("a", "P03");
    await labelled("b", "P03"); // the same participant played twice
    await labelled("c", "P031"); // a longer label that starts the same way
    await labelled("d", "P3");
    await labelled("e", "P04");
    const player = await saveRun(db, submit(makeExport({ seed: "p", maxWeeks: 12 })), {
      source: "player",
    });

    const result = await deleteByLabel(db, { label: "P03", apply: true });
    expect(result).toMatchObject({ runs: 2, applied: true, storedLabels: ["P03"] });

    expect(await storedLabels()).toEqual(["P031", "P04", "P3", null]);
    expect((await db.query("SELECT id FROM runs WHERE id = $1", [player.id])).rows).toHaveLength(1);
    // The children of the removed runs went with them; the four kept runs keep theirs.
    expect(await count("run_weeks")).toBe(4 * 12);
    const orphans = await db.query<{ n: number }>(
      `SELECT (SELECT count(*) FROM run_weeks w LEFT JOIN runs r ON r.id = w.run_id WHERE r.id IS NULL)
            + (SELECT count(*) FROM run_decisions d LEFT JOIN runs r ON r.id = d.run_id WHERE r.id IS NULL)
            + (SELECT count(*) FROM run_events e LEFT JOIN runs r ON r.id = e.run_id WHERE r.id IS NULL) AS n`,
    );
    expect(Number(orphans.rows[0]!.n)).toBe(0);

    // A second time there is nothing left.
    expect((await deleteByLabel(db, { label: "P03", apply: true })).runs).toBe(0);
  });

  it("ignores capital letters and spaces round the label, and says how it is stored", async () => {
    await labelled("a", "p03");
    await labelled("b", "P03");
    const dry = await deleteByLabel(db, { label: "  P03 " });
    expect(dry).toMatchObject({ label: "P03", runs: 2 });
    expect(dry.storedLabels).toEqual(["P03", "p03"]);
    expect((await deleteByLabel(db, { label: "p03", apply: true })).runs).toBe(2);
    expect(await count("runs")).toBe(0);
  });

  it("matches the whole label, never a pattern", async () => {
    await labelled("a", "P03");
    await labelled("b", "P03x");
    for (const label of ["P%", "P0_", "%", "P0", "03", "P03%", "P03'; DROP TABLE runs; --"]) {
      expect((await deleteByLabel(db, { label, apply: true })).runs).toBe(0);
    }
    expect(await count("runs")).toBe(2);
  });

  it("never touches a run a player shared, which has no label", async () => {
    await saveRun(db, submit(makeExport({ seed: "p1", maxWeeks: 12 })), { source: "player" });
    await saveRun(db, submit(makeExport({ seed: "p2", maxWeeks: 12 })), { source: "player" });
    for (const label of ["null", "NULL", "none", "player"]) {
      expect((await deleteByLabel(db, { label, apply: true })).runs).toBe(0);
    }
    expect(await count("runs")).toBe(2);
  });

  it("refuses a missing or oversized label, so a typo cannot remove the wrong people", async () => {
    await labelled("a", "P03");
    for (const label of ["", "   ", "x".repeat(41)]) {
      await expect(deleteByLabel(db, { label, apply: true })).rejects.toThrow(
        /participant label is needed/,
      );
    }
    expect(await count("runs")).toBe(1);
  });

  it("finds nothing for a label nobody has", async () => {
    await labelled("a", "P03");
    const result = await deleteByLabel(db, { label: "P99", apply: true });
    expect(result).toMatchObject({ runs: 0, storedLabels: [], sources: [] });
    expect(result.oldest).toBeNull();
    expect(await count("runs")).toBe(1);
  });

  it("covers synthetic testers too, and says which kinds matched", async () => {
    await labelled("a", "T01", "playtest");
    await labelled("b", "T01", "synthetic");
    const result = await deleteByLabel(db, { label: "T01", apply: true });
    expect(result).toMatchObject({ runs: 2, sources: ["playtest", "synthetic"] });
    expect(await count("runs")).toBe(0);
  });
});

describe("database connection loss", () => {
  it("does not take the process down when the server drops an idle connection", () => {
    const pool = new pg.Pool({ connectionString: "postgres://nobody@127.0.0.1:1/none" });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    // Without the handler, emitting "error" with no listener throws.
    expect(() => pool.emit("error", new Error("terminating connection"))).toThrow();
    survivePoolErrors(pool);
    expect(() => pool.emit("error", new Error("terminating connection"))).not.toThrow();
    expect(log).toHaveBeenCalledWith(
      "database connection error (will reconnect):",
      "terminating connection",
    );
    log.mockRestore();
  });
});

describe("choosing the database", () => {
  it("refuses to start in production without a real database, instead of losing data quietly", async () => {
    await expect(openDb({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).rejects.toThrow(
      /DATABASE_URL is not set/,
    );
  });

  it("starts in production with a database URL, or with a deliberately chosen data folder", async () => {
    const real = await openDb({
      NODE_ENV: "production",
      DATABASE_URL: "postgres://nobody@127.0.0.1:1/none",
    } as NodeJS.ProcessEnv);
    await real.close();
    const lite = await openDb({
      NODE_ENV: "production",
      PGLITE_DIR: "memory://production-opt-out",
    } as NodeJS.ProcessEnv);
    await lite.close();
  });

  it("still falls back to a local folder for development", async () => {
    const dev = await openDb({ PGLITE_DIR: "memory://dev-fallback" } as NodeJS.ProcessEnv);
    await dev.close();
  });
});
