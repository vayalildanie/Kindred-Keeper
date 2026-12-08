import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    pool: "vmThreads",
    globals: false,
    setupFiles: ["./vitest.setup.ts"],
    // Long play scenarios (many commands, each re-reading its YAML) can pass 5 s when the whole suite runs at once.
    testTimeout: 15000,
    exclude: ["tests/e2e/**", "node_modules/**"],
    include: ["tests/unit/**/*.test.{ts,tsx}", "src/**/*.test.{ts,tsx}"],
  },
});
