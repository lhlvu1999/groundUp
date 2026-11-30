import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { SHARE_CONSENT_VERSION } from "@groundup/metrics";
import { App } from "./App";
import { clearLog } from "./lib/analytics";
import { buildSubmission, readShare, shareRun, unshareRun } from "./lib/share";
import { seededRun } from "./test/helpers";

const API = "http://api.test";
const OK_ID = "11111111-1111-4111-8111-111111111111";

function fakeFetch(...responses: (Response | Error)[]) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    const next = responses.shift();
    if (!next) throw new Error("no more responses");
    if (next instanceof Error) throw next;
    return next;
  });
  return { fn: fn as unknown as typeof fetch, calls };
}

const created = () => Response.json({ id: OK_ID, deleteToken: "tok" }, { status: 201 });

beforeEach(() => {
  window.localStorage.clear();
  clearLog();
  vi.stubEnv("VITE_API_URL", API);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("what is sent", () => {
  it("carries the run and the consent version, with no name and no label", () => {
    const save = seededRun(12);
    const sub = buildSubmission({
      save,
      log: [],
      clientRunId: "c1",
      now: "2026-02-01T11:00:00.000Z",
    });
    expect(sub.mode).toBe("simulation");
    expect(sub.consentVersion).toBe(SHARE_CONSENT_VERSION);
    expect(sub.export.participant).toBe("");
    expect(sub.export.weeks).toHaveLength(12);
    expect(sub.export.run?.status).not.toBe("running");
    expect(JSON.stringify(sub)).not.toContain(save.record.initial.businessName);
  });
});

describe("shareRun", () => {
  it("sends one POST, remembers the delete token on this device, and reuses the id on a retry", async () => {
    const save = seededRun(12);
    const first = fakeFetch(created());
    expect(await shareRun(save, first.fn)).toEqual({ ok: true, alreadyShared: false });
    expect(first.calls[0]?.url).toBe(`${API}/v1/runs`);
    expect(first.calls[0]?.init?.method).toBe("POST");
    const sent = JSON.parse(first.calls[0]?.init?.body as string);

    const record = readShare(save.startedAt);
    expect(record).toMatchObject({ id: OK_ID, deleteToken: "tok", clientRunId: sent.clientRunId });

    const second = fakeFetch(Response.json({ id: OK_ID, alreadyShared: true }));
    expect(await shareRun(save, second.fn)).toEqual({ ok: true, alreadyShared: true });
    expect(JSON.parse(second.calls[0]?.init?.body as string).clientRunId).toBe(sent.clientRunId);
    expect(readShare(save.startedAt)?.deleteToken).toBe("tok"); // not lost
  });

  it("keeps the same id after a network failure, so a retry cannot store the run twice", async () => {
    const save = seededRun(12);
    const down = fakeFetch(new TypeError("offline"));
    expect(await shareRun(save, down.fn)).toEqual({ ok: false, reason: "offline" });
    const id = readShare(save.startedAt)?.clientRunId;
    expect(id).toBeTruthy();
    expect(readShare(save.startedAt)?.sharedAt).toBeUndefined();

    const retry = fakeFetch(created());
    await shareRun(save, retry.fn);
    expect(JSON.parse(retry.calls[0]?.init?.body as string).clientRunId).toBe(id);
  });

  it("reports a busy server and a rejection without pretending it worked", async () => {
    const save = seededRun(12);
    expect(await shareRun(save, fakeFetch(new Response("{}", { status: 429 })).fn)).toEqual({
      ok: false,
      reason: "busy",
    });
    expect(await shareRun(save, fakeFetch(new Response("{}", { status: 422 })).fn)).toEqual({
      ok: false,
      reason: "rejected",
    });
    expect(readShare(save.startedAt)?.sharedAt).toBeUndefined();
  });

  it("does nothing when the build has no server address", async () => {
    vi.stubEnv("VITE_API_URL", "");
    const net = fakeFetch();
    expect(await shareRun(seededRun(12), net.fn)).toEqual({ ok: false, reason: "not_configured" });
    expect(net.fn).not.toHaveBeenCalled();
  });
});

describe("unshareRun", () => {
  it("deletes with the token, then forgets it", async () => {
    const save = seededRun(12);
    await shareRun(save, fakeFetch(created()).fn);
    const del = fakeFetch(new Response(null, { status: 204 }));
    expect(await unshareRun(save.startedAt, del.fn)).toBe(true);
    expect(del.calls[0]?.url).toBe(`${API}/v1/runs/${OK_ID}`);
    expect(del.calls[0]?.init?.method).toBe("DELETE");
    expect((del.calls[0]?.init?.headers as Record<string, string>).Authorization).toBe(
      "Bearer tok",
    );
    expect(readShare(save.startedAt)?.deleteToken).toBeUndefined();
  });

  it("keeps the token if the server cannot be reached, so the player can try again", async () => {
    const save = seededRun(12);
    await shareRun(save, fakeFetch(created()).fn);
    expect(await unshareRun(save.startedAt, fakeFetch(new TypeError("offline")).fn)).toBe(false);
    expect(readShare(save.startedAt)?.deleteToken).toBe("tok");
  });
});

describe("the end screen", () => {
  function renderEnd() {
    window.location.hash = "#/end";
    return render(<App initialSave={seededRun(12)} />);
  }

  it("is hidden when the build has no server address", async () => {
    vi.stubEnv("VITE_API_URL", "");
    renderEnd();
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("heading", { name: "Help improve the game" })).toBeNull();
  });

  it("says what is shared, and sends nothing until the button is tapped", async () => {
    const net = fakeFetch(created());
    vi.spyOn(window, "fetch").mockImplementation(net.fn);
    const { container } = renderEnd();
    expect(
      await screen.findByRole("heading", { level: 2, name: "Help improve the game" }),
    ).toBeTruthy();
    expect(screen.getByText(/Not shared: your business name/)).toBeTruthy();
    expect(net.fn).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();

    await userEvent.click(screen.getByRole("button", { name: "Share this run" }));
    await screen.findByText(/Shared\. Thank you/);
    expect(net.fn).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Share this run" })).toBeNull();
  });

  it("lets the player remove what they shared", async () => {
    const net = fakeFetch(created(), new Response(null, { status: 204 }));
    vi.spyOn(window, "fetch").mockImplementation(net.fn);
    renderEnd();
    await userEvent.click(await screen.findByRole("button", { name: "Share this run" }));
    await userEvent.click(await screen.findByRole("button", { name: "Remove my shared run" }));
    await screen.findByText(/Removed\. Nothing of this run is stored/);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Share this run" })).toBeTruthy(),
    );
  });

  it("tells the player plainly when it did not work", async () => {
    vi.spyOn(window, "fetch").mockImplementation(fakeFetch(new TypeError("offline")).fn);
    renderEnd();
    await userEvent.click(await screen.findByRole("button", { name: "Share this run" }));
    await screen.findByText(/Could not reach the server, so nothing was shared/);
    expect(screen.getByRole("button", { name: "Share this run" })).toBeTruthy();
  });
});
