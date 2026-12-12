import { execFileSync } from "node:child_process";
import { rmSync } from "node:fs";

// Create a fresh SQLite test database from the migrations once per test run.
export default function setup() {
  for (const f of ["test.db", "test.db-journal", "test.db-wal", "test.db-shm"]) {
    rmSync(f, { force: true });
  }
  execFileSync("npx", ["prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: "file:./test.db" },
    stdio: "pipe",
  });
}
