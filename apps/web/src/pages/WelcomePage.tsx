import { useState } from "react";
import { FocusLayout } from "../components/shell/FocusLayout";
import { Button } from "../components/ui/Button";
import { ButtonLink } from "../components/ui/ButtonLink";
import { Card } from "../components/ui/Card";
import { Callout } from "../components/ui/States";
import { Sheet } from "../components/ui/Sheet";
import { track } from "../lib/analytics";
import { useGame } from "../lib/GameContext";
import { navigate } from "../lib/router";
import { href, path } from "../lib/routes";
import { hasLiveInterest, recordLiveInterest } from "../lib/storage";

const PROBLEM_TEXT = {
  unreadable:
    "We couldn't read your saved business, so it has been cleared. You can start a new one.",
  old_engine:
    "Your saved business was made with an older version of the game and can't be opened. You can start a new one.",
  old_rules:
    "Your saved business was played under rules that have since changed, so it can't be replayed exactly and can't be opened. You can start a new one.",
} as const;

export function WelcomePage() {
  const { view, problem, dismissProblem, reset } = useGame();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [interested, setInterested] = useState(hasLiveInterest);

  const ended = view ? view.status !== "running" : false;

  return (
    <FocusLayout>
      <div className="gu-stack">
        <div className="gu-hero">
          <h1 className="type-display">Build it. Run it. Grow it.</h1>
          <p className="type-body muted">
            Practice running a business through simulation, or use the same system to manage a real
            one.
          </p>
        </div>

        {problem ? (
          <Callout tone="warn">
            <p>{PROBLEM_TEXT[problem]}</p>
            <p>
              <Button size="sm" variant="ghost" onClick={dismissProblem}>
                Dismiss
              </Button>
            </p>
          </Callout>
        ) : null}

        {view ? (
          <Card title={`Continue ${view.state.businessName}`} headingLevel={2} icon="info">
            <p className="type-body">
              {ended
                ? `Your run has finished after ${view.results.length} weeks.`
                : `You are in week ${view.week} of ${view.model.params.runLengthWeeks}.`}
            </p>
            <div className="gu-actions">
              <ButtonLink href={ended ? href.end : href.home}>
                {ended ? "See how it went" : "Continue"}
              </ButtonLink>
              <Button variant="ghost" onClick={() => setConfirmOpen(true)}>
                Start over
              </Button>
            </div>
          </Card>
        ) : null}

        <div className="gu-grid-2">
          <Card title="Start a Business" headingLevel={2}>
            <p className="type-small muted">Simulation Mode</p>
            <p className="type-body">Start with virtual money. Make decisions. See what happens.</p>
            <div>
              <ButtonLink href={href.new} variant={view ? "secondary" : "primary"}>
                {view ? "Start a new simulation" : "Start Simulation"}
              </ButtonLink>
            </div>
          </Card>

          <Card title="I Already Have a Business" headingLevel={2}>
            <p className="type-small muted">Live Business Mode, coming later</p>
            <p className="type-body">Track performance. Spot problems. Make better decisions.</p>
            <div>
              <Button
                variant="secondary"
                disabled={interested}
                onClick={() => {
                  recordLiveInterest();
                  track("live_interest");
                  setInterested(true);
                }}
              >
                {interested ? "Interest noted" : "Notify me"}
              </Button>
            </div>
            <p className="type-small muted" role="status">
              {interested
                ? "Thanks. Live Business Mode is not ready yet. We noted your interest on this device only; nothing was sent."
                : "Not available yet. Tap to note your interest on this device."}
            </p>
          </Card>
        </div>

        <p className="type-small muted">
          Running a playtest? <a href={href.export}>Export this session</a> when you finish.
        </p>
      </div>

      <Sheet
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Delete this business?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setConfirmOpen(false);
                reset();
                navigate(path.new);
              }}
            >
              Delete and start over
            </Button>
          </>
        }
      >
        <p>
          This removes your saved business from this browser, including every decision you made. It
          cannot be undone. If you are running a playtest, <a href={href.export}>export it first</a>
          .
        </p>
      </Sheet>
    </FocusLayout>
  );
}
