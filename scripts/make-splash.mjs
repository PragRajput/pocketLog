// Draws the app icons from public/icon.svg, and the iPhone launch images from
// public/launch.html, so they all match. Run after changing the logo.
import { readFileSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";

const browser = await chromium.launch().catch(() => chromium.launch({ channel: "chrome" }));

async function draw(html, width, height, deviceScaleFactor = 1, options = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor });
  await page.setContent(html);
  const png = await page.screenshot(options);
  await page.close();
  return png;
}

const svg = readFileSync("public/icon.svg", "utf8");
const icon = (size, art) => draw(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${art}`, size, size, 1, { omitBackground: true });

// Phones cut home-screen icons to their own shape, so these fill the square.
const square = svg.replace(/(<rect [^>]*) rx="\d+"/, "$1");
for (const [file, size] of [["icon-192", 192], ["icon-512", 512], ["apple-touch-icon", 180]]) {
  writeFileSync(`public/${file}.png`, await icon(size, square));
}

// favicon.ico: a small header per size, followed by the PNGs.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => icon(s, svg)));
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
images.forEach((png, i) => {
  const at = 6 + 16 * i;
  header.writeUInt8(sizes[i], at);
  header.writeUInt8(sizes[i], at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(png.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += png.length;
});
writeFileSync("app/favicon.ico", Buffer.concat([header, ...images]));

const layout = readFileSync("app/layout.tsx", "utf8").match(/SPLASH_SIZES = \[([\s\S]*?)\n\];/)[1];
const screens = [...layout.matchAll(/\[(\d+), (\d+), (\d+)\]/g)].map((m) => m.slice(1).map(Number));
const launch = readFileSync("public/launch.html", "utf8")
  .replace(/<script>[\s\S]*<\/script>/, "").replace('<div class="spinner"></div>', "");
for (const [w, h, scale] of screens) writeFileSync(`public/splash/${w}x${h}@${scale}x.png`, await draw(launch, w, h, scale));

await browser.close();
console.log(`Made the app icons and ${screens.length} launch images`);
