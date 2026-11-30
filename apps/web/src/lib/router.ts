import { useEffect, useState } from "react";

/**
 * A tiny hash router: "#/" is Home, "#/kit" is the design kit. Hash routes need no server
 * configuration, so the static Stage 0 build can be hosted anywhere. Replace with a real
 * router if the app grows past a handful of screens.
 */

function currentPath(): string {
  if (typeof window === "undefined") return "/";
  const hash = window.location.hash.replace(/^#/, "");
  return hash === "" ? "/" : hash.startsWith("/") ? hash : `/${hash}`;
}

/** Goes to a route path such as "/today". Safe to call from anywhere. */
export function navigate(next: string): void {
  window.location.hash = next === "/" ? "" : next;
}

export function useHashRoute(): { path: string; navigate: (path: string) => void } {
  const [path, setPath] = useState(currentPath);

  useEffect(() => {
    const onChange = () => setPath(currentPath());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);

  return { path, navigate };
}

export const hrefFor = (path: string): string => (path === "/" ? "#/" : `#${path}`);
