import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.goto("/#/");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

async function expectNoSeriousA11y(page: Page) {
  // Let the page fade-in (and card reveals) finish: axe measures contrast on what is painted right now.
  await page.waitForTimeout(600);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag22aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(", ")}`)).toEqual([]);
}

const REGIONS = [
  { id: "IN", label: "India", evidence: "Number rings to a closed office", escalation: "To: Insurance Ombudsman" },
  { id: "CA", label: "Canada", evidence: "Number is not in service", escalation: "To: OmbudService for Life & Health Insurance (OLHI)" },
  { id: "SG", label: "Singapore", evidence: "Line goes straight to a fax tone", escalation: "To: FIDReC" },
] as const;

for (const r of REGIONS) {
  test(`${r.label}: switch region, sample hunt, log a Ghost, map markers, region letters, accessibility`, async ({ page }) => {
    await page.getByRole("combobox", { name: /^Region/ }).selectOption(r.id);
    await page.getByRole("button", { name: `Try the ${r.label} sample hunt` }).click();
    await expect(page).toHaveURL(/#\/hunt/);

    const card = page.locator("li.sheet").first();
    await expect(card.getByText("Not called yet").first()).toBeVisible();
    await card.getByRole("button", { name: /Disconnected or wrong number/ }).click();
    await expect(card.getByText("Ghost", { exact: true })).toBeVisible();
    await expect(card.getByText("NPI")).toHaveCount(0);

    await page.goto("/#/map");
    await expect(page.getByRole("button", { name: /Ghost/ }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("© OpenStreetMap contributors").first()).toBeVisible();
    await expect(page.getByText(/ km from|mi from/)).toHaveCount(0);
    await expectNoSeriousA11y(page);

    await page.goto("/#/letters");
    await expect(page.getByText("This app provides information, not legal advice.").first()).toBeVisible();
    await expect(page.getByRole("button", { name: /Network-status request/ })).toHaveCount(0);
    await page.getByLabel("Your name").fill("Sam Example");
    const letter = page.locator("pre");
    await expect(letter).toContainText(r.evidence);
    await expect(letter).not.toContainText("300gg-115");
    await expect(letter).not.toContainText("No Surprises");
    await page.getByRole("button", { name: /^Escalation/ }).click();
    await expect(letter).toContainText(r.escalation);
    await expectNoSeriousA11y(page);
  });
}

test("Other country (Germany): add a provider by hand, log a Ghost, generic letters only", async ({ page }) => {
  await page.getByRole("combobox", { name: /^Region/ }).selectOption("OTHER");
  await page.goto("/#/summon");
  await page.getByRole("combobox", { name: "Country" }).selectOption("DE");

  await page.getByLabel(/Doctor, clinic or hospital name/).fill("Dr. Mara Duskfield");
  await page.getByLabel(/^Phone/).fill("+49 30 0000001");
  await page.getByLabel(/City or town/).fill("Berlin");
  await page.getByRole("button", { name: "Add to hunt" }).click();
  await expect(page.getByText("Added Dr. Mara Duskfield to your hunt.")).toBeVisible();
  await expectNoSeriousA11y(page);

  await page.goto("/#/hunt");
  const card = page.locator("li.sheet").first();
  await card.getByRole("button", { name: /Disconnected or wrong number/ }).click();
  await expect(card.getByText("Ghost", { exact: true })).toBeVisible();

  await page.goto("/#/letters");
  await expect(page.getByText("First, how are you covered?")).toBeVisible();
  await page.getByLabel("Insurer or plan name").fill("Nightjar Health Insurance");
  await page.getByLabel("How are you covered?").selectOption("private");
  await expect(page.getByText("Find your national insurance regulator or ombudsman and attach this evidence.")).toBeVisible();
  await page.getByLabel("Your name").fill("Sam Example");
  const letter = page.locator("pre");
  await expect(letter).toContainText("Dr. Mara Duskfield");
  await expect(letter).toContainText("Disconnected or wrong number");
  await page.getByRole("button", { name: /^Escalation/ }).click();
  await expect(letter).toContainText("To: Your country's insurance regulator or ombudsman");
  await expect(letter).not.toContainText("300gg-115");
  await expect(page.getByRole("button", { name: /Mental-health coverage request/ })).toHaveCount(0);
  await expectNoSeriousA11y(page);
});

test("switching back to the US restores the US hunt untouched", async ({ page }) => {
  await page.goto("/#/summon");
  await page.getByLabel(/Demo mode/).check();
  await page.getByRole("button", { name: "Search the registry" }).click();
  await page.getByRole("button", { name: /Add .* to your hunt/ }).first().click();
  await page.goto("/#/hunt");
  await page.getByLabel("How do you get this plan?").selectOption("employer");
  await expect(page.locator("li.sheet")).toHaveCount(1);
  await page.getByRole("combobox", { name: /^Region/ }).selectOption("IN");
  await expect(page.getByRole("alert").filter({ hasText: "stays saved on this device" })).toBeVisible();
  await page.getByRole("button", { name: "Switch to India" }).click();
  await expect(page.getByText("Your hunt is empty.")).toBeVisible();
  await page.getByRole("combobox", { name: /^Region/ }).selectOption("US");
  await expect(page.locator("li.sheet")).toHaveCount(1);
  await expect(page.getByLabel("How do you get this plan?")).toHaveValue("employer");
});

test.describe("first-visit suggestion", () => {
  test.use({ timezoneId: "Asia/Kolkata" });
  test("suggests India from the time zone, never switches by itself, and can be dismissed", async ({ page }) => {
    const banner = page.getByRole("complementary", { name: "Region suggestion" });
    await expect(banner).toContainText("Looks like you're in India. Switch to India mode?");
    await expect(page.getByRole("combobox", { name: /^Region/ })).toHaveValue("US");
    await banner.getByRole("button", { name: /No thanks/ }).click();
    await expect(banner).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole("complementary", { name: "Region suggestion" })).toHaveCount(0);
  });
});

test("India screenshot import (demo) skips NPI matching and adds confirmed entries as manual providers", async ({ page }) => {
  await page.getByRole("combobox", { name: /^Region/ }).selectOption("IN");
  await page.goto("/#/import");
  await page.getByLabel(/Demo mode: use a fictional sample list/).check();
  await page.getByLabel(/I understand, and I agree/).check();
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByRole("button", { name: "Use the sample list" }).click();
  await expect(page.getByText("Read 4 listings")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/NPI Registry/)).toHaveCount(0);
  await page.getByLabel("State or union territory for these listings").selectOption("KA");
  await page.getByRole("button", { name: /^Add to hunt \(3\)/ }).click();
  await expect(page.getByText("Added 3 listings to your hunt.")).toBeVisible();
  await page.goto("/#/hunt");
  await expect(page.locator("li.sheet")).toHaveCount(3);
  await expectNoSeriousA11y(page);
});
