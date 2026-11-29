import { site } from '../site.config';

/**
 * /llms.txt (https://llmstxt.org): a plain-text map of the site for AI tools,
 * pointing at the resume as Markdown (/resume.md) so they don't have to parse
 * the HTML. Built from site.config.ts, so it stays in step with the pages.
 */
export function GET() {
  const url = (path: string) => new URL(path, site.url).href;
  const { person } = site;
  const text = `# ${site.name}

> ${site.home.description}

${site.name} is a ${person.jobTitle} at ${person.worksFor.name}.

## Resume

- [Resume (Markdown)](${url('/resume.md')}): the full resume as plain Markdown
- [Resume (PDF)](${url(`/resume/${site.resume.pdfFilename}`)}): the same resume as a two-page PDF
- [Resume (web)](${url('/resume/')})

## Site

- [Home](${url('/')}): selected work and current projects

## Contact

- [Email](mailto:${site.email})
- [LinkedIn](${site.linkedin})
- [GitHub](${site.github})
`;
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
