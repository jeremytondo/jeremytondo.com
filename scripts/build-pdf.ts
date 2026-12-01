/**
 * Post-build step: print dist/resume/index.html to dist/resume/<pdfFilename>
 * with headless Chromium, so the PDF always matches the HTML. Chromium's PDF
 * output keeps text as real (selectable, ATS-readable) text.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { type Browser, chromium } from 'playwright';
import { site } from '../src/site.config.ts';
import { serveDist } from './serve-dist.ts';

const DIST = resolve('dist');
const OUT = join(DIST, 'resume', site.resume.pdfFilename);
const EXPECTED_PAGES = site.resume.pages;

/**
 * Chromium writes only the page's <title> into the PDF. Add author and
 * subject too: applicant tracking systems and file previews show them.
 * Everything else, including the tags that make the PDF accessible, is kept.
 * Returns the page count.
 */
async function addMetadata(file: string): Promise<number> {
  const pdf = await PDFDocument.load(readFileSync(file), { updateMetadata: false });
  pdf.setAuthor(site.name);
  pdf.setSubject(site.resume.description);
  writeFileSync(file, await pdf.save());
  return pdf.getPageCount();
}

const server = await serveDist(DIST);
let browser: Browser | undefined;
try {
  browser = await chromium.launch();
  const page = await browser.newPage();
  const failed: string[] = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  page.on('response', (r) => {
    if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`);
  });

  await page.goto(`${server.url}/resume/`, { waitUntil: 'networkidle' });
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => document.fonts.ready);
  if (failed.length) throw new Error(`Resources failed to load:\n${failed.join('\n')}`);

  await page.pdf({
    path: OUT,
    format: 'Letter',
    printBackground: true,
    preferCSSPageSize: true,
    tagged: true,
  });
  const pages = await addMetadata(OUT);
  console.log(`PDF written: ${OUT} (${pages} pages)`);
  if (pages !== EXPECTED_PAGES) {
    // Fail the build (and CI) rather than publish a resume that doesn't fit the design.
    console.error(
      `✖ Resume PDF is ${pages} pages; it must be ${EXPECTED_PAGES}. Trim resume.md, or move resume.pageBreak in src/site.config.ts.`,
    );
    process.exitCode = 1;
  }
} finally {
  await browser?.close();
  await server.close();
}
