import { expect, test } from "@playwright/test";
import { onboard, register, uniqueEmail } from "./helpers";

test("two guardians share a family via an invite link", async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  await onboard(a, { family: "Familjen Andersson", child: "Ali" });
  await a.getByRole("button", { name: "Till startsidan" }).click();
  await expect(a.getByText("Ali")).toBeVisible();

  await a.goto("/app/settings");
  await a.getByRole("button", { name: "Skapa inbjudningslänk" }).click();
  const url = await a.getByTestId("invite-url").inputValue();
  const path = new URL(url).pathname;

  const b = await (await browser.newContext()).newPage();
  await b.goto(path);
  await expect(b.getByText("Du är inbjuden till Familjen Andersson.")).toBeVisible();
  await b.getByRole("link", { name: "Skapa konto för att gå med" }).click();
  await register(b, "Bo", uniqueEmail("bo"), path);
  await expect(b).toHaveURL(new RegExp(path));
  await b.getByRole("button", { name: "Gå med i familjen" }).click();
  await expect(b).toHaveURL(/\/app$/);
  await expect(b.getByText("Ali")).toBeVisible();

  // The invite link is single use.
  const c = await (await browser.newContext()).newPage();
  await c.goto(path);
  await expect(c.getByText("Inbjudan är ogiltig eller har gått ut.")).toBeVisible();
});

test("protected pages redirect to login", async ({ page }) => {
  await page.goto("/app/settings");
  await expect(page).toHaveURL(/\/login/);
});
