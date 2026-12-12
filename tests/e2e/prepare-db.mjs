// Creates a fresh, throwaway SQLite database for E2E runs (never touches dev.db).
import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";

const url = process.env.DATABASE_URL;
if (url !== "file:./e2e.db") throw new Error(`Refusing to prepare unexpected database: ${url}`);
for (const f of ["e2e.db", "e2e.db-journal", "e2e.db-wal", "e2e.db-shm"]) rmSync(f, { force: true });
execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", env: process.env });
