import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["html"], ["list"]] : "list",
  // TODO(WP9): commit linux baselines; until then CI skips visual comparisons
  ignoreSnapshots: !!process.env.CI,
  use: { baseURL: "http://localhost:3123", trace: "on-first-retry" },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
    { name: "phone", use: { ...devices["Pixel 7"] } },
    { name: "phone-webkit", use: { ...devices["iPhone 14"] } },
  ],
  webServer: {
    command: "npm run build && node scripts/serve-out.mjs 3123",
    url: "http://localhost:3123",
    // Warning: a stale server on 3123 (not started with KK_LAB=1) gives misleading results.
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
    env: { KK_LAB: "1", NEXT_PUBLIC_KK_TEST: "1" },
  },
});
