import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, describe, test } from 'node:test';
import AxeBuilder from '@axe-core/playwright';
import { type Browser, chromium } from 'playwright';
import { serveDist } from '../../scripts/serve-dist.ts';
import { site } from '../../src/site.config.ts';

describe('built site smoke & accessibility', () => {
  let server: { url: string; close: () => Promise<void> };
  let browser: Browser;

  before(async () => {
    server = await serveDist('dist');
    browser = await chromium.launch();
  });

  after(async () => {
    await browser?.close();
    await server?.close();
  });

  for (const path of ['/', '/resume/', '/404.html']) {
    test(`${path} loads cleanly and passes WCAG 2.1 AA`, async () => {
      const context = await browser.newContext();
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (err) => errors.push(err.message));
      page.on('console', (msg) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      page.on('requestfailed', (req) => errors.push(`request failed: ${req.url()}`));
      page.on('response', (res) => {
        if (res.status() >= 400) errors.push(`${res.status()} ${res.url()}`);
      });

      try {
        await page.goto(`${server.url}${path}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        assert.deepEqual(errors, [], `runtime/network errors on ${path}`);

        // Skip link targets #main.
        assert.equal(await page.locator('a.skip-link[href="#main"]').count(), 1);
        assert.equal(await page.locator('main#main').count(), 1);

        // Every internal link resolves in dist/.
        const internalHrefs = await page.locator('a[href^="/"]').evaluateAll((els) =>
          els.map((el) => el.getAttribute('href')!).filter(Boolean),
        );
        for (const href of new Set(internalHrefs)) {
          const res = await fetch(`${server.url}${href}`);
          assert.equal(res.status, 200, `broken internal link ${href} on ${path}`);
        }

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        assert.deepEqual(
          results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`),
          [],
          `accessibility violations on ${path}`,
        );
      } finally {
        await context.close();
      }
    });
  }

  test('endpoints and resume PDF are generated', async () => {
    const pdfPath = `/resume/${site.resume.pdfFilename}`;

    const sitemap = await (await fetch(`${server.url}/sitemap.xml`)).text();
    for (const loc of ['/', '/resume/', pdfPath]) {
      assert.ok(sitemap.includes(`<loc>${new URL(loc, site.url).href}</loc>`), `sitemap missing ${loc}`);
    }

    const llms = await (await fetch(`${server.url}/llms.txt`)).text();
    assert.ok(llms.includes('/resume.md'));
    assert.ok(llms.includes(pdfPath));

    const resumeMd = await (await fetch(`${server.url}/resume.md`)).text();
    assert.equal(resumeMd, readFileSync('resume.md', 'utf8'));

    const pdfRes = await fetch(`${server.url}${pdfPath}`);
    assert.equal(pdfRes.status, 200);
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    assert.equal(Buffer.from(pdfBytes.subarray(0, 5)).toString('ascii'), '%PDF-');
  });
});
