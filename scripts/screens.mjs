// Dev helper: screenshots every page with the sample hunt loaded. Usage: node scripts/screens.mjs [outDir] [baseUrl]
import { chromium } from "@playwright/test";

const out = process.argv[2] ?? ".private/screens";
const base = process.argv[3] ?? "http://localhost:5173";
const browser = await chromium.launch();
for (const [label, viewport] of [
  ["desktop", { width: 1366, height: 900 }],
  ["mobile", { width: 390, height: 844 }],
]) {
  const page = await browser.newPage({ viewport });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`${base}/#/`);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${label}-1-home.png`, fullPage: true });
  await page.getByRole("button", { name: "Try the sample hunt" }).click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${out}/${label}-2-hunt.png`, fullPage: true });
  for (const r of ["scorecard", "letters", "summon"]) {
    await page.goto(`${base}/#/${r}`);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${out}/${label}-3-${r}.png`, fullPage: true });
  }
  console.log(label, errors.length ? errors : "no console errors");
  await page.close();
}
await browser.close();
