import { execFileSync } from "node:child_process";

/** Fresh content before every run: wipes the e2e database and seeds defaults */
export default function globalSetup() {
  if (!process.env.DATABASE_URL) {
    throw new Error("Нет .env.e2e: сначала `npm run e2e:db` или задайте E2E_DATABASE_URL");
  }
  execFileSync("npx", ["tsx", "scripts/seed.ts"], {
    stdio: "inherit",
    env: { ...process.env, ENV_FILE: ".env.e2e", RESET: "1" },
  });
}
