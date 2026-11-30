import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../../lib/motion";
import { Button } from "../ui/Button";

/**
 * The short narrative beat between turns ("A week passes...", UX_SPEC.md §20).
 *
 * - A visible line fades in per beat, 300-500ms each (DESIGN_SYSTEM.md §22).
 * - Never blocks: a Skip button (and Escape) ends it at once, and the whole thing is brief.
 * - Reduced motion: no fade, only the final line, held for a moment, then done.
 * - The text is announced to screen readers as a polite status.
 */
export function NarrativeTransition({
  lines,
  onDone,
  durationMs = 1800,
}: {
  lines: readonly string[];
  onDone: () => void;
  /** Total time for all lines. Reduced motion uses at most 800ms. */
  durationMs?: number;
}) {
  const reduced = useReducedMotion();
  const [index, setIndex] = useState(0);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;
  const skipRef = useRef<HTMLButtonElement>(null);
  const finishedRef = useRef(false);

  /** Ends the transition exactly once, whether by timer, Skip or Escape. */
  const finish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onDoneRef.current();
  }, []);

  const shown = reduced ? lines.length - 1 : index;

  useEffect(() => {
    const total = reduced ? Math.min(durationMs, 800) : durationMs;
    const beats = reduced ? 1 : Math.max(1, lines.length);
    const step = total / beats;
    const timers: ReturnType<typeof setTimeout>[] = [];
    for (let i = 1; i < beats; i++) timers.push(setTimeout(() => setIndex(i), step * i));
    timers.push(setTimeout(finish, total));
    return () => timers.forEach(clearTimeout);
  }, [reduced, durationMs, lines.length, finish]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    skipRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") finish();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus();
    };
  }, [finish]);

  return (
    <div className="gu-narrative">
      <div className="gu-narrative__skip">
        <Button ref={skipRef} variant="ghost" size="md" onClick={finish}>
          Skip
        </Button>
      </div>
      <p key={shown} className="gu-narrative__line type-h2" role="status" aria-live="polite">
        {lines[shown]}
      </p>
    </div>
  );
}
