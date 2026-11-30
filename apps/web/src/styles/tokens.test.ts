import { describe, expect, it } from "vitest";
import { contrastRatio } from "../lib/contrast";
import tokensCss from "./tokens.css?raw";
import baseCss from "./base.css?raw";
import uiCss from "./ui.css?raw";
import learningCss from "./learning.css?raw";
import shellCss from "./shell.css?raw";

/**
 * Accessibility checks on the design tokens and stylesheets (DESIGN_SYSTEM.md §26).
 * The colours are read from the real CSS, so a token change that breaks AA fails here.
 */

function tokens(): Record<string, string> {
  const result: Record<string, string> = {};
  for (const match of tokensCss.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,6})\s*;/g)) {
    const [, name, value] = match;
    if (name && value && !(name in result)) result[name] = value;
  }
  return result;
}

const t = tokens();
const get = (name: string): string => {
  const value = t[name];
  if (!value) throw new Error(`Token --${name} is not a hex colour in tokens.css`);
  return value;
};

const AA_TEXT = 4.5;
const AA_NON_TEXT = 3;

describe("text contrast (WCAG AA, 4.5:1)", () => {
  const surfaces = ["bg", "surface", "surface-subtle"];

  it.each(surfaces)("primary and secondary text are readable on %s", (surface) => {
    expect(
      contrastRatio(get("color-text-primary"), get(`color-${surface}`)),
    ).toBeGreaterThanOrEqual(AA_TEXT);
    expect(
      contrastRatio(get("color-text-secondary"), get(`color-${surface}`)),
    ).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("white text on every filled control is readable", () => {
    for (const fill of ["brand-strong", "brand-strong-hover", "danger", "danger-text"]) {
      expect(contrastRatio(get("color-on-brand"), get(`color-${fill}`))).toBeGreaterThanOrEqual(
        AA_TEXT,
      );
    }
  });

  it("each semantic text colour is readable on its tint and on white", () => {
    for (const name of ["success", "warning", "danger", "info"]) {
      const text = get(`color-${name}-text`);
      expect(contrastRatio(text, get(`color-${name}-subtle`))).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastRatio(text, get("color-surface"))).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  it("brand text is readable on its tint, on white and on the page", () => {
    const text = get("color-brand-text");
    for (const bg of ["brand-subtle", "surface", "bg"]) {
      expect(contrastRatio(text, get(`color-${bg}`))).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });

  it("navigation text is readable on the navigation background", () => {
    expect(contrastRatio(get("color-nav-text"), get("color-nav"))).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio("#ffffff", get("color-nav"))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("documents why the starter tokens needed fixing", () => {
    // These are the values from the original DESIGN_SYSTEM.md starter tokens.
    expect(contrastRatio("#ffffff", "#5b6cff")).toBeLessThan(AA_TEXT);
    expect(contrastRatio("#2e8b57", "#ffffff")).toBeLessThan(AA_TEXT);
    expect(contrastRatio("#b7791f", "#ffffff")).toBeLessThan(AA_TEXT);
  });
});

describe("non-text contrast (WCAG 1.4.11, 3:1)", () => {
  it("control edges are visible on the surfaces they sit on", () => {
    for (const bg of ["surface", "bg"]) {
      expect(contrastRatio(get("color-border-strong"), get(`color-${bg}`))).toBeGreaterThanOrEqual(
        AA_NON_TEXT,
      );
    }
  });

  it("the focus ring is visible on every surface, and on the navigation", () => {
    const ring = get("color-brand-strong");
    for (const bg of ["surface", "bg", "surface-subtle", "brand-subtle"]) {
      expect(contrastRatio(ring, get(`color-${bg}`))).toBeGreaterThanOrEqual(AA_NON_TEXT);
    }
    expect(contrastRatio("#ffffff", get("color-nav"))).toBeGreaterThanOrEqual(AA_NON_TEXT);
  });
});

describe("stylesheet rules", () => {
  const allCss = [
    ["base.css", baseCss],
    ["ui.css", uiCss],
    ["learning.css", learningCss],
    ["shell.css", shellCss],
  ] as const;

  it("never uses a decorative or non-AA colour as text colour", () => {
    // --color-brand, --color-success and --color-warning fail AA as text; use the -text tokens.
    for (const [file, css] of allCss) {
      const offenders = css.match(/(^|[;{\s])color:\s*var\(--color-(brand|success|warning)\)/g);
      expect(offenders, `${file} uses a non-AA text colour`).toBeNull();
    }
  });

  /** Every rule whose selector list includes this class, as the text of its declarations. */
  function declarationsFor(css: string, className: string): string[] {
    const blocks: string[] = [];
    for (const match of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const selector = match[1] ?? "";
      const body = match[2] ?? "";
      if (new RegExp(`${className.replace(".", "\\.")}(?![\\w-])`).test(selector))
        blocks.push(body);
    }
    return blocks;
  }

  it("keeps every interactive control at least 44px tall", () => {
    const joined = [uiCss, learningCss, shellCss].join("\n");
    const controls = [
      ".gu-button",
      ".gu-input",
      ".gu-segment__face",
      ".gu-nav__item",
      ".gu-cause__explain",
      ".gu-cause__toggle",
      ".gu-sheet__close",
      ".gu-option__body",
      // Added with Insights and the health explanation: found at 24px and 20px in a phone-width check.
      ".gu-hit",
      ".gu-chart__table summary",
      // "Where the money went", folded away behind a summary.
      ".gu-money summary",
    ];
    for (const control of controls) {
      const blocks = declarationsFor(joined, control).join("\n");
      const ok = /(?:min-)?height:\s*(var\(--touch-target-min\)|4[4-9]px|[5-9]\dpx)/.test(blocks);
      expect(ok, `${control} must be at least 44px tall`).toBe(true);
    }
  });

  it("keeps a 44px touch target on small buttons through an expanded hit area", () => {
    const hitArea = declarationsFor(uiCss, ".gu-button--sm::after").join("\n");
    expect(hitArea).toMatch(/inset:\s*-6px 0/);
  });

  it("only removes the focus outline on programmatic focus targets", () => {
    const joined = [baseCss, uiCss, learningCss, shellCss].join("\n");
    const removals = [...joined.matchAll(/([^{}]+)\{[^{}]*outline:\s*none[^{}]*\}/g)].map((m) =>
      (m[1] ?? "").trim(),
    );
    // Dialogs and the main region are focused by code, never reached by Tab.
    expect(removals.sort()).toEqual(
      [".gu-focus__main:focus", ".gu-main:focus", ".gu-sheet:focus"].sort(),
    );
  });

  it("stops animation when reduced motion is requested, by OS setting or app override", () => {
    expect(baseCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(baseCss).toContain(':root[data-motion="reduce"]');
    expect(tokensCss).toContain("@media (prefers-reduced-motion: reduce)");
    expect(tokensCss).toContain(':root[data-motion="reduce"]');
    expect(baseCss).toMatch(/animation-duration:\s*0\.01ms !important/);
  });

  it("uses the standard motion durations for transitions", () => {
    for (const [file, css] of allCss) {
      const durations = [...css.matchAll(/transition(?:-duration)?:[^;]*?(\d+(?:\.\d+)?)ms/g)];
      // Hard-coded durations would ignore the reduced-motion tokens; only 0.01ms overrides may appear.
      for (const match of durations) {
        expect(Number(match[1]), `${file} hard-codes a transition duration`).toBeLessThan(1);
      }
    }
  });
});
