import { site } from '../site.config';

/**
 * /sitemap.xml: every public page, plus the resume PDF so search engines can
 * index it too. The 404 page is left out. Add new pages here.
 */
const paths = ['/', '/resume/', `/resume/${site.resume.pdfFilename}`];

export function GET() {
  const urls = paths.map((path) => `  <url><loc>${new URL(path, site.url).href}</loc></url>`).join('\n');
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
