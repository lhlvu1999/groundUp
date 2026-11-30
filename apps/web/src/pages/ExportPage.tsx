import { useMemo, useState } from "react";
import { FocusLayout } from "../components/shell/FocusLayout";
import { PageHeader } from "../components/shell/AppShell";
import { Button } from "../components/ui/Button";
import { ButtonLink } from "../components/ui/ButtonLink";
import { Card } from "../components/ui/Card";
import { TextField } from "../components/ui/Field";
import { Callout } from "../components/ui/States";
import { readLog, track } from "../lib/analytics";
import { buildRunExport, exportFileName } from "../lib/exportRun";
import { useGame } from "../lib/GameContext";
import { href } from "../lib/routes";

/**
 * "Export run" (STAGE0_PLAN.md D5): for the facilitator at the end of a playtest. Nothing is
 * sent anywhere: the file is made in the browser and saved or copied by the person.
 */
export function ExportPage() {
  const { view } = useGame();
  const [participant, setParticipant] = useState("");
  const [status, setStatus] = useState<"idle" | "saved" | "copied" | "failed">("idle");

  const build = () =>
    buildRunExport({
      save: view?.save ?? null,
      log: readLog(),
      participant,
      now: new Date().toISOString(),
    });
  // Only to say what is in the file; rebuilt when the label changes.
  const preview = useMemo(
    () =>
      buildRunExport({
        save: view?.save ?? null,
        log: readLog(),
        participant: "",
        now: "1970-01-01T00:00:00.000Z",
      }),
    [view],
  );

  const json = () => JSON.stringify(build(), null, 2);

  const download = () => {
    try {
      const data = build();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = exportFileName(participant, data.exportedAt);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      track("run_exported", { how: "download" });
      setStatus("saved");
    } catch {
      setStatus("failed");
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(json());
      track("run_exported", { how: "copy" });
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
  };

  return (
    <FocusLayout>
      <div className="gu-stack">
        <PageHeader
          title="Export this run"
          description="For the person running the session. This page sends nothing: the file only leaves this device if you save or copy it."
        />

        <Card title="What is in the file" headingLevel={2}>
          <ul className="gu-bullets type-body">
            <li>
              {preview.run
                ? `The run: ${preview.run.weeksPlayed} week${preview.run.weeksPlayed === 1 ? "" : "s"} played, every decision, and every prediction compared with what happened.`
                : "No business is open on this device, so only the activity log is included."}
            </li>
            <li>
              {preview.log.length} activity log entr{preview.log.length === 1 ? "y" : "ies"} (what
              was opened and when). No names, accounts or free text.
            </li>
            <li>The simulation record, so the run can be replayed exactly.</li>
          </ul>
        </Card>

        <Card title="Save it" headingLevel={2}>
          <div className="gu-stack">
            <TextField
              label="Participant label"
              helper="For example P03. Do not use a real name."
              value={participant}
              maxLength={20}
              autoComplete="off"
              onChange={(e) => {
                setParticipant(e.target.value);
                setStatus("idle");
              }}
            />
            <div className="gu-actions">
              <Button onClick={download} disabled={participant.trim() === ""}>
                Save file
              </Button>
              <Button variant="secondary" onClick={copy} disabled={participant.trim() === ""}>
                Copy to clipboard
              </Button>
            </div>
            <div role="status" aria-live="polite">
              {status === "saved" ? (
                <Callout>Saved. Check your downloads folder.</Callout>
              ) : status === "copied" ? (
                <Callout>Copied. Paste it into a file ending in .json.</Callout>
              ) : status === "failed" ? (
                <Callout tone="warn">
                  That did not work in this browser. Try the other button.
                </Callout>
              ) : null}
            </div>
          </div>
        </Card>

        <div className="gu-actions">
          <ButtonLink href={view ? href.home : href.welcome} variant="ghost">
            Back
          </ButtonLink>
        </div>
      </div>
    </FocusLayout>
  );
}
