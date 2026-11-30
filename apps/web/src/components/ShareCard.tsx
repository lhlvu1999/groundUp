import { useState } from "react";
import { profileFor } from "../lib/business";
import type { SavedRun } from "../lib/game";
import { track } from "../lib/analytics";
import { apiBaseUrl, readShare, shareRun, unshareRun } from "../lib/share";
import { Button } from "./ui/Button";
import { Card } from "./ui/Card";
import { Callout } from "./ui/States";

type Status = "idle" | "working" | "offline" | "rejected" | "busy" | "removed" | "remove_failed";

const PROBLEM: Partial<Record<Status, string>> = {
  offline: "Could not reach the server, so nothing was shared. You can try again later.",
  rejected: "The server did not accept this run, so nothing was shared.",
  busy: "Too many tries just now. Please wait a while and try again.",
  remove_failed: "Could not reach the server to remove it. Please try again.",
};

/**
 * Opt-in sharing of a finished run. The player sees what goes with it before anything is sent,
 * and can take it back afterwards. Hidden entirely when the build has no server address.
 */
export function ShareCard({ save }: { save: SavedRun }) {
  const [record, setRecord] = useState(() => readShare(save.startedAt));
  const [status, setStatus] = useState<Status>("idle");

  if (!apiBaseUrl()) return null;
  const shared = Boolean(record?.sharedAt && record.id && record.deleteToken);
  // A run played with rewinds is practice with hindsight: how people really play is what we learn
  // from, so it is not offered. (One shared before the first rewind can still be removed.)
  const rewound = (save.rewinds ?? 0) > 0;

  const share = async () => {
    setStatus("working");
    const outcome = await shareRun(save);
    setRecord(readShare(save.startedAt));
    if (outcome.ok) {
      track("run_shared");
      setStatus("idle");
    } else {
      setStatus(
        outcome.reason === "busy" ? "busy" : outcome.reason === "rejected" ? "rejected" : "offline",
      );
    }
  };

  const remove = async () => {
    setStatus("working");
    const removed = await unshareRun(save.startedAt);
    setRecord(readShare(save.startedAt));
    if (removed) track("run_share_removed");
    setStatus(removed ? "removed" : "remove_failed");
  };

  return (
    <Card title="Help improve the game" headingLevel={2}>
      <div className="gu-stack gu-stack--tight">
        {rewound && !shared ? (
          <p className="type-body">
            You went back and tried again in this run, so it is not offered for sharing: we learn
            most from runs played straight through. Start a new business to play one.
          </p>
        ) : (
          <p className="type-body">
            You can share this run, anonymously, so we can see how people play and make the game
            better. It is your choice. Nothing is sent unless you tap the button.
          </p>
        )}
        {rewound && !shared ? null : (
          <div>
            <p className="type-small">What is shared</p>
            <ul className="gu-bullets type-small">
              <li>
                Each week&rsquo;s cash,{" "}
                {profileFor(save.record.initial.businessType).words.customersLower}, revenue and
                profit.
              </li>
              <li>Every decision you made, and what you expected to happen.</li>
              <li>What you opened and when, with no typed text.</li>
              <li>The game&rsquo;s record of the run, so it can be replayed.</li>
            </ul>
            <p className="type-small muted">
              Not shared: your business name, your name, an email, an account, or anything you
              typed. Afterwards you can remove it here, using the same browser.
            </p>
          </div>
        )}

        <div className="gu-actions">
          {shared ? (
            <Button variant="secondary" onClick={remove} disabled={status === "working"}>
              Remove my shared run
            </Button>
          ) : rewound ? null : (
            <Button variant="secondary" onClick={share} disabled={status === "working"}>
              Share this run
            </Button>
          )}
        </div>

        <div role="status" aria-live="polite">
          {status === "working" ? <p className="type-small muted">Working…</p> : null}
          {shared && status === "idle" ? (
            <Callout>
              Shared. Thank you. You can remove it again at any time from this page.
            </Callout>
          ) : null}
          {status === "removed" ? (
            <Callout>Removed. Nothing of this run is stored any more.</Callout>
          ) : null}
          {PROBLEM[status] ? <Callout tone="warn">{PROBLEM[status]}</Callout> : null}
        </div>
      </div>
    </Card>
  );
}
