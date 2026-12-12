/**
 * Demo data: one family with 2 guardians, 2 children, default task templates, one paired display
 * and a fresh pairing code. Credentials and codes are printed to the console.
 *
 *   npm run db:seed            (SEED_PASSWORD=... to choose the demo password)
 */
import "dotenv/config";
import { createHash, createHmac, randomBytes, randomInt, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "../src/generated/prisma/client";
import { DEFAULT_TASK_TEMPLATES } from "../src/lib/constants";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");
const rawSecret = process.env.PAUS_SECRET;
if (!rawSecret || rawSecret.length < 16 || rawSecret === "change-me-too") {
  throw new Error("Set PAUS_SECRET in .env (see README) before seeding");
}
const secret: string = rawSecret;

const db = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
const id = () => randomUUID().replace(/-/g, "");

async function guardian(name: string, email: string, password: string, familyId: string) {
  const userId = id();
  await db.user.create({
    data: {
      id: userId,
      name,
      email,
      emailVerified: false,
      familyId,
      accounts: {
        create: {
          id: id(),
          accountId: userId,
          providerId: "credential",
          password: await hashPassword(password),
        },
      },
    },
  });
  return userId;
}

async function main() {
  if (await db.user.findUnique({ where: { email: "anna@paus.test" } })) {
    console.log("Demo data already exists – run `npm run db:reset` for a clean database.");
    return;
  }
  const password = process.env.SEED_PASSWORD || randomBytes(6).toString("base64url");

  const family = await db.family.create({
    data: {
      name: "Familjen Demo",
      taskTemplates: { create: DEFAULT_TASK_TEMPLATES.map((t, i) => ({ ...t, sortOrder: i })) },
    },
  });
  const anna = await guardian("Anna", "anna@paus.test", password, family.id);
  await guardian("Bo", "bo@paus.test", password, family.id);

  const ali = await db.child.create({
    data: {
      familyId: family.id,
      displayName: "Ali",
      avatarEmoji: "🦊",
      avatarColor: "peach",
      birthYear: new Date().getFullYear() - 6,
      theme: "faces",
      sortOrder: 0,
    },
  });
  await db.child.create({
    data: {
      familyId: family.id,
      displayName: "Bea",
      avatarEmoji: "🐰",
      avatarColor: "lilac",
      birthYear: new Date().getFullYear() - 4,
      theme: "weather",
      lowStimulation: true,
      sortOrder: 1,
    },
  });
  // A few stars so the demo starts positive (principle 2).
  for (const reason of ["Hjälpte till att duka", "Delade med sig", null]) {
    await db.starEvent.create({ data: { childId: ali.id, givenById: anna, reason } });
  }
  await db.child.update({ where: { id: ali.id }, data: { starCount: 3 } });

  const displayToken = randomBytes(32).toString("base64url");
  await db.displayDevice.create({
    data: {
      familyId: family.id,
      name: "Köket",
      tokenHash: createHash("sha256").update(displayToken).digest("hex"),
    },
  });
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await db.pairingCode.create({
    data: {
      familyId: family.id,
      codeHash: createHmac("sha256", secret).update(code).digest("hex"),
      expiresAt: new Date(Date.now() + 10 * 60_000),
      createdById: anna,
    },
  });

  console.log(`
Demo data created
─────────────────
Family:     Familjen Demo (children: Ali, Bea)
Guardians:  anna@paus.test / ${password}
            bo@paus.test   / ${password}
Pairing code for a new display (valid 10 min): ${code}
Display token for the "Köket" display (cookie "paus_display"): ${displayToken}
`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
