import { defineConfig, devices } from "@playwright/test";

// Chrome: the Google Chrome already installed on this Mac (in the Repl, Replit's Chromium). WebKit: Playwright's build (`npx playwright install webkit`),
// the engine iPad Safari uses, run with iPad touch and viewport settings.
//
// Two servers, both on a snapshot of the last commit (see snapshot.mjs). Every /api request is answered by the
// test stub (tests/fixtures.ts) before it leaves the browser, so no test needs the API server or a database:
//   5184  Vite dev server, hot reload off: the app as developers run it (exposes data-item for the session driver).
//   5185  a production build behind a stand-in for Replit's static host: the service worker and offline tests.
export const DEV_PORT = 5184;
export const PROD_PORT = 5185;
// Nothing listens here: if a request ever slipped past the stub it would fail, not reach a real server.
const stubEnv = { API_PORT: "9", EAR_DIR: process.env.EAR_DIR || "none" };
const vite = "../artifacts/prism-studio/node_modules/.bin/vite";
const live = process.env.E2E_SOURCE === "live";
// E2E_NO_PROD=1 skips the production build (quicker while working on tests that don't need it).
const noProd = live || !!process.env.E2E_NO_PROD;

const ipad = devices["iPad (gen 7)"];
// Set in the Repl: the Chromium that Replit provides. There is no WebKit there, so those two setups run on a Mac only.
const replitChromium = process.env.REPLIT_PLAYWRIGHT_CHROMIUM_EXECUTABLE;
// Every page is silenced in tests/fixtures.ts; Chrome is muted as well.
const chrome = replitChromium
  ? { launchOptions: { args: ["--mute-audio"], executablePath: replitChromium } }
  : { channel: "chrome" as const, launchOptions: { args: ["--mute-audio"] } };

export default defineConfig({
  testDir: "./tests",
  timeout: 240_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: 4,
  // No HTML report by default (disk): `--reporter=html` when you want one.
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${DEV_PORT}`,
    headless: true,
    trace: process.env.E2E_TRACE ? "retain-on-failure" : "off",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "chrome-ipad-landscape", use: { ...chrome, viewport: { width: 1024, height: 768 }, hasTouch: true } },
    { name: "chrome-ipad-portrait", use: { ...chrome, viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "chrome-phone", use: { ...chrome, viewport: { width: 390, height: 844 }, hasTouch: true, deviceScaleFactor: 3 } },
    ...(replitChromium
      ? []
      : [
          {
            name: "webkit-ipad-landscape",
            // The voice tests have only been run in Chrome.
            testIgnore: /voice\.spec\.ts/,
            use: { browserName: "webkit" as const, userAgent: ipad.userAgent, viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
          },
          {
            name: "webkit-ipad-portrait",
            testIgnore: /voice\.spec\.ts/,
            use: { browserName: "webkit" as const, userAgent: ipad.userAgent, viewport: { width: 768, height: 1024 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
          },
        ]),
  ],
  webServer: [
    {
      command: `PORT=${DEV_PORT} ${vite} dev --config vite.e2e.config.ts`,
      cwd: import.meta.dirname,
      env: stubEnv,
      url: `http://localhost:${DEV_PORT}/play`,
      // Never reuse: a server left over from another run may be serving other code.
      reuseExistingServer: false,
      timeout: 120_000,
    },
    ...(noProd
      ? []
      : [
          {
            // The production build is made from the snapshot, into the snapshot's own dist/ (never the app's).
            command: `${vite} build --config vite.e2e.config.ts --logLevel warn && node replit-static.mjs .app/artifacts/prism-studio/dist ${PROD_PORT}`,
            cwd: import.meta.dirname,
            env: stubEnv,
            url: `http://localhost:${PROD_PORT}/`,
            reuseExistingServer: false,
            timeout: 240_000,
          },
        ]),
  ],
});
