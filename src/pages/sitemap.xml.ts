import { lastModified } from '../lib/last-modified.ts';
import { site } from '../site.config';

/**
 * /sitemap.xml: every public page, plus the resume PDF so search engines can
 * index it too. The 404 page is left out, and so are /llms.txt and
 * /resume.md, which are for AI tools. Add new pages here.
 *
 * <lastmod> is the last commit to the page's content file, so it moves only
 * when the words do, not on every deploy (search engines ignore lastmod that
 * changes without the page changing).
 */
const pages = [
  { path: '/', content: ['home.md'] },
  { path: '/resume/', content: ['resume.md'] },
  { path: `/resume/${site.resume.pdfFilename}`, content: ['resume.md'] },
];

export function GET() {
  const urls = pages
    .map(({ path, content }) => {
      const loc = `<loc>${new URL(path, site.url).href}</loc>`;
      const date = lastModified(content);
      return `  <url>${loc}${date ? `<lastmod>${date}</lastmod>` : ''}</url>`;
    })
    .join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
