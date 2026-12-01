/**
 * Draws the share card (public/og.png, 1200×630), the home-screen icon
 * (public/apple-touch-icon.png, 180×180), and the raster favicons
 * (public/favicon-96x96.png and multi-size public/favicon.ico) with headless
 * Chromium, in the site's fonts and colors. Run `npm run images` after
 * changing the name or role in src/site.config.ts, or public/favicon.svg, and
 * commit the generated files.
 */
import { readFileSync, writeFileSync } from 'node:fs';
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

const faviconSvg = readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');
const touchIconSvg = faviconSvg
  // Full bleed: iOS rounds the corners itself.
  .replace(/<rect x="\.5"[^>]*\/>/, '<rect width="32" height="32" fill="#0e0f11"/>');

/** Pack one or more square PNG buffers into a standard multi-resolution .ico file. */
function encodeIco(frames: { size: number; png: Buffer }[]): Buffer {
  const headerSize = 6;
  const entrySize = 16;
  const header = Buffer.alloc(headerSize + entrySize * frames.length);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: 1 = ICO
  header.writeUInt16LE(frames.length, 4);

  let offset = header.length;
  for (let i = 0; i < frames.length; i++) {
    const { size, png } = frames[i];
    const base = headerSize + i * entrySize;
    header.writeUInt8(size === 256 ? 0 : size, base);
    header.writeUInt8(size === 256 ? 0 : size, base + 1);
    header.writeUInt8(0, base + 2); // color palette count
    header.writeUInt8(0, base + 3); // reserved
    header.writeUInt16LE(1, base + 4); // color planes
    header.writeUInt16LE(32, base + 6); // bits per pixel
    header.writeUInt32LE(png.length, base + 8);
    header.writeUInt32LE(offset, base + 12);
    offset += png.length;
  }

  return Buffer.concat([header, ...frames.map((f) => f.png)]);
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(card);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'public/og.png' });

  const renderSvg = async (svg: string, size: number, transparent: boolean) => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    return page.screenshot({ omitBackground: transparent });
  };

  writeFileSync('public/apple-touch-icon.png', await renderSvg(touchIconSvg, 180, false));
  writeFileSync('public/favicon-96x96.png', await renderSvg(faviconSvg, 96, true));

  const icoFrames = [];
  for (const size of [16, 32, 48]) {
    icoFrames.push({ size, png: await renderSvg(faviconSvg, size, true) });
  }
  writeFileSync('public/favicon.ico', encodeIco(icoFrames));

  console.log('Wrote public/og.png, public/apple-touch-icon.png, public/favicon-96x96.png, and public/favicon.ico');
} finally {
  await browser.close();
}
