/**
 * Post-build step: print dist/resume/index.html to dist/resume/<pdfFilename>
 * with headless Chromium, so the PDF always matches the HTML. Chromium's PDF
 * output keeps text as real (selectable, ATS-readable) text.
 */
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { chromium } from 'playwright';
import { site } from '../src/site.config.ts';

const DIST = resolve('dist');
const OUT = join(DIST, 'resume', site.resume.pdfFilename);
const EXPECTED_PAGES = site.resume.pages;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function resolveFile(urlPath) {
  const path = normalize(join(DIST, decodeURIComponent(urlPath.split('?')[0])));
  if (path !== DIST && !path.startsWith(DIST + sep)) return null;
  if (existsSync(path) && statSync(path).isDirectory()) return join(path, 'index.html');
  return path;
}

const server = createServer((req, res) => {
  const file = resolveFile(req.url ?? '/');
  if (!file || !existsSync(file)) {
    res.writeHead(404).end('Not found');
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
});

/**
 * Chromium writes only the page's <title> into the PDF. Add author and
 * subject too: applicant tracking systems and file previews show them.
 * Everything else, including the tags that make the PDF accessible, is kept.
 * Returns the page count.
 */
async function addMetadata(file) {
  const pdf = await PDFDocument.load(readFileSync(file), { updateMetadata: false });
  pdf.setAuthor(site.name);
  pdf.setSubject(site.resume.description);
  writeFileSync(file, await pdf.save());
  return pdf.getPageCount();
}

await new Promise((done) => server.listen(0, '127.0.0.1', done));
const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());

const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const failed = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  page.on('response', (r) => r.status() >= 400 && failed.push(`${r.status()} ${r.url()}`));

  await page.goto(`http://127.0.0.1:${port}/resume/`, { waitUntil: 'networkidle' });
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
  await browser.close();
  server.close();
}
