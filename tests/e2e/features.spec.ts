import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test("haunting moment: logging a dead number turns the card into a Ghost and announces it", async ({ page }) => {
  await page.goto("/#/summon");
  await page.getByLabel(/Demo mode/).check();
  await page.getByRole("button", { name: "Search the registry" }).click();
  await page.getByRole("button", { name: /Add .* to your hunt/ }).first().click();
  await page.goto("/#/hunt");
  const card = page.locator("li.sheet").first();
  await card.getByRole("button", { name: /Disconnected or wrong number/ }).click();
  await expect(card.getByText("Ghost", { exact: true })).toBeVisible();
  await expect(page.getByText(/is now a Ghost/)).toBeAttached();
});

test("haunted map shows themed markers for the sample hunt", async ({ page }) => {
  await page.getByRole("button", { name: "Try the sample hunt" }).click();
  await page.goto("/#/map");
  await expect(page.getByRole("button", { name: /Ghost/ }).first()).toBeVisible({ timeout: 15_000 });
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  expect(results.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id)).toEqual([]);
});

test("directory import (demo) reads the sample screenshot and adds matches to the hunt", async ({ page }) => {
  await page.goto("/#/import");
  await page.getByLabel(/Demo mode: use a fictional sample directory/).check();
  await page.getByLabel(/I understand, and I agree/).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: /sample/i }).first().click();
  await expect(page.getByText(/Read \d+ clinicians? from your screenshots/)).toBeVisible({ timeout: 15_000 });
  const add = page.getByRole("button", { name: /^Add to hunt \(\d+\)/ });
  await expect(add).toBeEnabled({ timeout: 15_000 });
  await add.click();
  await page.goto("/#/hunt");
  await expect(page.locator("li.sheet").first()).toBeVisible();
});
