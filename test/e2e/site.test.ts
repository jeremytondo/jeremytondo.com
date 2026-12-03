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

  for (const path of ['/', '/resume', '/404.html']) {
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

        // Every internal link resolves in dist/ without a trailing slash (except "/").
        const internalHrefs = await page.locator('a[href^="/"]').evaluateAll((els) =>
          els.map((el) => el.getAttribute('href')!).filter(Boolean),
        );
        for (const href of new Set(internalHrefs)) {
          const pathname = href.split(/[?#]/)[0];
          assert.ok(pathname === '/' || !pathname.endsWith('/'), `trailing-slash internal link ${href} on ${path}`);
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

        // Header contact button opens the native zero-JS popover without scrolling.
        const trigger = page.locator('header.site-header nav button[popovertarget="contact-card"]');
        const popover = page.locator('#contact-card[popover]');
        const waitForAnimations = () =>
          popover.evaluate((el) => Promise.allSettled(el.getAnimations().map((a) => a.finished)));
        assert.equal(await trigger.count(), 1, `missing contact popover trigger on ${path}`);
        assert.equal(await popover.isVisible(), false, `contact popover should start closed on ${path}`);

        const scrollBefore = await page.evaluate(() => window.scrollY);
        await trigger.click();
        await waitForAnimations();
        assert.equal(await popover.isVisible(), true, `contact popover did not open on ${path}`);
        assert.equal(await page.evaluate(() => window.scrollY), scrollBefore, `opening contact popover scrolled ${path}`);
        assert.equal(await popover.locator(`a[href="mailto:${site.email}"]`).count(), 1);
        assert.equal(await popover.locator(`a[href="${site.linkedin}"]`).count(), 1);
        assert.equal(await popover.locator(`a[href="${site.github}"]`).count(), 1);

        const openResults = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
          .analyze();
        assert.deepEqual(
          openResults.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`),
          [],
          `accessibility violations on ${path} with contact popover open`,
        );

        const openBox = await popover.boundingBox();
        assert.ok(openBox, `contact popover had no bounding box on ${path}`);

        await page.keyboard.press('Escape');
        const closing = await popover.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return { open: el.matches(':popover-open'), width: rect.width, height: rect.height };
        });
        assert.equal(closing.open, false, `Escape did not close contact popover on ${path}`);
        assert.ok(
          Math.abs(closing.width - openBox.width) < 1,
          `contact popover width shifted while closing on ${path}: ${closing.width} vs ${openBox.width}`,
        );
        assert.ok(
          Math.abs(closing.height - openBox.height) < 1,
          `contact popover height shifted while closing on ${path}: ${closing.height} vs ${openBox.height}`,
        );
        await waitForAnimations();
        assert.equal(await popover.isVisible(), false, `contact popover stayed visible after Escape on ${path}`);

        // Close button inside the popover also dismisses it.
        await trigger.click();
        await waitForAnimations();
        assert.equal(await popover.isVisible(), true);
        await popover.locator('button[popovertargetaction="hide"]').click();
        assert.equal(
          await popover.evaluate((el) => el.matches(':popover-open')),
          false,
          `close button did not dismiss contact popover on ${path}`,
        );
        await waitForAnimations();
        assert.equal(await popover.isVisible(), false, `contact popover stayed visible after close button on ${path}`);

        // Footer is no longer a #contact jump target.
        assert.equal(await page.locator('footer#contact').count(), 0, `footer should not carry #contact on ${path}`);

        if (path === '/') {
          const section = page.locator('section.contact-cta#contact');
          assert.equal(await section.count(), 1, 'home contact section should carry #contact');
          assert.equal(await section.locator(`a[href="mailto:${site.email}"]`).count() >= 1, true);
          assert.equal(await section.locator(`a[href="${site.linkedin}"]`).count(), 1);
          assert.equal(await section.locator(`a[href="${site.github}"]`).count(), 1);
          assert.equal(await page.locator('footer.site-footer a[href="/resume"]').count(), 0, 'home footer should not link resume');
        }

        if (path === '/resume') {
          assert.equal(await page.locator('header.site-header nav a[href="/"]').count(), 0, 'resume nav should not repeat home');
          assert.equal(await page.locator('footer.site-footer a[href="/"]').count(), 0, 'resume footer should not link home');
        }
      } finally {
        await context.close();
      }
    });
  }

  test('endpoints and resume PDF are generated', async () => {
    const pdfPath = `/resume/${site.resume.pdfFilename}`;

    const sitemap = await (await fetch(`${server.url}/sitemap.xml`)).text();
    for (const loc of ['/', '/resume', pdfPath]) {
      assert.ok(sitemap.includes(`<loc>${new URL(loc, site.url).href}</loc>`), `sitemap missing ${loc}`);
    }

    const llms = await (await fetch(`${server.url}/llms.txt`)).text();
    assert.ok(llms.includes('/resume.md'));
    assert.ok(llms.includes(pdfPath));
    assert.ok(llms.includes(`(${new URL('/resume', site.url).href})`));

    const redirects = readFileSync('dist/_redirects', 'utf8');
    assert.match(redirects, /^\/resume\/\s+\/resume\s+301$/m);

    const headers = readFileSync('dist/_headers', 'utf8');
    assert.ok(headers.includes(`Link: <${new URL('/resume', site.url).href}>; rel="canonical"`));

    const resumeMd = await (await fetch(`${server.url}/resume.md`)).text();
    assert.equal(resumeMd, readFileSync('resume.md', 'utf8'));

    const pdfRes = await fetch(`${server.url}${pdfPath}`);
    assert.equal(pdfRes.status, 200);
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    assert.equal(Buffer.from(pdfBytes.subarray(0, 5)).toString('ascii'), '%PDF-');

    const icoRes = await fetch(`${server.url}/favicon.ico`);
    assert.equal(icoRes.status, 200);
    const icoBytes = new Uint8Array(await icoRes.arrayBuffer());
    assert.deepEqual([...icoBytes.subarray(0, 4)], [0, 0, 1, 0]);

    for (const pngPath of ['/favicon-96x96.png', '/apple-touch-icon.png']) {
      const res = await fetch(`${server.url}${pngPath}`);
      assert.equal(res.status, 200, `missing ${pngPath}`);
      const bytes = new Uint8Array(await res.arrayBuffer());
      assert.deepEqual([...bytes.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47], `invalid PNG ${pngPath}`);
    }
  });
});
