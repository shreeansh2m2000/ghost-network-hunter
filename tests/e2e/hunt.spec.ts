import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("demo search → add to hunt → log calls → status and scorecard update", async ({ page }) => {
  await page.goto("/#/summon");
  await page.getByLabel(/Demo mode/).check();
  await page.getByRole("button", { name: "Search the registry" }).click();
  await expect(page.getByText(/clinicians? found/)).toBeVisible();
  await page.getByRole("button", { name: /Add .* to your hunt/ }).first().click();
  await expect(page.getByText("In your hunt").first()).toBeVisible();

  await page.goto("/#/hunt");
  const card = page.locator("li.sheet").first();
  await expect(card.getByText("Not called yet").first()).toBeVisible();
  await card.getByRole("button", { name: /Disconnected or wrong number/ }).click();
  await expect(card.getByText("Ghost", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Logged:" })).toBeVisible();

  await page.goto("/#/scorecard");
  await expect(page.getByText("1 of 1 listing was a ghost (100%).")).toBeVisible();
});

test("sample hunt → state complaint shows evidence and disclaimer", async ({ page }) => {
  await page.getByRole("button", { name: "Try the sample hunt" }).click();
  await expect(page).toHaveURL(/#\/hunt/);
  await page.goto("/#/letters");
  await expect(page.getByText("This app provides information, not legal advice.").first()).toBeVisible();
  await page.getByRole("button", { name: /State complaint/ }).click();
  const letter = page.locator("pre");
  await expect(letter).toContainText("Colorado Department of Insurance");
  await expect(letter).toContainText("42 U.S.C. § 300gg-115");
  await expect(letter).toContainText("Number is not in service");
});

test("Medicare Advantage never gets the § 300gg-115 letters", async ({ page }) => {
  await page.getByRole("button", { name: "Try the sample hunt" }).click();
  await page.goto("/#/letters");
  await page.getByLabel("How do you get this plan?").selectOption("medicare_advantage");
  await expect(page.getByRole("button", { name: /Network-status request/ })).toHaveCount(0);
  await expect(page.locator("pre")).not.toContainText("300gg-115");
  await expect(page.locator("pre")).toContainText("1-800-MEDICARE");
});

for (const route of ["", "summon", "hunt", "scorecard", "letters"]) {
  test(`no serious accessibility violations on #/${route || "home"}`, async ({ page }) => {
    await page.getByRole("button", { name: "Try the sample hunt" }).click();
    await page.goto(`/#/${route}`);
    await page.waitForTimeout(600);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
    const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
  });
}
