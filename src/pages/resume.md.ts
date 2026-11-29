import markdown from '../../resume.md?raw';

/**
 * /resume.md: resume.md exactly as written, for AI tools (linked from
 * /llms.txt and from the resume page's <head>). public/_headers marks
 * /resume/ as its canonical page, so search engines don't index it twice.
 */
export function GET() {
  return new Response(markdown, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });
}
