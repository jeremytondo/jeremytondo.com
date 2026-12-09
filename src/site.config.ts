/**
 * Site-level settings. Everything about presentation lives here or in
 * templates/CSS — never in resume.md or home.md, which stay plain markdown.
 */
export const site = {
  url: 'https://jeremytondo.com',
  name: 'Jeremy Margaritondo',
  /** Used for the share card and its alt text. */
  role: 'Creative technologist, maker, and engineering leader',
  linkedin: 'https://www.linkedin.com/in/jeremytondo/',
  github: 'https://github.com/jeremytondo',
  email: 'hi.jeremytondo@gmail.com',

  /**
   * Structured data (schema.org Person) emitted as JSON-LD on every indexed
   * page, so search engines and AI tools can tell who the site is about.
   * Invisible on the page. Location is left out on purpose (open to
   * relocating). Keep in step with resume.md when the job changes —
   * test/site.test.ts checks these names still appear there.
   */
  person: {
    jobTitle: 'Senior Staff UX Engineering Manager',
    worksFor: { name: 'Google', url: 'https://about.google' },
    alumniOf: 'Michigan State University',
    knowsAbout: [
      'UX engineering',
      'Design engineering',
      'Engineering management',
      'Technical leadership',
      'Front-end development',
      'Creative technology',
      'Prototyping',
      'Interactive experiences',
      'Design systems',
      'Web accessibility',
      'AI-assisted software development',
      'Agentic coding',
    ],
  },

  home: {
    title: 'Jeremy Margaritondo | Creative Technologist, Maker & Engineering Leader',
    description:
      'Creative technologist, maker, and engineering leader. 25+ years turning ambitious ideas into products and experiences used by more than a billion people.',
    /** Same idea as `resume.sectionLayouts`, for home.md. */
    sectionLayouts: {
      1: ['hero'],
      2: ['work', 'now', 'contact'],
    } as Record<number, string[]>,
  },

  resume: {
    title: 'Resume | Jeremy Margaritondo',
    description:
      'Creative technologist, maker, and engineering leader: 25+ years building teams, platforms, and interactive experiences, most recently as Senior Staff UX Engineering Manager at Google.',
    // Published at /resume/<pdfFilename>. This URL is shared externally — never rename it.
    pdfFilename: 'jeremytondo-resume.pdf',
    /**
     * Where the printed resume moves on to page 2, by position: before the
     * second entry (index 1) in the experience section, so page 2 opens with
     * the running head and the earlier Google role. Move this if resume.md
     * grows or shrinks enough to shift the break.
     */
    pageBreak: { layout: 'experience', entry: 1, role: 0 },
    /** The PDF must come out at exactly this many pages, or the build fails. */
    pages: 2,
    /**
     * How each heading-level section is laid out, by position (not by text), so
     * rewording a heading never breaks styling. Index 0 is the first heading of
     * that level in resume.md. Sections past the end of a list use the default
     * layout.
     */
    sectionLayouts: {
      1: ['masthead'],
      // What I do, What I've accomplished, Where else I've been, Side projects, Education.
      2: ['skills', 'experience', 'timeline', 'projects', 'timeline'],
    } as Record<number, string[]>,
  },
} as const;

export interface ContactChannel {
  key: string;
  label: string;
  value: string;
  href: string;
  external?: boolean;
}

const urlHandle = (url: string) => new URL(url).pathname.replace(/^\/|\/$/g, '');

/**
 * Shared contact channels used across the header popover, home contact
 * section, and footer. Derived from `site` so URLs stay in one place.
 */
export const contactChannels: readonly ContactChannel[] = [
  {
    key: 'email',
    label: site.email,
    value: site.email,
    href: `mailto:${site.email}`,
  },
  {
    key: 'linkedin',
    label: 'linkedin',
    value: urlHandle(site.linkedin),
    href: site.linkedin,
    external: true,
  },
  {
    key: 'github',
    label: 'github',
    value: urlHandle(site.github),
    href: site.github,
    external: true,
  },
];
