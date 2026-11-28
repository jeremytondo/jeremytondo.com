import type { Element, ElementContent, Root, Text } from 'hast';

/** Small hast helpers shared by the resume and home page pattern passes. */

export const text = (value: string): Text => ({ type: 'text', value });

const isBlank = (node: ElementContent) => node.type === 'text' && !node.value.trim();

/** Children minus whitespace-only text and comments. */
export const meaningful = (nodes: ElementContent[]) => nodes.filter((n) => !isBlank(n) && n.type !== 'comment');

export const classes = (node: Element): string[] => {
  const value = node.properties?.className;
  if (Array.isArray(value)) return value.map(String);
  return typeof value === 'string' ? (value as string).split(' ') : [];
};
export const hasClass = (node: Element, name: string) => classes(node).includes(name);

export const isElement = (node: ElementContent | undefined, tagName?: string): node is Element =>
  node?.type === 'element' && (!tagName || node.tagName === tagName);

export const allText = (nodes: ElementContent[]): nodes is Text[] => nodes.every((n) => n.type === 'text');

const BLOCK = /^(?:address|article|aside|blockquote|details|div|dl|figure|h[1-6]|hr|ol|p|pre|section|table|ul)$/;

/**
 * A list item's inline content, whitespace included, or null when it holds
 * blocks (a nested list, several paragraphs). Loose lists wrap it in one <p>.
 */
export function inlineContent(item: Element): ElementContent[] | null {
  const kids = meaningful(item.children);
  const inline = kids.length === 1 && isElement(kids[0], 'p') ? kids[0].children : item.children;
  return inline.some((n) => isElement(n) && BLOCK.test(n.tagName)) ? null : inline;
}

/** `(…)` at the very end of a string: `Title (dates)`, `Title (stack)`. */
export const PAREN_END = /\s*\(([^()]+)\)\s*$/;

const YEARS = /\b(\d{4})-(\d{4}|present)\b/g;

/**
 * En dashes in year ranges and curly quotes, in text only (never in URLs or
 * code), so the markdown can stay plain (`2014-present`, `I've`). A `'` that
 * opens a word (after a space or an opening bracket) is a left quote, unless
 * it abbreviates a year (`'90s`); every other `'` is an apostrophe.
 */
export function typography(tree: Root | Element) {
  let previous = ' ';
  const walk = (node: Root | Element) => {
    for (const child of node.children) {
      if (child.type === 'text') {
        child.value = child.value
          .replace(YEARS, '$1–$2')
          .replace(/'/g, (_, offset: number, value: string) => {
            const before = offset > 0 ? value[offset - 1] : previous;
            const opens = /[\s([{“"–—-]/.test(before) && !/^'\d\ds/.test(value.slice(offset));
            return opens ? '‘' : '’';
          });
        if (child.value) previous = child.value.at(-1)!;
      } else if (child.type === 'element' && child.tagName !== 'code' && child.tagName !== 'pre') {
        walk(child);
      }
    }
  };
  walk(tree);
}
