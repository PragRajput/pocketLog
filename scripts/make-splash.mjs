// Draws the iPhone launch images from public/launch.html, so the two match.
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const layout = readFileSync("app/layout.tsx", "utf8").match(/SPLASH_SIZES = \[([\s\S]*?)\n\];/)[1];
const sizes = [...layout.matchAll(/\[(\d+), (\d+), (\d+)\]/g)].map((m) => m.slice(1).map(Number));
const html = readFileSync("public/launch.html", "utf8")
  .replace(/<script>[\s\S]*<\/script>/, "").replace('<div class="spinner"></div>', "");

const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));
for (const [width, height, deviceScaleFactor] of sizes) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.setContent(html);
  await page.screenshot({ path: `public/splash/${width}x${height}@${deviceScaleFactor}x.png` });
  await page.close();
}
await browser.close();
console.log(`Made ${sizes.length} launch images`);
