import type { Element, ElementContent, Root } from 'hast';
import { toString } from 'hast-util-to-string';
import { allText, classes, hasClass, inlineContent, isElement, meaningful, PAREN_END, text, typography } from './hast.ts';

/**
 * Resume-specific touches on top of rehype-sectionize. Each one matches a
 * pattern that already exists in plain markdown and splits it into elements
 * the CSS can place. Anything that doesn't match is left as it was: these
 * transforms never throw and never drop content.
 *
 * - Masthead: first bold-only paragraph → tagline; a `a | b | c` paragraph →
 *   contact list (emails and URLs become links); remaining paragraphs →
 *   summary, then an optional download link.
 * - Headings ending in `(…)` → `<header>` with the title and a dates element;
 *   an `Org - Role` title splits into org, en-dash separator, and role spans.
 * - Timeline items `**Org** - Role; Role (dates)` → org / roles / dates.
 * - Bold-only paragraphs elsewhere → role labels; `**Role** (dates)` → a role
 *   label with its own dates.
 * - `pageBreak` → a print-only head where page 2 starts: a running head, plus
 *   a "continued" entry head when the break falls inside an entry.
 * - Typography: year ranges get an en dash, apostrophes curl.
 */
export interface PageBreak {
  /** Layout (from rehype-sectionize) of the section the break falls in. */
  layout: string;
  /** Which entry (sub-section) of it, counting from 0. */
  entry: number;
  /** Which role label of that entry starts the page; 0 breaks before the entry itself. */
  role: number;
}

export interface ResumeOptions {
  /** Where the printed resume moves on to page 2. Positional, like layouts. */
  pageBreak?: PageBreak;
  /** Pages in the printed resume, for the running head on the last one ("2 / 2"). */
  pages?: number;
  /** A link placed after the summary, e.g. to the PDF. */
  download?: { href: string; label: string };
}

const el = (
  tagName: string,
  className: string | string[] | null,
  children: ElementContent[] = [],
  properties: Element['properties'] = {},
): Element => ({
  type: 'element',
  tagName,
  properties: className ? { ...properties, className: Array.isArray(className) ? className : [className] } : properties,
  children,
});

const addClass = (node: Element, name: string) => {
  node.properties = { ...node.properties, className: [...classes(node), name] };
};

/** A paragraph whose only content is one <strong>. */
const boldOnly = (node: ElementContent): Element | null => {
  if (!isElement(node, 'p')) return null;
  const kids = meaningful(node.children);
  return kids.length === 1 && isElement(kids[0], 'strong') ? kids[0] : null;
};

/** ` - Role; Role (dates)` after the bold org name. */
const TIMELINE_REST = /^\s*[-–—:]\s*(.*?)\s*(?:\(([^()]+)\))?\s*$/;

const EMAIL = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
/**
 * A lowercase host with a letters-only TLD, plus an optional path. Lowercase
 * only, so words like `Node.js` or `St.Louis` stay text.
 */
const DOMAIN = /^(?:https?:\/\/)?(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?$/;

/** A contact line part: an email or a bare URL becomes a link, anything else stays text. */
function contactPart(part: string): Element {
  if (EMAIL.test(part)) return el('a', null, [text(part)], { href: `mailto:${part}` });
  if (DOMAIN.test(part)) {
    const href = /^https?:\/\//.test(part) ? part : `https://${part}`;
    return el('a', null, [text(part.replace(/^https?:\/\/(?:www\.)?/, ''))], { href });
  }
  return el('span', null, [text(part)]);
}

/** Download icon, drawn in the link's text color. */
const downloadIcon = (): Element =>
  el(
    'svg',
    null,
    [
      el('path', null, [], { d: 'M12 4v12' }),
      el('path', null, [], { d: 'M6 11l6 6 6-6' }),
      el('path', null, [], { d: 'M5 20h14' }),
    ],
    {
      ariaHidden: 'true',
      width: '16',
      height: '16',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      strokeWidth: '2',
      strokeLinecap: 'round',
      strokeLinejoin: 'round',
    },
  );

function masthead(section: Element, download?: ResumeOptions['download']): string | null {
  const heading = section.children.find((n) => isElement(n, 'h1'));
  if (!heading) return null;

  // Only paragraphs between the h1 and the first nested section are intro.
  const firstSection = section.children.findIndex((n) => isElement(n, 'section'));
  const intro = section.children.slice(0, firstSection === -1 ? undefined : firstSection);
  const sections = firstSection === -1 ? [] : section.children.slice(firstSection);

  let tagline: Element | null = null;
  let contact: Element | null = null;
  const rest: ElementContent[] = [];

  for (const node of intro) {
    if (node === heading) continue;
    const strong = boldOnly(node);
    if (!tagline && !contact && strong) {
      tagline = el('p', 'masthead__tagline', strong.children);
      continue;
    }
    if (!contact && isElement(node, 'p')) {
      const kids = meaningful(node.children);
      const value = allText(kids) ? kids.map((k) => k.value).join('') : '';
      if (value.includes('|')) {
        const parts = value.split('|').map((s) => s.trim()).filter(Boolean);
        contact = el('p', 'masthead__contact', parts.map(contactPart));
        continue;
      }
    }
    if (isElement(node, 'p')) addClass(node, 'masthead__summary');
    rest.push(node);
  }

  const identity = el('div', 'masthead__identity', tagline ? [heading, tagline] : [heading]);
  const head = el('header', 'masthead__head', contact ? [identity, contact] : [identity]);
  const actions = download
    ? [
        el('p', 'masthead__actions', [
          // Opens in a new tab, in the browser's PDF viewer (which has its own save button),
          // rather than forcing a download.
          el(
            'a',
            'download',
            [downloadIcon(), text(download.label), el('span', 'visually-hidden', [text(' (opens in a new tab)')])],
            {
              href: download.href,
              target: '_blank',
              rel: ['noopener'],
            },
          ),
        ]),
      ]
    : [];
  section.children = [el('div', 'masthead__intro', [head, ...rest, ...actions]), ...sections];

  const email = contact?.children.find((n) => isElement(n, 'a') && String(n.properties?.href).startsWith('mailto:'));
  return email ? toString(email) : null;
}

/** `Org - Role` inside a dated heading (spaces around the dash keep hyphenated words intact). */
const HEADING_ROLE = /^(.+?)\s+[-–—]\s+(.+)$/;

function headingWithDates(parent: Element) {
  parent.children = parent.children.map((node) => {
    if (!isElement(node) || !/^h[2-6]$/.test(node.tagName)) return node;
    const kids = meaningful(node.children);
    if (!allText(kids)) return node;
    const value = kids.map((k) => k.value).join('');
    const match = PAREN_END.exec(value);
    const title = match ? value.slice(0, match.index).trim() : '';
    if (!match || !title) return node;
    const split = HEADING_ROLE.exec(title);
    node.children = split
      ? [
          el('span', 'entry-head__org', [text(split[1].trim())]),
          text(' '),
          el('span', 'entry-head__sep', [text('–')], { ariaHidden: 'true' }),
          text(' '),
          el('span', 'entry-head__role', [text(split[2].trim())]),
        ]
      : [text(title)];
    return el('header', 'entry-head', [node, el('span', 'dates', [text(match[1].trim())])]);
  });
}

function timeline(section: Element) {
  for (const list of section.children) {
    if (!isElement(list, 'ul') && !isElement(list, 'ol')) continue;
    addClass(list, 'timeline');
    for (const item of list.children) {
      if (!isElement(item, 'li')) continue;
      const [org, ...rest] = meaningful(inlineContent(item) ?? []);
      const match = isElement(org, 'strong') && allText(rest)
        ? TIMELINE_REST.exec(rest.map((r) => r.value).join(''))
        : null;
      if (!match || !isElement(org)) {
        addClass(item, 'timeline__plain');
        continue;
      }

      const roles = match[1].split(/\s*;\s*/).filter(Boolean);
      item.children = [
        el('strong', 'timeline__org', org.children),
        el('span', 'timeline__roles', roles.map((role) => el('span', 'timeline__role', [text(role)]))),
        el('span', ['dates', 'timeline__dates'], match[2] ? [text(match[2])] : []),
      ];
    }
  }
}

/** A paragraph that is one <strong> plus `(dates)`: `**Role** (2019-present)`. */
function boldWithDates(node: ElementContent): { strong: Element; dates: string } | null {
  if (!isElement(node, 'p')) return null;
  const [strong, ...rest] = meaningful(node.children);
  if (!isElement(strong, 'strong') || !rest.length || !allText(rest)) return null;
  const match = /^\s*\(([^()]+)\)\s*$/.exec(rest.map((r) => r.value).join(''));
  return match ? { strong, dates: match[1].trim() } : null;
}

function roleLabels(parent: Element) {
  parent.children = parent.children.map((node) => {
    const strong = boldOnly(node);
    if (strong) return el('p', 'role', strong.children);
    const dated = boldWithDates(node);
    if (!dated) return node;
    return el('p', ['role', 'role--dated'], [
      el('span', 'role__title', dated.strong.children),
      el('span', 'dates', [text(dated.dates)]),
    ]);
  });
}

/** The print-only block that opens page 2. */
function pageHead(name: string, email: string | null, pages: number, continued: Element | null): Element {
  const meta = [email, `2 / ${pages}`].filter(Boolean).join('   ·   ');
  const running = el('div', 'running-head', [
    el('span', 'running-head__name', [text(name)]),
    el('span', 'running-head__meta', [text(meta)]),
  ]);
  return el('div', 'page-head', continued ? [running, continued] : [running], { ariaHidden: 'true' });
}

/** `Google` + `continued` + dates, copied from an entry's head, for the top of page 2. */
function continuedHead(entry: Element): Element | null {
  const head = entry.children.find((n) => isElement(n, 'header') && hasClass(n, 'entry-head'));
  const heading = entry.children.find((n) => isElement(n) && /^h[2-6]$/.test(n.tagName));
  const source = isElement(head) ? head : isElement(heading) ? heading : null;
  if (!source) return null;
  const title = isElement(head) ? head.children.find((n) => isElement(n) && /^h[2-6]$/.test(n.tagName)) : heading;
  const dates = isElement(head) ? head.children.find((n) => isElement(n) && hasClass(n, 'dates')) : undefined;
  return el('div', ['entry-head', 'entry-head--continued'], [
    el('span', 'entry-head__title', [
      el('span', 'entry-head__name', [text(toString(title as Element))]),
      el('span', 'entry-head__continued', [text('continued')]),
    ]),
    ...(dates ? [el('span', 'dates', [text(toString(dates as Element))])] : []),
  ]);
}

function insertPageBreak(section: Element, at: PageBreak, pages: number, name: string, email: string | null) {
  const entries = section.children.filter((n): n is Element => isElement(n, 'section'));
  const entry = entries[at.entry];
  if (!entry) return;
  const roles = entry.children.filter((n) => isElement(n, 'p') && hasClass(n, 'role'));
  if (at.role > 0 && roles[at.role]) {
    const index = entry.children.indexOf(roles[at.role]);
    entry.children.splice(index, 0, pageHead(name, email, pages, continuedHead(entry)));
  } else {
    section.children.splice(section.children.indexOf(entry), 0, pageHead(name, email, pages, null));
  }
}

export default function rehypeResume(options: ResumeOptions = {}) {
  const { pageBreak, pages = 2, download } = options;

  return (tree: Root) => {
    let name = '';
    let email: string | null = null;

    const visit = (section: Element) => {
      if (hasClass(section, 'section--masthead')) {
        name = toString(section.children.find((n) => isElement(n, 'h1')) ?? el('span', null));
        email = masthead(section, download);
      } else {
        roleLabels(section);
      }
      if (hasClass(section, 'section--timeline')) timeline(section);
      headingWithDates(section);

      for (const child of section.children) {
        if (isElement(child, 'section')) visit(child);
      }

      if (pageBreak && hasClass(section, `section--${pageBreak.layout}`)) {
        insertPageBreak(section, pageBreak, pages, name, email);
      }
    };

    for (const node of tree.children) {
      if (node.type === 'element' && node.tagName === 'section') visit(node);
    }
    typography(tree);
  };
}
