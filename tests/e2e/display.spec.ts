import { expect, test } from "@playwright/test";
import { onboard, pairDisplay } from "./helpers";

test("pairing, live child edits and revoking a display", async ({ browser }) => {
  const guardian = await (await browser.newContext()).newPage();
  const display = await (
    await browser.newContext({ viewport: { width: 1180, height: 820 } })
  ).newPage();

  await onboard(guardian, { family: "Familjen Berg", child: "Ali" });
  await pairDisplay(guardian, display);
  await expect(display.getByTestId("display-tile")).toHaveAttribute("data-child", "Ali");
  await expect(display.getByText("Allt är bra")).toBeVisible();

  // Edit the child on the phone → tablet updates live (< 2 s), no reload.
  await guardian.goto("/app/settings");
  await guardian.locator("summary", { hasText: "Ali" }).click();
  await guardian.getByLabel("Namn eller smeknamn").first().fill("Alfons");
  await guardian.getByRole("radio", { name: "Väder" }).first().check({ force: true });
  await guardian.getByRole("button", { name: "Spara" }).nth(1).click();
  await expect(display.getByTestId("display-tile")).toHaveAttribute("data-child", "Alfons", {
    timeout: 2000,
  });
  await expect(display.locator('svg[data-theme="weather"]')).toBeVisible({ timeout: 2000 });

  // Display shows up in settings; revoking sends it back to pairing.
  await guardian.reload();
  await expect(guardian.getByTestId("display-list")).toContainText("Köket");
  await guardian.getByRole("button", { name: "Koppla bort" }).click();
  await expect(display).toHaveURL(/\/display\/pair/, { timeout: 5000 });
});

test("a wrong pairing code is rejected", async ({ page }) => {
  await page.goto("/display/pair");
  await page.getByLabel("Skriv in koden från appen").fill("000000");
  await page.getByRole("button", { name: "Koppla" }).click();
  await expect(page.getByText("Koden stämmer inte eller har gått ut.")).toBeVisible();
});
