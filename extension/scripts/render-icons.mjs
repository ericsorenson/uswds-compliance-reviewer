// Renders assets/icon.svg (48 and 128 px) and assets/icon-small.svg (16 and 32 px) to
// public/icon/<size>.png, which WXT picks up as the extension icons. Rerun after editing the SVGs.
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const sizes = { 16: 'icon-small.svg', 32: 'icon-small.svg', 48: 'icon.svg', 128: 'icon.svg' };
mkdirSync(new URL('../public/icon/', import.meta.url), { recursive: true });

const browser = await chromium.launch();
for (const [size, file] of Object.entries(sizes)) {
  const svg = readFileSync(new URL(`../assets/${file}`, import.meta.url), 'utf8');
  const page = await browser.newPage({ viewport: { width: Number(size), height: Number(size) } });
  await page.setContent(
    `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
  );
  await page.screenshot({
    path: new URL(`../public/icon/${size}.png`, import.meta.url).pathname,
    omitBackground: true,
  });
  await page.close();
}
await browser.close();
console.log(`Rendered ${Object.keys(sizes).join(', ')} px icons to public/icon/`);
