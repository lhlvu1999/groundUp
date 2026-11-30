import { randomUUID } from "node:crypto";
import { SHARE_CONSENT_VERSION, redactForSharing } from "@groundup/metrics";
import { makeExport } from "./fixtures";

/**
 * pnpm db:smoke [api-url]     (default http://localhost:8787; ADMIN_TOKEN checks analytics too)
 *
 * Talks to a running API the way the app does: shares a run, repeats it, sends a forged one,
 * removes it again. Leaves nothing behind. Use it after starting the containers, or on a
 * deployed copy, to see that the whole path works.
 */
const base = (process.argv[2] ?? "http://localhost:8787").replace(/\/+$/, "");
const adminToken = process.env.ADMIN_TOKEN;

const run = makeExport({ seed: `smoke-${randomUUID()}`, maxWeeks: 12 });
const body = (data = run, clientRunId = randomUUID()) =>
  JSON.stringify({
    clientRunId,
    consentVersion: SHARE_CONSENT_VERSION,
    mode: "simulation",
    export: redactForSharing(data),
  });
const post = (payload: string) =>
  fetch(`${base}/v1/runs`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: payload,
  });

let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok ? "" : `  (${detail})`}`);
};

try {
  const health = await fetch(`${base}/health`);
  check("health", health.ok, String(health.status));

  const clientRunId = randomUUID();
  const first = await post(body(run, clientRunId));
  const created = (await first.json()) as { id?: string; deleteToken?: string };
  check(
    "share a finished run: 201 and a delete token",
    first.status === 201 && !!created.deleteToken,
    String(first.status),
  );

  const again = await post(body(run, clientRunId));
  const repeated = (await again.json()) as { id?: string; alreadyShared?: boolean };
  check(
    "share it again: stored once",
    again.status === 200 && repeated.alreadyShared === true && repeated.id === created.id,
    String(again.status),
  );

  // The deployed API must know every business the app offers, not just the first one.
  const store = makeExport({
    business: "online_store",
    seed: `smoke-${randomUUID()}`,
    maxWeeks: 12,
  });
  const storeResponse = await post(body(store));
  const storeCreated = (await storeResponse.json()) as { id?: string; deleteToken?: string };
  check(
    "share a finished online-store run: 201",
    storeResponse.status === 201 && !!storeCreated.deleteToken,
    String(storeResponse.status),
  );
  const storeForged = makeExport({
    business: "online_store",
    seed: `smoke-${randomUUID()}`,
    maxWeeks: 12,
  });
  storeForged.weeks[2]!.customers += 1;
  const storeRejected = await post(body(storeForged));
  check(
    "a forged online-store run is rejected: 422",
    storeRejected.status === 422,
    String(storeRejected.status),
  );
  if (storeCreated.id && storeCreated.deleteToken) {
    await fetch(`${base}/v1/runs/${storeCreated.id}`, {
      method: "DELETE",
      headers: { authorization: `Bearer ${storeCreated.deleteToken}` },
    });
  }

  const forged = makeExport({ seed: `smoke-${randomUUID()}`, maxWeeks: 12 });
  forged.weeks[2]!.cash += 5;
  const rejected = await post(body(forged));
  check("a forged run is rejected: 422", rejected.status === 422, String(rejected.status));

  const unfinished = await post(body(makeExport({ seed: `smoke-${randomUUID()}`, maxWeeks: 4 })));
  check("an unfinished run is rejected: 422", unfinished.status === 422, String(unfinished.status));

  if (adminToken) {
    const stats = await fetch(`${base}/v1/analytics`, {
      headers: { authorization: `Bearer ${adminToken}` },
    });
    const report = (await stats.json()) as { simulation?: { runs: number } };
    check(
      "analytics with the admin token",
      stats.status === 200 && (report.simulation?.runs ?? 0) >= 1,
      String(stats.status),
    );
    const denied = await fetch(`${base}/v1/analytics`, {
      headers: { authorization: "Bearer wrong" },
    });
    check("analytics with a wrong token: 401", denied.status === 401, String(denied.status));
  } else {
    console.log("SKIP  analytics (set ADMIN_TOKEN to check it)");
  }

  const wrong = await fetch(`${base}/v1/runs/${created.id}`, {
    method: "DELETE",
    headers: { authorization: "Bearer wrong" },
  });
  check("remove with a wrong token: 404", wrong.status === 404, String(wrong.status));
  const removed = await fetch(`${base}/v1/runs/${created.id}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${created.deleteToken}` },
  });
  check("remove with the token: 204", removed.status === 204, String(removed.status));
  const gone = await fetch(`${base}/v1/runs/${created.id}`, {
    method: "DELETE",
    headers: { authorization: `Bearer ${created.deleteToken}` },
  });
  check("remove again: 404", gone.status === 404, String(gone.status));
} catch (error) {
  failed++;
  console.log(`FAIL  could not reach ${base}: ${error instanceof Error ? error.message : "error"}`);
}

console.log(failed === 0 ? "\nAll checks passed." : `\n${failed} check(s) failed.`);
process.exit(failed === 0 ? 0 : 1);
