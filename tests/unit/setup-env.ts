import { randomBytes } from "node:crypto";

// Runs in every test worker before tests: point Prisma at the test database.
process.env.DATABASE_URL = "file:./test.db";
process.env.PAUS_SECRET = randomBytes(32).toString("hex");
process.env.BETTER_AUTH_SECRET = randomBytes(32).toString("hex");
process.env.BETTER_AUTH_URL = "http://localhost:3000";
