import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

// DATABASE_URL of the disposable e2e database (see scripts/e2e-db.ts)
config({ path: ".env.e2e", quiet: true });

const PORT = 3200;
export const E2E_ADMIN_PASSWORD = "e2e-admin-pass";
export const E2E_WEBHOOK_SECRET = "e2e-webhook-secret";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "off",
    locale: "ru-RU",
    timezoneId: "Asia/Tashkent",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"] },
      testMatch: /(site|tg|gift)\.spec\.ts/,
    },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: process.env.DATABASE_URL ?? "",
      AI_MOCK: "1",
      RATE_LIMIT_OFF: "1",
      ADMIN_PASSWORD: E2E_ADMIN_PASSWORD,
      ADMIN_SECRET: "e2e-secret-0123456789abcdef0123456789",
      TELEGRAM_WEBHOOK_SECRET: E2E_WEBHOOK_SECRET,
      TELEGRAM_BOT_TOKEN: "",
      NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
    },
  },
});
