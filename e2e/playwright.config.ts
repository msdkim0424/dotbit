import { defineConfig } from "@playwright/test";

// Uses the Google Chrome already installed on this Mac (no browser download).
// The suite starts its own Vite dev server on port 5184 (hot reload off) on a snapshot of the last commit.
const PORT = 5184;

export default defineConfig({
  testDir: "./tests",
  timeout: 240_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 3,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: "chrome",
    headless: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "ipad-landscape", use: { viewport: { width: 1024, height: 768 }, hasTouch: true } },
    { name: "ipad-portrait", use: { viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 3 } },
  ],
  webServer: {
    command: `PORT=${PORT} ../artifacts/prism-studio/node_modules/.bin/vite dev --config vite.e2e.config.ts`,
    cwd: import.meta.dirname,
    url: `http://localhost:${PORT}/play`,
    // Never reuse: a server left over from another run may be serving other code.
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
