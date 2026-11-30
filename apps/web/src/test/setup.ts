import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import * as axeMatchers from "vitest-axe/matchers";
import { installMatchMedia, resetMedia } from "./media";

expect.extend(axeMatchers);

// axe probes canvas for colour checks; jsdom has none and logs a harmless warning.
HTMLCanvasElement.prototype.getContext = (() =>
  null) as typeof HTMLCanvasElement.prototype.getContext;

beforeEach(() => {
  installMatchMedia();
  window.localStorage.clear();
  window.location.hash = "";
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  resetMedia();
  vi.useRealTimers();
  document.body.className = "";
  for (const child of Array.from(document.body.children)) child.removeAttribute("inert");
  document.documentElement.removeAttribute("data-motion");
});
