import { expect, type Page } from "@playwright/test";

let counter = 0;
export function uniqueEmail(prefix: string) {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}@example.test`;
}

export async function register(page: Page, name: string, email: string, next?: string) {
  await page.goto(next ? `/register?next=${encodeURIComponent(next)}` : "/register");
  await page.getByLabel("Ditt namn").fill(name);
  await page.getByLabel("E-post").fill(email);
  await page.getByLabel("Lösenord").fill("hemligt-losen-123");
  await page.getByRole("button", { name: "Skapa konto" }).click();
}

/** Registers a guardian, creates a family and a first child; ends on the dashboard. */
export async function onboard(
  page: Page,
  opts: { family: string; child: string; name?: string; email?: string },
) {
  await register(page, opts.name ?? "Anna", opts.email ?? uniqueEmail("anna"));
  await expect(page).toHaveURL(/\/onboarding/);
  await page.getByLabel("Familjens namn").fill(opts.family);
  await page.getByRole("button", { name: "Skapa familj" }).click();
  await page.getByLabel("Namn eller smeknamn").fill(opts.child);
  await page.getByRole("button", { name: "Lägg till barn" }).click();
  await expect(page.getByRole("heading", { name: "Koppla en skärm" })).toBeVisible();
}

/** From the guardian's onboarding display step (or settings), pairs a new display context. */
export async function pairDisplay(guardian: Page, display: Page, name = "Köket") {
  await guardian.getByRole("button", { name: /Visa kod|Ny kod/ }).first().click();
  const pin = (await guardian.getByTestId("pairing-code").first().textContent())!.trim();
  await display.goto("/display");
  await expect(display).toHaveURL(/\/display\/pair/);
  await display.getByLabel("Skriv in koden från appen").fill(pin);
  await display.getByLabel("Namn på skärmen (valfritt)").fill(name);
  await display.getByRole("button", { name: "Koppla" }).click();
  await expect(display).toHaveURL(/\/display$/);
  await expect(display.getByTestId("connection")).toHaveAttribute("data-state", "open");
}
