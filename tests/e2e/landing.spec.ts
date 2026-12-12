import { expect, test } from "@playwright/test";

test("landing page is in Swedish", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Paus" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Skapa konto" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "sv");
});
