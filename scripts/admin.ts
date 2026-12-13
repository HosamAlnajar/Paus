/**
 * Grants or revokes the admin role. Run on the computer that hosts Paus:
 *   npm run admin -- grant anna@example.com
 *   npm run admin -- revoke anna@example.com
 *   npm run admin -- list
 * Admin cannot be set through the web app (e-mail addresses are not verified in the MVP).
 */
import "dotenv/config";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";

const [cmd, rawEmail] = process.argv.slice(2);
const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });

async function main() {
  if (cmd === "list") {
    const admins = await db.user.findMany({ where: { role: "admin" }, select: { email: true } });
    console.log(admins.length ? admins.map((a) => a.email).join("\n") : "No admins.");
    return;
  }
  if ((cmd !== "grant" && cmd !== "revoke") || !rawEmail) {
    console.error("Usage: npm run admin -- grant|revoke <email>  |  npm run admin -- list");
    process.exitCode = 1;
    return;
  }
  const email = rawEmail.trim().toLowerCase();
  const user = await db.user.findUnique({ where: { email } });
  if (!user) {
    console.error(`No account with e-mail ${email}. Register in the app first.`);
    process.exitCode = 1;
    return;
  }
  await db.user.update({
    where: { id: user.id },
    data: { role: cmd === "grant" ? "admin" : "guardian" },
  });
  console.log(cmd === "grant" ? `${email} is now admin → /admin` : `${email} is no longer admin.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
