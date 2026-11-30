import js from "@eslint/js";
import tseslint from "typescript-eslint";

/**
 * Determinism and purity guards for the packages that must stay pure
 * (see ENGINE_SPEC.md §3.1): no hidden randomness, no wall-clock time,
 * no UI or browser dependencies.
 */
const purePackageRules = {
  "no-restricted-properties": [
    "error",
    {
      object: "Math",
      property: "random",
      message: "Use the seeded PRNG from @groundup/engine. Math.random breaks determinism.",
    },
    {
      object: "Date",
      property: "now",
      message: "Time must be passed in as data (Period). Date.now breaks determinism.",
    },
  ],
  "no-restricted-syntax": [
    "error",
    {
      selector: "NewExpression[callee.name='Date'][arguments.length=0]",
      message: "new Date() reads the wall clock. Pass time in as data instead.",
    },
  ],
  "no-restricted-globals": [
    "error",
    { name: "window", message: "Pure packages must not touch the DOM." },
    { name: "document", message: "Pure packages must not touch the DOM." },
    { name: "localStorage", message: "Persistence belongs in apps/web." },
    { name: "fetch", message: "Pure packages must not perform I/O." },
  ],
  "no-restricted-imports": [
    "error",
    {
      patterns: [
        {
          group: ["react", "react-dom", "react/*", "react-dom/*"],
          message: "No UI in pure packages.",
        },
        {
          group: ["@groundup/web", "@groundup/web/*"],
          message: "Packages must not depend on apps.",
        },
      ],
    },
  ],
};

export default tseslint.config(
  {
    ignores: ["**/dist/**", "**/node_modules/**", "**/coverage/**", "spec-v1/**"],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ["packages/engine/**/*.ts", "packages/content/**/*.ts", "packages/metrics/**/*.ts"],
    rules: purePackageRules,
  },
);
