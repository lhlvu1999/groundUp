import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

/**
 * Reduced motion (DESIGN_SYSTEM.md §22, §26).
 *
 * The OS preference always applies. The provider can additionally force reduced motion
 * (used by the design kit to demonstrate and test it). CSS follows the same rule through
 * the `data-motion="reduce"` attribute on <html>.
 */

const QUERY = "(prefers-reduced-motion: reduce)";

export type MotionOverride = "reduce" | undefined;

const OverrideContext = createContext<MotionOverride>(undefined);

function readSystemPreference(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
  return window.matchMedia(QUERY).matches;
}

export function MotionProvider({
  override,
  children,
}: {
  override?: MotionOverride;
  children: ReactNode;
}) {
  const [system, setSystem] = useState(readSystemPreference);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(QUERY);
    const onChange = () => setSystem(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const reduced = override === "reduce" || system;

  useEffect(() => {
    if (typeof document === "undefined") return;
    const root = document.documentElement;
    if (override === "reduce") root.dataset.motion = "reduce";
    else delete root.dataset.motion;
    return () => {
      delete root.dataset.motion;
    };
  }, [override]);

  const value = useMemo<MotionOverride>(() => (reduced ? "reduce" : undefined), [reduced]);
  return <OverrideContext.Provider value={value}>{children}</OverrideContext.Provider>;
}

/** True when the user (or the design kit) wants reduced motion. */
export function useReducedMotion(): boolean {
  const fromProvider = useContext(OverrideContext);
  const [system, setSystem] = useState(readSystemPreference);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia(QUERY);
    const onChange = () => setSystem(media.matches);
    onChange();
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  return fromProvider === "reduce" || system;
}
