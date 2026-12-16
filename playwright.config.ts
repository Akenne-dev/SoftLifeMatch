import { rmSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests run against a production build (`npm run build` first) with
 * a fresh, disposable database.
 */
const PORT = 3200;
const DATA_DIR = ".data/e2e";

// The config is loaded once more in each worker; only the main process may reset the database.
if (!process.env.TEST_WORKER_INDEX) rmSync(DATA_DIR, { recursive: true, force: true });

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 1,
  reporter: process.env.CI ? [["list"], ["github"]] : [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /public\.spec\.ts/ },
  ],
  webServer: {
    command: `npx tsx tests/e2e/prepare.ts && npx next start --port ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_PROVIDER: "pglite",
      PGLITE_DATA_DIR: DATA_DIR,
      CLOUDINARY_URL: "",
      BREVO_API_KEY: "",
      RESEND_API_KEY: "",
      GOOGLE_CLIENT_ID: "",
      APP_URL: `http://localhost:${PORT}`,
      SESSION_SECRET: "e2e-only-session-secret-0123456789-abcdefghij",
      LOCAL_UPLOAD_DIR: ".data/e2e-uploads",
    },
  },
});
