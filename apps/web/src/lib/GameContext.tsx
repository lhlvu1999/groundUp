import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactNode } from "react";
import type { DecisionInput, InitialConditions } from "@groundup/engine";
import { setLogRun, track } from "./analytics";
import {
  createRun,
  deferEvent,
  deriveView,
  finishWeek as finishWeekPure,
  setReflection,
  rewindTo,
  stageDecision,
  undeferEvent,
  unstageDecision,
} from "./game";
import type { GameView, ReflectChoice, SavedRun } from "./game";
import { profileFor } from "./business";
import type { BusinessProfile } from "./business";
import { newSeed } from "./seed";
import { clearRun, loadRun, saveRun } from "./storage";
import type { LoadProblem } from "./storage";

/** What the player has chosen so far while setting up a business. Not saved. */
export interface Draft {
  /** Which business is being set up. Unset means the coffee shop, which is preselected. */
  businessType?: string;
  locationId?: string;
  budgetId?: string;
  name?: string;
}

export interface GameApi {
  /** The current business, or null before one is started. */
  view: GameView | null;
  /** Why a saved run could not be opened, if that happened. */
  problem: LoadProblem | null;
  dismissProblem: () => void;
  /** True if the last attempt to save to the browser failed. */
  saveFailed: boolean;
  draft: Draft;
  updateDraft: (patch: Draft) => void;
  startRun: (initial: InitialConditions, seed?: string) => void;
  stage: (decision: DecisionInput) => void;
  unstage: (instanceId: string) => void;
  defer: (instanceId: string) => void;
  undefer: (instanceId: string) => void;
  reflect: (instanceId: string, choice: ReflectChoice) => void;
  finishWeek: () => void;
  /** Go back to the start of a week (1 = the beginning) and play on from there. */
  rewind: (week: number) => void;
  reset: () => void;
}

const GameContext = createContext<GameApi | null>(null);

/**
 * Holds the one saved run. The simulation state is derived from it by replay, so there is
 * a single source of truth, and every change is written to storage as it happens.
 */
export function GameProvider({
  children,
  initialSave,
}: {
  children: ReactNode;
  /** For tests: start from this run instead of reading storage. `null` means "no run". */
  initialSave?: SavedRun | null;
}) {
  const [loaded] = useState(() =>
    initialSave !== undefined
      ? { run: initialSave, problem: null as LoadProblem | null }
      : loadRun(),
  );
  // Tag log entries with the run from the very first render, before any screen logs anything.
  useState(() => setLogRun(loaded.run?.startedAt ?? null));
  const [save, setSave] = useState<SavedRun | null>(loaded.run);
  const [problem, setProblem] = useState<LoadProblem | null>(loaded.problem);
  const [saveFailed, setSaveFailed] = useState(false);
  const [draft, setDraft] = useState<Draft>({});
  const saveRef = useRef(save);
  saveRef.current = save;

  const derived = useMemo<{ view: GameView | null; broken: boolean }>(() => {
    if (!save) return { view: null, broken: false };
    try {
      return { view: deriveView(save), broken: false };
    } catch {
      return { view: null, broken: true };
    }
  }, [save]);

  // A save that cannot be replayed is discarded, with an explanation, rather than crashing.
  useEffect(() => {
    if (derived.broken) {
      clearRun();
      setSave(null);
      setProblem("unreadable");
    }
  }, [derived.broken]);

  useEffect(() => {
    // Never write back a run that could not be replayed: the effect above is discarding it.
    if (save && !derived.broken) setSaveFailed(!saveRun(save));
  }, [save, derived.broken]);

  // One entry per browser visit, so session length and decisions per session can be measured.
  useEffect(() => {
    track("session_started");
    const onHide = () => track("session_ended");
    window.addEventListener("pagehide", onHide);
    return () => window.removeEventListener("pagehide", onHide);
  }, []);

  const view = derived.view;
  const endedLogged = useRef<string | null>(null);
  useEffect(() => {
    if (view && view.status !== "running" && endedLogged.current !== view.save.startedAt) {
      endedLogged.current = view.save.startedAt;
      track("run_ended", { status: view.status, weeks: view.results.length });
    }
  }, [view]);

  const startRun = useCallback((initial: InitialConditions, seed?: string) => {
    const run = createRun({ initial, seed: seed ?? newSeed() });
    setLogRun(run.startedAt);
    track("run_started", {
      business: initial.businessType,
      location: initial.locationId,
      startingCash: initial.startingCash,
    });
    setSave(run);
    setProblem(null);
    setDraft({});
  }, []);

  const update = useCallback((fn: (run: SavedRun) => SavedRun) => {
    setSave((previous) => (previous ? fn(previous) : previous));
  }, []);

  const api = useMemo<GameApi>(
    () => ({
      view,
      problem,
      dismissProblem: () => setProblem(null),
      saveFailed,
      draft,
      updateDraft: (patch) => setDraft((d) => ({ ...d, ...patch })),
      startRun,
      stage: (decision) => update((run) => stageDecision(run, decision)),
      unstage: (id) => update((run) => unstageDecision(run, id)),
      defer: (id) => {
        track("decision_deferred", { event: id });
        update((run) => deferEvent(run, id));
      },
      undefer: (id) => update((run) => undeferEvent(run, id)),
      reflect: (id, choice) => {
        track("reflect_chosen", { event: id, choice });
        update((run) => setReflection(run, id, choice));
      },
      finishWeek: () => {
        // Read the run directly (not inside a state updater) so logging happens once, even
        // when React runs updaters twice in development.
        const run = saveRef.current;
        if (!run) return;
        try {
          const next = finishWeekPure(run);
          track("week_finished", {
            week: next.record.decisions.length,
            decisions: run.staged.length,
          });
          setSave(next);
        } catch {
          // The run has already ended; nothing to do.
        }
      },
      rewind: (week) => {
        const run = saveRef.current;
        if (!run) return;
        try {
          const next = rewindTo(run, week);
          track("rewound", { to: week, weeksPlayed: run.record.decisions.length });
          setSave(next);
        } catch {
          // A week that was never played: nothing to go back to.
        }
      },
      reset: () => {
        clearRun();
        setLogRun(null);
        setSave(null);
        setDraft({});
      },
    }),
    [view, problem, saveFailed, draft, startRun, update],
  );

  return <GameContext.Provider value={api}>{children}</GameContext.Provider>;
}

export function useGame(): GameApi {
  const api = useContext(GameContext);
  if (!api) throw new Error("useGame must be used inside a GameProvider");
  return api;
}

/** For screens that only render when a business exists. */
export function useRun(): { game: GameApi; view: GameView } {
  const game = useGame();
  if (!game.view) throw new Error("useRun was used before a business was started");
  return { game, view: game.view };
}

/**
 * The business being played, or the one being set up. Screens take their wording from this
 * (see business.ts) instead of writing "customers" or "shop" themselves.
 */
export function useBusiness(): BusinessProfile {
  const { view, draft } = useGame();
  return view?.profile ?? profileFor(draft.businessType);
}
