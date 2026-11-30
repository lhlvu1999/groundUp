import { describe, expect, it } from "vitest";
import { EXPORT_FORMAT, EXPORT_FORMAT_VERSION } from "./playtest";
import type { RunExport } from "./playtest";
import { SHARE_CONSENT_VERSION, redactForSharing } from "./share";

const sample = (record: unknown): RunExport => ({
  format: EXPORT_FORMAT,
  formatVersion: EXPORT_FORMAT_VERSION,
  exportedAt: "2026-02-01T11:00:00.000Z",
  participant: "P03",
  versions: { engine: "0.2.0", content: "0.3.0" },
  run: null,
  weeks: [],
  decisions: [],
  record,
  log: [],
});

describe("redactForSharing", () => {
  it("removes the facilitator label and the typed business name, and keeps the rest", () => {
    const record = {
      seed: "s",
      decisions: [[]],
      initial: { businessName: "Jane's Cafe", locationId: "downtown", startingCash: 1 },
    };
    const out = redactForSharing(sample(record));
    expect(out.participant).toBe("");
    expect(out.record).toEqual({
      seed: "s",
      decisions: [[]],
      initial: { businessName: "", locationId: "downtown", startingCash: 1 },
    });
    expect(JSON.stringify(out)).not.toContain("Jane");
  });

  it("does not change what it was given", () => {
    const record = { initial: { businessName: "Jane's Cafe" } };
    const input = sample(record);
    redactForSharing(input);
    expect(input.participant).toBe("P03");
    expect(record.initial.businessName).toBe("Jane's Cafe");
  });

  it("copes with a missing or odd record", () => {
    expect(redactForSharing(sample(null)).record).toBeNull();
    expect(redactForSharing(sample("text")).record).toBe("text");
    expect(redactForSharing(sample({ initial: 5 })).record).toEqual({ initial: 5 });
  });

  it("has a consent version to change when the wording changes", () => {
    expect(SHARE_CONSENT_VERSION).toMatch(/^\d{4}-\d{2}-v\d+$/);
  });
});
