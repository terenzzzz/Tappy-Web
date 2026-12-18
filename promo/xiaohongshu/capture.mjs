// 从落地页（使用内置演示数据，无需后端）截取宣传图素材到 assets/ui-*.png
// 用法：先 `npm run dev -- --port 5199`，再 `node promo/xiaohongshu/capture.mjs`
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
// 本仓库没有安装 playwright，借用同机其它项目里的
const { chromium } = require(
  process.env.PLAYWRIGHT_PATH || "/var/www/terence-portfolio-v2/node_modules/playwright"
);

const here = path.dirname(fileURLToPath(import.meta.url));
const out = (name) => path.join(here, "assets", name);
const BASE = process.env.BASE_URL || "http://127.0.0.1:5199";

const browser = await chromium.launch(
  process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
);
const ctx = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 3,
  colorScheme: "light",
  locale: "zh-CN",
  reducedMotion: "reduce"
});
const page = await ctx.newPage();
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.waitForTimeout(1200);

async function shot(locator, name) {
  await locator.scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await locator.screenshot({ path: out(name) });
  console.log("saved", name);
}

// 1) 首屏：仪表盘预览 + 鼠标小卡片
{
  // 鼠标小卡片会探出面板之外，所以按外扩区域裁剪，并把背景去掉（透明 PNG）
  const stage = page.locator(".landing-banner-stage");
  await stage.scrollIntoViewIfNeeded();
  await page.addStyleTag({
    content: "html,body,.landing,.app,.landing-hero{background:transparent!important}.landing-banner-glow{display:none!important}"
  });
  await page.waitForTimeout(500);
  const box = await stage.boundingBox();
  await page.screenshot({
    path: out("ui-hero.png"),
    omitBackground: true,
    clip: { x: box.x - 24, y: box.y - 24, width: box.width + 24 + 90, height: box.height + 24 + 60 }
  });
  console.log("saved ui-hero.png");
}

// 2) 功能区：逐个标签页截取预览块
async function tab(label) {
  await page.getByRole("button", { name: label, exact: true }).click();
  await page.waitForTimeout(700);
}
const previews = () => page.locator(".landing-feature-preview");

await tab("键盘");
await page.getByRole("button", { name: "macOS", exact: true }).click();
await shot(previews().nth(0), "ui-heatmap.png");
await shot(previews().nth(1), "ui-toplist.png");
await shot(previews().nth(2), "ui-combos.png");
await shot(previews().nth(3), "ui-trend.png");

await tab("鼠标");
await shot(previews().nth(0), "ui-mouse-heatmap.png");
await shot(previews().nth(1), "ui-mouse-stats.png");
await shot(previews().nth(2), "ui-mouse-trend.png");

await tab("数据与排行");
await shot(previews().nth(0), "ui-devices.png");
await shot(previews().nth(1), "ui-filter.png");
await shot(previews().nth(2), "ui-export.png");

// 综合报告示例弹窗 → 导出报告宣传主图
await page.getByRole("button", { name: "查看综合报告示例" }).click();
await page.waitForSelector(".landing-export-dialog-image");
await page.waitForFunction(() => {
  const img = document.querySelector(".landing-export-dialog-image");
  return Boolean(img && img.complete && img.naturalWidth > 0);
});
await page.waitForTimeout(300);
await shot(page.locator(".landing-export-dialog-image"), "ui-export-report.png");
await page.getByRole("button", { name: "关闭" }).click();
await page.waitForTimeout(300);

// 排行榜卡片底部的“查看排行榜 →”链接是站内跳转，宣传图里不需要
await page.addStyleTag({ content: ".landing-lb-link{display:none!important}" });
await shot(previews().nth(3), "ui-leaderboard.png");
// 鼠标榜 · 7 天
const lb = previews().nth(3);
await lb.getByRole("button", { name: "鼠标", exact: true }).click();
await lb.getByRole("button", { name: "7 天", exact: true }).click();
await page.waitForTimeout(500);
await shot(lb, "ui-leaderboard-mouse.png");

await browser.close();
