import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { onboard, uniqueEmail } from "./helpers";

test("admin page is hidden from guardians and shows accounts to an admin", async ({ page, request }) => {
  const email = uniqueEmail("admin");
  await onboard(page, { family: "Familjen Admin", child: "Ali", email });

  // A normal guardian gets a 404.
  const res = await page.goto("/admin");
  expect(res?.status()).toBe(404);

  // The role cannot be set through sign-up.
  const other = uniqueEmail("sneaky");
  await request.post("/api/auth/sign-up/email", {
    headers: { Origin: "http://localhost:3100" },
    data: { name: "X", email: other, password: "hemligt-losen-123", role: "admin" },
  });

  execFileSync("npx", ["tsx", "scripts/admin.ts", "grant", email], {
    env: { ...process.env, DATABASE_URL: "file:./e2e.db" },
  });
  await page.goto("/admin");
  const users = page.getByTestId("admin-users");
  await expect(users).toContainText(email);
  await expect(users).toContainText(other);
  // only the granted account carries the admin badge
  await expect(users.getByText("admin", { exact: true })).toHaveCount(1);
  await expect(page.getByText("Ali")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Till appen" })).toBeVisible();
});
