/**
 * Draws the share card (public/og.png, 1200×630) and the home-screen icon
 * (public/apple-touch-icon.png, 180×180) with headless Chromium, in the site's
 * fonts and colors. Run `npm run images` after changing the name or role in
 * src/site.config.ts, or public/favicon.svg, and commit the PNGs.
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright';
import { site } from '../src/site.config.ts';

const font = (path: string) =>
  `data:font/woff2;base64,${readFileSync(new URL(`../node_modules/${path}`, import.meta.url)).toString('base64')}`;
const sans = font('@fontsource-variable/geist/files/geist-latin-wght-normal.woff2');
const mono = font('@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2');
const host = new URL(site.url).host;
const escape = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const card = `<!doctype html>
<style>
  @font-face { font-family: Geist; src: url(${sans}); font-weight: 100 900; }
  @font-face { font-family: 'Geist Mono'; src: url(${mono}); font-weight: 100 900; }
  html, body { margin: 0; }
  body {
    width: 1200px; height: 630px; box-sizing: border-box; padding: 72px 80px;
    display: flex; flex-direction: column; justify-content: space-between;
    background: #0e0f11; color: #e8e6e1; font-family: Geist;
  }
  .mono { font-family: 'Geist Mono'; font-size: 26px; color: #8e9197; }
  .accent { color: #8ab4ff; }
  h1 { margin: 24px 0 0; font-size: 104px; font-weight: 500; line-height: 1; letter-spacing: -0.04em; }
  p.role { margin: 28px 0 0; font-size: 40px; letter-spacing: -0.02em; color: #a9acb2; }
  .caret { display: inline-block; width: 0.4em; height: 1em; margin-left: 0.12em; vertical-align: -0.14em; background: #8ab4ff; }
</style>
<div class="mono">~/<span style="color:#e8e6e1">jeremytondo</span></div>
<div>
  <div class="mono"><span class="accent">$</span> whoami</div>
  <h1>${escape(site.name)}</h1>
  <p class="role">${escape(site.role)}.<span class="caret"></span></p>
</div>
<div class="mono">${escape(host)}</div>`;

const icon = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8')
  // Full bleed: iOS rounds the corners itself.
  .replace(/<rect x="\.5"[^>]*\/>/, '<rect width="32" height="32" fill="#0e0f11"/>');

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(card);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'public/og.png' });

  await page.setViewportSize({ width: 180, height: 180 });
  await page.setContent(`<style>html,body{margin:0}svg{display:block;width:180px;height:180px}</style>${icon}`);
  await page.screenshot({ path: 'public/apple-touch-icon.png' });
  console.log('Wrote public/og.png and public/apple-touch-icon.png');
} finally {
  await browser.close();
}
