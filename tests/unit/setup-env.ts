// Runs in every test worker before tests: point Prisma at the test database.
process.env.DATABASE_URL = "file:./test.db";
process.env.PAUS_SECRET = process.env.PAUS_SECRET ?? "test-secret-test-secret-test-secret";
process.env.BETTER_AUTH_SECRET =
  process.env.BETTER_AUTH_SECRET ?? "test-better-auth-secret-test-secret-123";
process.env.BETTER_AUTH_URL = process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
