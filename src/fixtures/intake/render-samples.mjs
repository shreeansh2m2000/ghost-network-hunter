// Renders the two fictional demo images (an insurance card and a directory page) to PNG with Playwright.
// Run from the repo root: node src/fixtures/intake/render-samples.mjs
// Every name, number and plan here is invented. Phone numbers use the reserved 555-01xx range.
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const fonts = resolve(here, "../../../node_modules/@fontsource");
const font = (family, file) => `@font-face{font-family:'${family}';src:url('file:///${join(fonts, file).replace(/\\/g, "/")}') format('woff2');font-weight:${file.match(/-(\d{3})-/)[1]};}`;
const FONT_CSS = [
  font("Inter", "inter/files/inter-latin-400-normal.woff2"),
  font("Inter", "inter/files/inter-latin-600-normal.woff2"),
  font("Inter", "inter/files/inter-latin-700-normal.woff2"),
  font("Playfair", "playfair-display/files/playfair-display-latin-700-normal.woff2"),
].join("\n");

const CARD = `<!doctype html><html><head><style>${FONT_CSS}
body{margin:0;background:#cfd6dc;font-family:Inter,sans-serif;}
.card{width:860px;height:540px;margin:20px;border-radius:28px;background:linear-gradient(135deg,#f7f9fb,#dfe9f2);box-shadow:0 6px 18px rgba(0,0,0,.25);position:relative;overflow:hidden;color:#1b2a38}
.band{background:#1f4e79;color:#fff;padding:26px 36px;display:flex;justify-content:space-between;align-items:center}
.logo{font-family:Playfair,serif;font-size:38px;font-weight:700}
.tag{font-size:18px;opacity:.9}
.body{padding:22px 36px;display:grid;grid-template-columns:1fr 1fr;gap:14px 30px;font-size:21px}
.k{font-size:14px;text-transform:uppercase;letter-spacing:.08em;color:#4b6075}
.v{font-weight:600}
.stamp{position:absolute;right:60px;top:330px;transform:rotate(-10deg);border:5px solid #b3261e;color:#b3261e;font-weight:700;font-size:44px;padding:4px 18px;border-radius:8px;opacity:.85}
.foot{position:absolute;bottom:0;left:0;right:0;background:#e8eef4;padding:14px 36px;font-size:17px;display:flex;justify-content:space-between}
</style></head><body><div class="card">
<div class="band"><div class="logo">Hollowbrook Health</div><div class="tag">Individual &amp; Family Plan</div></div>
<div class="stamp">SAMPLE</div>
<div class="body">
<div><div class="k">Plan</div><div class="v">Evergreen Choice Silver PPO</div></div>
<div><div class="k">Coverage</div><div class="v">ACA Marketplace &middot; Colorado</div></div>
<div><div class="k">Member</div><div class="v">SAMPLE MEMBER</div></div>
<div><div class="k">Member ID</div><div class="v">SAMPLE-000000</div></div>
<div><div class="k">Network</div><div class="v">Evergreen PPO</div></div>
<div><div class="k">Copays</div><div class="v">PCP $30 &middot; Specialist $60</div></div>
</div>
<div style="position:absolute;left:36px;top:400px;font-size:15px;color:#4b6075">Fictional sample card for the Ghost Network Hunter demo. Not real coverage.</div>
<div class="foot"><div>Member services: <b>1-303-555-0190</b></div><div>Claims: PO Box 0190, Denver, CO 80201</div></div>
</div></body></html>`;

const ROWS = [
  ["Thornfield, Amelia J.", "PhD", "Psychologist", "1420 Larimer St Ste 300", "Denver, CO 80202", "(303) 555-0111"],
  ["Whitlock, Edgar", "MD", "Psychiatry", "220 E 17th Ave", "Denver, CO 80203", "(303) 555-0112"],
  ["Harker-Lopez, Mina", "LCSW", "Clinical Social Worker", "3001 Federal Blvd", "Denver, CO 80211", "(303) 555-0113"],
  ["Okonkwo, Victor", "LPC", "Professional Counselor", "7800 E Orchard Rd", "Greenwood Village, CO 80111", "(303) 555-0114"],
  ["Prynne-Walsh, Hester", "LCSW", "Clinical Social Worker", "2525 W Alameda Ave", "Denver, CO 80219", "(303) 555-0119"],
  ["Marlowe, Quentin", "LMFT", "Marriage & Family Therapist", "77 Fogg St", "Denver, CO 80205", "(303) 555-0177"],
];

const DIRECTORY = `<!doctype html><html><head><style>${FONT_CSS}
body{margin:0;background:#fff;font-family:Inter,sans-serif;color:#222;width:900px}
header{background:#1f4e79;color:#fff;padding:18px 28px;display:flex;justify-content:space-between;align-items:center}
h1{font-family:Playfair,serif;font-size:28px;margin:0}
.sample{background:#b3261e;color:#fff;font-weight:700;padding:4px 12px;border-radius:4px}
.meta{padding:12px 28px;color:#555;font-size:15px;border-bottom:1px solid #ddd}
.row{padding:16px 28px;border-bottom:1px solid #e5e5e5;display:grid;grid-template-columns:1fr 260px;gap:4px}
.n{font-weight:700;font-size:19px;color:#1f4e79}.s{color:#444}.a{color:#333}.p{text-align:right;font-weight:600}
.badge{font-size:13px;color:#2d6a4f}
</style></head><body>
<header><h1>Hollowbrook Health &middot; Find a Provider</h1><span class="sample">SAMPLE</span></header>
<div class="meta">Evergreen Choice Silver PPO &middot; Behavioral health &middot; Near Denver, CO &middot; 6 results (fictional sample data)</div>
${ROWS.map(([n, c, s, a1, a2, p]) => `<div class="row"><div><div class="n">${n}, ${c}</div><div class="s">${s}</div><div class="a">${a1}, ${a2}</div><div class="badge">&#10003; Accepting new patients</div></div><div class="p">${p}</div></div>`).join("")}
</body></html>`;

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 580 }, deviceScaleFactor: 1 });
  await page.setContent(CARD, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.locator(".card").screenshot({ path: join(here, "sample-card.png") });

  await page.setViewportSize({ width: 900, height: 800 });
  await page.setContent(DIRECTORY, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: join(here, "sample-directory.png"), fullPage: true });
} finally {
  await browser.close();
}
console.log("Wrote sample-card.png and sample-directory.png");
