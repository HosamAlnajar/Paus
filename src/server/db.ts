import "server-only";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaClient } from "@/generated/prisma/client";

function createClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const adapter = new PrismaBetterSqlite3({ url });
  return new PrismaClient({ adapter });
}

// Singleton stored on globalThis so dev hot-reload does not open new connections.
const globalForPrisma = globalThis as unknown as { __pausPrisma?: PrismaClient };

export const db: PrismaClient = globalForPrisma.__pausPrisma ?? createClient();
globalForPrisma.__pausPrisma = db;

export type Db = PrismaClient;
