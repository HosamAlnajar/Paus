import { randomBytes } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "sv-SE",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // E2E runs against a production build with its own database.
    command: `node tests/e2e/prepare-db.mjs && npx next build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: "file:./e2e.db",
      BETTER_AUTH_URL: `http://localhost:${PORT}`,
      APP_ORIGINS: `http://localhost:${PORT}`,
      // Fresh random secrets per run (throwaway e2e.db).
      BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
      PAUS_SECRET: randomBytes(32).toString("hex"),
      // Many accounts are registered from one IP during the suite.
      AUTH_SIGNUP_LIMIT_PER_MIN: "100",
      PAIRING_LIMIT_PER_IP: "100",
      PAIRING_LIMIT_GLOBAL: "100",
    },
  },
});
