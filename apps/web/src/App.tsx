import { useState } from "react";
import { Redirect } from "./components/Redirect";
import { AppShell } from "./components/shell/AppShell";
import { GameProvider, useGame } from "./lib/GameContext";
import { MotionProvider } from "./lib/motion";
import { useHashRoute } from "./lib/router";
import { useRouteAnnouncement } from "./lib/useRouteAnnouncement";
import { NEEDS_RUN, parseRoute, path } from "./lib/routes";
import type { Route } from "./lib/routes";
import type { SavedRun } from "./lib/game";
import { DecidePage } from "./pages/DecidePage";
import { DecisionsPage } from "./pages/DecisionsPage";
import { InsightsPage } from "./pages/InsightsPage";
import { EndPage } from "./pages/EndPage";
import { DebriefPage } from "./pages/DebriefPage";
import { EventPage } from "./pages/EventPage";
import { ExportPage } from "./pages/ExportPage";
import { HomePage } from "./pages/HomePage";
import { KitPage } from "./pages/KitPage";
import { MeetPage } from "./pages/MeetPage";
import { NewRunPage } from "./pages/NewRunPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";
import { ResultPage } from "./pages/ResultPage";
import { TodayPage } from "./pages/TodayPage";
import { WelcomePage } from "./pages/WelcomePage";

/** Which navigation item a screen belongs under. */
function activeNav(route: Route): string | undefined {
  switch (route.name) {
    case "home":
    case "today":
    case "event":
    case "decide":
    case "result":
      return "home";
    case "decisions":
      return "decisions";
    case "insights":
      return "insights";
    default:
      return undefined;
  }
}

function Screens({
  reducedMotion,
  onReducedMotionChange,
}: {
  reducedMotion: boolean;
  onReducedMotionChange: (value: boolean) => void;
}) {
  const { path: current } = useHashRoute();
  const { view } = useGame();
  const route = parseRoute(current);
  useRouteAnnouncement(current);

  // Screens before a business exists have their own frame.
  if (route.name === "welcome") return <WelcomePage />;
  if (route.name === "new") return <NewRunPage />;
  if (route.name === "meet") return <MeetPage />;
  if (route.name === "export") return <ExportPage />;

  if (NEEDS_RUN.has(route.name) && !view) return <Redirect to={path.welcome} />;

  // Once the run has ended, the only places to go are the results and the history.
  const ended = view ? view.status !== "running" : false;
  if (ended && (route.name === "today" || route.name === "event" || route.name === "decide")) {
    return <Redirect to={path.end} />;
  }

  let page: JSX.Element;
  switch (route.name) {
    case "home":
      page = <HomePage />;
      break;
    case "today":
      page = <TodayPage />;
      break;
    case "event":
      page = <EventPage id={route.id} />;
      break;
    case "decide":
      page = <DecidePage id={route.id} />;
      break;
    case "result":
      page = <ResultPage />;
      break;
    case "decisions":
      page = <DecisionsPage />;
      break;
    case "insights":
      page = <InsightsPage />;
      break;
    case "end":
      page = <EndPage />;
      break;
    case "debrief":
      page = <DebriefPage />;
      break;
    case "kit":
      page = (
        <KitPage reducedMotion={reducedMotion} onReducedMotionChange={onReducedMotionChange} />
      );
      break;
    default:
      page = (
        <PlaceholderPage
          title="Page not found"
          description="That page does not exist."
          milestone="a later milestone"
        />
      );
  }

  return (
    <AppShell
      businessName={view?.state.businessName ?? "groundUp"}
      periodLabel={
        view ? (ended ? "Simulation · Finished" : `Simulation · Week ${view.week}`) : "Design kit"
      }
      mode="simulation"
      activeId={activeNav(route)}
    >
      {page}
    </AppShell>
  );
}

/**
 * The app: a saved business (if any) is loaded from the browser, and routes are hash-based
 * so a reload returns to the same screen. `initialSave` is for tests.
 */
export function App({ initialSave }: { initialSave?: SavedRun | null } = {}) {
  const [reducedMotion, setReducedMotion] = useState(false);
  return (
    <GameProvider {...(initialSave !== undefined ? { initialSave } : {})}>
      <MotionProvider {...(reducedMotion ? { override: "reduce" as const } : {})}>
        <Screens reducedMotion={reducedMotion} onReducedMotionChange={setReducedMotion} />
      </MotionProvider>
    </GameProvider>
  );
}
