/**
 * Disposable Neon branch for e2e tests, managed with neonctl.
 *   tsx scripts/e2e-db.ts create   → branch "e2e-<time>" from main, writes .env.e2e, migrates, seeds
 *   tsx scripts/e2e-db.ts delete   → deletes the branch from .env.e2e
 * With E2E_DATABASE_URL set (e.g. local Postgres) no branch is created.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });

const ENV_FILE = ".env.e2e";
const project = process.env.NEON_PROJECT_ID;

function neonctl(args: string[]): string {
  return execFileSync("npx", ["neonctl", ...args], {
    encoding: "utf8",
    env: { ...process.env, NEON_API_KEY: process.env.NEON_API_KEY || "proxy-injected" },
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();
}

function run(cmd: string, args: string[]) {
  execFileSync(cmd, args, {
    stdio: "inherit",
    env: { ...process.env, ENV_FILE, RESET: "1" },
  });
}

function create() {
  let url = process.env.E2E_DATABASE_URL;
  let branchId = "";
  if (!url) {
    if (!project) throw new Error("NEON_PROJECT_ID не задан в .env.local");
    const name = `e2e-${new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14)}`;
    const created = JSON.parse(
      neonctl(["branches", "create", "--project-id", project, "--name", name, "--output", "json"]),
    ) as { branch: { id: string } };
    branchId = created.branch.id;
    url = neonctl([
      "connection-string",
      branchId,
      "--project-id",
      project,
      "--database-name",
      "usta",
      "--pooled",
    ]);
    console.log(`Neon branch ${name} (${branchId}) created`);
  }
  writeFileSync(ENV_FILE, `DATABASE_URL=${url}\nNEON_E2E_BRANCH_ID=${branchId}\n`, { mode: 0o600 });
  run("npx", ["tsx", "scripts/migrate.ts"]);
  run("npx", ["tsx", "scripts/seed.ts"]);
}

function remove() {
  if (!existsSync(ENV_FILE)) return;
  const branchId = /NEON_E2E_BRANCH_ID=(\S+)/.exec(readFileSync(ENV_FILE, "utf8"))?.[1];
  if (branchId && project) {
    neonctl(["branches", "delete", branchId, "--project-id", project]);
    console.log(`Neon branch ${branchId} deleted`);
  }
  rmSync(ENV_FILE);
}

const cmd = process.argv[2];
if (cmd === "create") create();
else if (cmd === "delete") remove();
else {
  console.error("usage: tsx scripts/e2e-db.ts create|delete");
  process.exit(1);
}
