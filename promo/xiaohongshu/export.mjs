// 把 slides.html（8 页，1080x1440）和 landscape.html（1920x1080）导出为 PNG / JPG 到 exports/
// 用法：node promo/xiaohongshu/export.mjs
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_PATH || "/var/www/terence-portfolio-v2/node_modules/playwright"
);

const here = path.dirname(fileURLToPath(import.meta.url));
const url = (file, q = "") => pathToFileURL(path.join(here, file)).href + q;

const names = [
  "01-cover",
  "02-pain",
  "03-keyboard",
  "04-mouse",
  "05-devices",
  "06-export",
  "07-leaderboard",
  "08-cta"
];

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
);

async function render(file, query, size, base) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(url(file, query), { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const png = path.join(here, "exports", `${base}.png`);
  const jpg = path.join(here, "exports", `${base}.jpg`);
  await page.screenshot({ path: png });
  await page.screenshot({ path: jpg, type: "jpeg", quality: 90 });
  console.log("exported", base);
  await ctx.close();
}

for (let i = 0; i < names.length; i += 1) {
  await render("slides.html", `?p=${i + 1}`, { width: 1080, height: 1440 }, names[i]);
}
await render("landscape.html", "", { width: 1920, height: 1080 }, "landscape-features");

await browser.close();
