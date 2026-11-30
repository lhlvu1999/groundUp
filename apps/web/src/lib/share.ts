import { SHARE_CONSENT_VERSION, redactForSharing } from "@groundup/metrics";
import type { SimulationSubmission } from "@groundup/metrics";
import { readLog } from "./analytics";
import type { LogEntry } from "./analytics";
import { buildRunExport } from "./exportRun";
import type { SavedRun } from "./game";

/**
 * Sharing a finished run with the run database: opt-in, one tap, anonymous. Nothing is sent
 * unless the player taps the button, and only after seeing what the file contains.
 *
 * The address of the API comes from the build (`VITE_API_URL`). Without it the whole feature
 * is hidden, so a build with no backend behaves exactly as before.
 */

const SHARE_KEY = "groundup:share:v1";

export function apiBaseUrl(): string | null {
  const url = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
  return url ? url.replace(/\/+$/, "") : null;
}

/** What this device remembers about a run it shared, so the player can take it back. */
export interface ShareRecord {
  /** The run it belongs to (its start time). */
  run: string;
  clientRunId: string;
  id?: string;
  deleteToken?: string;
  sharedAt?: string;
}

const isShareRecord = (x: unknown): x is ShareRecord => {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  return typeof o.run === "string" && typeof o.clientRunId === "string";
};

export function readShare(runStartedAt: string): ShareRecord | null {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(SHARE_KEY) ?? "null");
    return isShareRecord(parsed) && parsed.run === runStartedAt ? parsed : null;
  } catch {
    return null;
  }
}

function writeShare(record: ShareRecord | null): void {
  try {
    if (record) window.localStorage.setItem(SHARE_KEY, JSON.stringify(record));
    else window.localStorage.removeItem(SHARE_KEY);
  } catch {
    // Best effort: sharing still worked, the player just cannot take it back from here.
  }
}

function newId(): string {
  const c = globalThis.crypto;
  if (typeof c?.randomUUID === "function") return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Exactly what would be sent. Pure, so the "what is in it" text and the test can check it. */
export function buildSubmission(args: {
  save: SavedRun;
  log: readonly LogEntry[];
  clientRunId: string;
  now: string;
}): SimulationSubmission {
  const data = buildRunExport({ save: args.save, log: args.log, participant: "", now: args.now });
  return {
    clientRunId: args.clientRunId,
    consentVersion: SHARE_CONSENT_VERSION,
    mode: "simulation",
    export: redactForSharing(data),
  };
}

export type ShareOutcome =
  | { ok: true; alreadyShared: boolean }
  | { ok: false; reason: "not_configured" | "offline" | "rejected" | "busy" | "rewound" };

export async function shareRun(
  save: SavedRun,
  fetchFn: typeof fetch = (...a) => window.fetch(...a),
): Promise<ShareOutcome> {
  const base = apiBaseUrl();
  if (!base) return { ok: false, reason: "not_configured" };

  const existing = readShare(save.startedAt);
  // A run played with rewinds is not shared (see ShareCard), whatever calls this.
  if ((save.rewinds ?? 0) > 0 && !existing?.sharedAt) return { ok: false, reason: "rewound" };
  const record: ShareRecord = existing ?? { run: save.startedAt, clientRunId: newId() };
  const submission = buildSubmission({
    save,
    log: readLog(),
    clientRunId: record.clientRunId,
    now: new Date().toISOString(),
  });

  let res: Response;
  try {
    res = await fetchFn(`${base}/v1/runs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(submission),
    });
  } catch {
    writeShare(record); // keep the id, so a retry cannot store the run twice
    return { ok: false, reason: "offline" };
  }

  if (res.status === 429) return { ok: false, reason: "busy" };
  if (res.status !== 200 && res.status !== 201) {
    writeShare(record);
    return { ok: false, reason: "rejected" };
  }
  const body = (await res.json().catch(() => null)) as {
    id?: string;
    deleteToken?: string;
  } | null;
  writeShare({
    ...record,
    id: body?.id ?? record.id,
    deleteToken: body?.deleteToken ?? record.deleteToken,
    sharedAt: new Date().toISOString(),
  });
  return { ok: true, alreadyShared: res.status === 200 };
}

/** Removes the shared copy from the database. */
export async function unshareRun(
  runStartedAt: string,
  fetchFn: typeof fetch = (...a) => window.fetch(...a),
): Promise<boolean> {
  const base = apiBaseUrl();
  const record = readShare(runStartedAt);
  if (!base || !record?.id || !record.deleteToken) return false;
  try {
    const res = await fetchFn(`${base}/v1/runs/${record.id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${record.deleteToken}` },
    });
    if (res.status !== 204 && res.status !== 404) return false;
  } catch {
    return false;
  }
  writeShare({ run: record.run, clientRunId: record.clientRunId }); // the id is kept, and the server forgot it with the run
  return true;
}
