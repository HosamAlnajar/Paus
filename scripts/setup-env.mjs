// Creates .env on first install: random secrets + this computer's LAN address(es).
// Never overwrites an existing .env.
import { existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { networkInterfaces } from "node:os";

if (existsSync(".env")) process.exit(0);

const lan = Object.values(networkInterfaces())
  .flat()
  .filter((i) => i && i.family === "IPv4" && !i.internal)
  .map((i) => `http://${i.address}:3000`);
const origins = ["http://localhost:3000", ...lan].join(",");
const secret = () => randomBytes(36).toString("base64");

writeFileSync(
  ".env",
  `DATABASE_URL="file:./dev.db"
BETTER_AUTH_SECRET="${secret()}"
BETTER_AUTH_URL="http://localhost:3000"
APP_ORIGINS="${origins}"
PAUS_SECRET="${secret()}"
`,
  { mode: 0o600 },
);
console.log(`Created .env (APP_ORIGINS=${origins})`);
