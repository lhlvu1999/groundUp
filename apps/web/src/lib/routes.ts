/**
 * The screens and their addresses. Routes are hash-based (see router.ts), so a reload keeps
 * the player on the same screen, and event ids (which contain "#") are percent-encoded.
 */

export type Route =
  | { name: "welcome" }
  | { name: "new" }
  | { name: "meet" }
  | { name: "home" }
  | { name: "today" }
  | { name: "event"; id: string }
  | { name: "decide"; id: string }
  | { name: "result" }
  | { name: "decisions" }
  | { name: "insights" }
  | { name: "end" }
  | { name: "debrief" }
  | { name: "export" }
  | { name: "kit" }
  | { name: "notfound" };

export function parseRoute(path: string): Route {
  const clean = path.replace(/^\/+/, "").replace(/\/+$/, "");
  if (clean === "") return { name: "home" };
  const [head, rest] = [clean.split("/")[0] ?? "", clean.split("/").slice(1).join("/")];
  switch (head) {
    case "welcome":
    case "new":
    case "meet":
    case "today":
    case "result":
    case "decisions":
    case "insights":
    case "end":
    case "debrief":
    case "kit":
    case "export":
      return rest === "" ? { name: head } : { name: "notfound" };
    case "event":
    case "decide": {
      if (rest === "") return { name: "notfound" };
      try {
        return { name: head, id: decodeURIComponent(rest) };
      } catch {
        return { name: "notfound" };
      }
    }
    default:
      return { name: "notfound" };
  }
}

/** Hash links. */
export const href = {
  welcome: "#/welcome",
  new: "#/new",
  meet: "#/meet",
  home: "#/",
  today: "#/today",
  event: (id: string) => `#/event/${encodeURIComponent(id)}`,
  decide: (id: string) => `#/decide/${encodeURIComponent(id)}`,
  result: "#/result",
  decisions: "#/decisions",
  insights: "#/insights",
  end: "#/end",
  debrief: "#/debrief",
  kit: "#/kit",
  export: "#/export",
} as const;

/** The same destinations as router paths (without the leading #). */
export const path = {
  welcome: "/welcome",
  new: "/new",
  meet: "/meet",
  home: "/",
  today: "/today",
  event: (id: string) => `/event/${encodeURIComponent(id)}`,
  decide: (id: string) => `/decide/${encodeURIComponent(id)}`,
  result: "/result",
  decisions: "/decisions",
  insights: "/insights",
  end: "/end",
  debrief: "/debrief",
  kit: "/kit",
  export: "/export",
} as const;

/** Screens that only make sense when a business exists. */
export const NEEDS_RUN: ReadonlySet<Route["name"]> = new Set([
  "home",
  "today",
  "event",
  "decide",
  "result",
  "decisions",
  "insights",
  "end",
  "debrief",
]);
