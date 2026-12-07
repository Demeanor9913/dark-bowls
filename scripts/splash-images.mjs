// Draws the iPhone launch images in public/splash/ from the splash in
// index.html, and prints the <link> tags that go in its <head>.
// Run after changing the splash: node scripts/splash-images.mjs
// Needs Playwright with Chromium (a global install is found through NODE_PATH).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');

// Portrait CSS size and pixel ratio of each iPhone screen shape.
const SCREENS = [
  [440, 956, 3], // 16 Pro Max, 17 Pro Max
  [420, 912, 3], // Air
  [402, 874, 3], // 16 Pro, 17, 17 Pro
  [430, 932, 3], // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  [393, 852, 3], // 14 Pro, 15, 15 Pro, 16
  [428, 926, 3], // 12 Pro Max, 13 Pro Max, 14 Plus
  [390, 844, 3], // 12, 13, 14, 16e
  [375, 812, 3], // X, XS, 11 Pro, 12 mini, 13 mini
  [414, 896, 3], // XS Max, 11 Pro Max
  [414, 896, 2], // XR, 11
  [375, 667, 2], // SE, 8
];

const index = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const style = /<style>([\s\S]*?)<\/style>/.exec(index)[1];
const splash = /<div id="splash"[\s\S]*?<\/div>/.exec(index)[0];
const page = `<!doctype html><html><head><style>${style}
  #splash .splash-flame { animation: none; }</style></head><body>${splash}</body></html>`;

const browser = await chromium.launch();
const tags = [];
for (const [w, h, dpr] of SCREENS) {
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const tab = await context.newPage();
  await tab.setContent(page);
  const name = `iphone-${w}x${h}@${dpr}x.png`;
  writeFileSync(new URL(`../public/splash/${name}`, import.meta.url), await tab.screenshot());
  await context.close();
  tags.push(
    `<link rel="apple-touch-startup-image" href="/splash/${name}" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${dpr}) and (orientation: portrait)" />`,
  );
}
await browser.close();
console.log(tags.join('\n'));
