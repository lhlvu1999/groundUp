import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    // Process CSS so tests can read the real stylesheets (contrast and touch-target checks).
    css: { include: [/.+/] },
  },
});
