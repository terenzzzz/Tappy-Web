import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require(
  process.env.PLAYWRIGHT_PATH || "/var/www/terence-portfolio-v2/node_modules/playwright"
);

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.resolve(here, "../dist");
const BASE = process.env.BASE_URL || "http://127.0.0.1:4173";

const routes = [
  { path: "/", file: "index.html", ready: ".landing-hero-title" },
  { path: "/guide", file: "guide.html", ready: ".guide-page .guide-title" },
  { path: "/status", file: "status.html", ready: ".status-page .status-headline" }
];

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH }
    : { executablePath: "/home/ubuntu/.cache/ms-playwright/chromium-1243/chrome-linux-arm64/chrome" }
);

const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  colorScheme: "light",
  locale: "zh-CN",
  reducedMotion: "reduce"
});

try {
  for (const route of routes) {
    const page = await context.newPage();
    await page.goto(BASE + route.path, { waitUntil: "networkidle", timeout: 30000 });
    await page.waitForSelector(route.ready, { timeout: 15000 });
    await page.waitForTimeout(400);
    const html = await page.content();
    await writeFile(path.join(dist, route.file), html);
    console.log("prerendered", route.path, "->", route.file);
    await page.close();
  }
} finally {
  await browser.close();
}
