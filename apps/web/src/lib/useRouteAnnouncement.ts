import { useEffect, useRef } from "react";

const SITE = "groundUp";

function syncTitle(): void {
  const h1 = document.querySelector("main h1");
  const heading = h1?.getAttribute("data-page-title") ?? h1?.textContent?.trim();
  const next = heading ? `${heading} · ${SITE}` : SITE;
  if (document.title !== next) document.title = next;
}

/**
 * Tells people who cannot see the screen that the page changed. In a single-page app the
 * browser does neither of these on its own, so a screen reader stays silent after a route
 * change and keyboard focus is left on a link that may no longer exist:
 *
 * - the document title follows the page's heading (also when the heading changes inside one
 *   route, as the setup steps do), so the tab and the reader name the page;
 * - on a route change, focus moves to the main region. Not on the first load, where it would
 *   skip the skip-link and the header.
 */
export function useRouteAnnouncement(path: string): void {
  const first = useRef(true);

  useEffect(() => {
    syncTitle();
    const observer = new MutationObserver(syncTitle);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    document.getElementById("main")?.focus({ preventScroll: true });
  }, [path]);
}
