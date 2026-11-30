import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

const demoBar = (page: import("@playwright/test").Page) => page.getByRole("region", { name: "Demo data notice" });

test("#/hunt?demo=1 on a clean browser enters demo with the sample hunt", async ({ page }) => {
  await page.goto("/#/hunt?demo=1");
  await expect(demoBar(page)).toContainText("You're exploring with fictional demo data");
  await expect(page.locator("li.sheet")).toHaveCount(9);
  await expect(page).toHaveURL(/#\/hunt$/);
  const results = await new AxeBuilder({ page }).include('[aria-label="Demo data notice"]').withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test("#/map?demo=1&region=IN shows the India sample on the map", async ({ page }) => {
  await page.goto("/#/map?demo=1&region=IN");
  await expect(demoBar(page)).toBeVisible();
  await expect(page.getByRole("combobox", { name: /^Region/ })).toHaveValue("IN");
  await expect(page.getByText("Dr. Anaya Lanternwala").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Ghost/ }).first()).toBeVisible({ timeout: 15_000 });
});

test("the Demo button parks a real hunt, and Exit demo brings it back exactly", async ({ page }) => {
  await page.getByRole("combobox", { name: /^Region/ }).selectOption("IN");
  await page.goto("/#/summon");
  await page.getByLabel(/Doctor, clinic or hospital name/).fill("Dr. Real Person");
  await page.getByLabel(/^Phone/).fill("9876543210");
  await page.getByLabel(/City or town/).fill("Pune");
  await page.getByLabel(/^State or union territory/).selectOption("MH");
  await page.getByLabel(/^PIN code/).fill("411001");
  await page.getByRole("button", { name: "Add to hunt" }).click();
  await page.goto("/#/hunt");
  await expect(page.locator("li.sheet")).toHaveCount(1);
  await page.locator("li.sheet").first().getByRole("button", { name: /No answer/ }).click();

  await page.getByRole("button", { name: "Demo", exact: true }).click();
  await expect(demoBar(page)).toBeVisible();
  await expect(page.locator("li.sheet")).toHaveCount(6);
  await expect(page.locator("li.sheet").getByText("Dr. Real Person")).toHaveCount(0);
  // Changes made during the demo stay in the demo.
  await page.locator("li.sheet").first().getByRole("button", { name: /Disconnected or wrong number/ }).click();

  await demoBar(page).getByRole("button", { name: "Exit demo" }).click();
  await expect(demoBar(page)).toHaveCount(0);
  await expect(page.locator("li.sheet")).toHaveCount(1);
  const card = page.locator("li.sheet").first();
  await expect(card.getByText("Dr. Real Person")).toBeVisible();
  await expect(card.getByText("Still haunting", { exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: /^Region/ })).toHaveValue("IN");
});
