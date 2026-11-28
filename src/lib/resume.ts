import rehypeStringify from 'rehype-stringify';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { unified } from 'unified';
import rehypeResume, { type ResumeOptions } from './rehype-resume.ts';
import rehypeSectionize from './rehype-sectionize.ts';

export interface RenderOptions extends ResumeOptions {
  layouts: Record<number, readonly string[]>;
}

/** resume.md → HTML, with sections and layout hooks for resume.css. */
export async function renderResume(markdown: string, options: RenderOptions): Promise<string> {
  const file = await unified()
    .use(remarkParse)
    .use(remarkRehype)
    .use(rehypeSectionize, { layouts: options.layouts })
    .use(rehypeResume, { pageBreak: options.pageBreak, pages: options.pages, download: options.download })
    .use(rehypeStringify)
    .process(markdown);
  return String(file);
}
