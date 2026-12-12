import { expect, test, type Browser, type Page } from "@playwright/test";
import { onboard, pairDisplay } from "./helpers";

async function setup(browser: Browser, family: string) {
  const guardian = await (await browser.newContext({ viewport: { width: 400, height: 860 } })).newPage();
  const display = await (await browser.newContext({ viewport: { width: 1180, height: 820 } })).newPage();
  await onboard(guardian, { family, child: "Ali" });
  await pairDisplay(guardian, display);
  await guardian.getByRole("button", { name: "Till startsidan" }).click();
  await expect(guardian.getByTestId("child-tile")).toBeVisible();
  return { guardian, display };
}

const tile = (p: Page) => p.getByTestId("display-tile");

test("pause flow sets yellow and the display follows within 2 s", async ({ browser }) => {
  const { guardian, display } = await setup(browser, "Familjen Paus");
  await guardian.getByRole("button", { name: "Jag behöver en paus" }).click();
  await expect(guardian.getByText("Andas in…")).toBeVisible();
  await guardian.getByRole("button", { name: "Hoppa över" }).click();
  // one child → the child step is skipped
  await guardian.getByRole("button", { name: /Gul – en paus/ }).click();
  await expect(guardian.getByText("Klart. Skärmen visar nu den nya statusen.")).toBeVisible();
  await expect(tile(display)).toHaveAttribute("data-status", "yellow", { timeout: 2000 });
  await expect(display.getByText("Vi tar en paus")).toBeVisible();

  // "Avbryt – jag är lugn nu" changes nothing but praises.
  await guardian.goto("/app/pause");
  await guardian.getByRole("button", { name: "Hoppa över" }).click();
  await guardian.getByRole("button", { name: /Avbryt – jag är lugn nu/ }).click();
  await expect(guardian.getByText("Bra jobbat att stanna upp.")).toBeVisible();
  await expect(tile(display)).toHaveAttribute("data-status", "yellow");
});

test("repair: red with 2 tasks → done on display → approved → green + celebration", async ({
  browser,
}) => {
  const { guardian, display } = await setup(browser, "Familjen Reparera");
  await guardian.getByRole("button", { name: "Sätt rött för Ali" }).click();
  await guardian.getByRole("checkbox", { name: /Plocka upp efter dig/ }).check();
  await guardian.getByRole("checkbox", { name: /Hjälp till att städa/ }).check();
  await guardian.getByLabel("Privat anteckning (valfritt)").fill("HEMLIGT");
  await guardian.getByRole("button", { name: "Sätt rött" }).click();

  await expect(tile(display)).toHaveAttribute("data-status", "red", { timeout: 2000 });
  await expect(display.getByText("Dags att reparera")).toBeVisible();
  await expect(display.getByText("HEMLIGT")).toHaveCount(0);
  const cards = display.getByTestId("task-card");
  await expect(cards).toHaveCount(2);

  for (let i = 0; i < 2; i++) {
    await cards.nth(i).getByRole("button", { name: "Klar!" }).click();
    await expect(cards.nth(i)).toHaveAttribute("data-state", "pending_approval");
  }
  await expect(display.getByText("Väntar på en vuxen").first()).toBeVisible();

  const pending = guardian.getByTestId("pending-task");
  await expect(pending).toHaveCount(2, { timeout: 3000 });
  await pending.first().getByRole("button", { name: "Godkänn" }).click();
  await expect(pending).toHaveCount(1);
  await pending.first().getByRole("button", { name: "Godkänn" }).click();

  await expect(display.getByTestId("celebration")).toBeVisible({ timeout: 3000 });
  await expect(tile(display)).toHaveAttribute("data-status", "green");
  await expect(guardian.getByTestId("child-tile")).toHaveAttribute("data-status", "green");
});

test("stars: one tap updates guardian and display live and survive red", async ({ browser }) => {
  const { guardian, display } = await setup(browser, "Familjen Stjärna");
  await guardian.getByRole("button", { name: "Ge Ali en stjärna" }).click();
  await expect(guardian.getByTestId("tile-star-count")).toHaveText("1");
  await expect(display.getByTestId("star-count")).toHaveAttribute("aria-label", /1 stjärna/, {
    timeout: 2000,
  });
  await guardian.getByRole("button", { name: "Sätt rött för Ali" }).click();
  await guardian.getByRole("button", { name: "Sätt rött" }).click();
  await expect(tile(display)).toHaveAttribute("data-status", "red", { timeout: 2000 });
  await guardian.getByRole("button", { name: "Ge Ali en stjärna" }).click();
  await expect(display.getByTestId("star-count")).toHaveAttribute("aria-label", /2 stjärnor/);
  // Red without tasks: only the guardian ends it, with an undo toast.
  await guardian.getByRole("button", { name: "Avsluta – tillbaka till grönt" }).click();
  await expect(tile(display)).toHaveAttribute("data-status", "green", { timeout: 2000 });
  await guardian.getByRole("button", { name: "Ångra" }).click();
  await expect(tile(display)).toHaveAttribute("data-status", "red", { timeout: 2000 });
  await expect(display.getByTestId("star-count")).toHaveAttribute("aria-label", /2 stjärnor/);
});

test("red reminder banner appears after the configured time", async ({ browser }) => {
  const { guardian } = await setup(browser, "Familjen Påminnelse");
  await guardian.clock.install();
  await guardian.reload();
  await guardian.getByRole("button", { name: "Sätt rött för Ali" }).click();
  await guardian.getByRole("button", { name: "Sätt rött" }).click();
  await expect(guardian.getByTestId("child-tile")).toHaveAttribute("data-status", "red");
  await expect(guardian.getByTestId("red-reminder")).toHaveCount(0);
  await guardian.clock.fastForward("20:30");
  await expect(guardian.getByTestId("red-reminder")).toContainText("Rött har varat i 20 min.");
  await guardian.getByRole("button", { name: "Behåll" }).click();
  await expect(guardian.getByTestId("red-reminder")).toHaveCount(0);
});
