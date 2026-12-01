import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { renderResume } from '../src/lib/resume.ts';
import { site } from '../src/site.config.ts';

const { sectionLayouts: layouts, pageBreak, pages } = site.resume;
const render = (md: string) => renderResume(md, { layouts, pageBreak, pages, download: { href: '/r.pdf', label: 'Download PDF' } });

test('real resume.md renders every layout hook', async () => {
  const html = await render(readFileSync('resume.md', 'utf8'));
  for (const hook of [
    'section--masthead',
    'masthead__intro',
    'masthead__tagline',
    'masthead__contact',
    'masthead__summary',
    'masthead__actions',
    'section--skills',
    'section--experience',
    'entry-head',
    'entry-head__org',
    'entry-head__role',
    'section--timeline',
    'timeline__org',
    'section--projects',
    'page-head',
  ]) {
    assert.ok(html.includes(hook), `missing ${hook}`);
  }
  assert.ok(!html.includes('entry-head--continued'), 'flat entries should not need a continued head');
  assert.match(html, /<span class="dates">\d{4}–(?:\d{4}|present)<\/span>/);
  assert.match(html, /<span class="timeline__role">[^<]+<\/span>/);
  assert.match(html, /<p class="masthead__contact">[\s\S]*?<a href="mailto:[^"]+">/);
  assert.ok(!html.includes("'"), 'straight apostrophe left in the text');
  // The PDF opens in a new tab, and screen readers are told so.
  assert.match(html, /<a href="\/r\.pdf" target="_blank" rel="noopener" class="download">[\s\S]*?Download PDF<span class="visually-hidden"> \(opens in a new tab\)<\/span><\/a>/);
});

test('dated headings split Org - Role into styled parts', async () => {
  const html = await render(
    '# Name\n\n## Skills\n\n## Exp\n\n### Google - Senior UX Engineering Manager (2019-present)\n\n- a\n\n### Front-End Studio (2012-2014)\n\n- b\n',
  );
  assert.match(
    html,
    /<header class="entry-head"><h3><span class="entry-head__org">Google<\/span> <span aria-hidden="true" class="entry-head__sep">–<\/span> <span class="entry-head__role">Senior UX Engineering Manager<\/span><\/h3><span class="dates">2019–present<\/span><\/header>/,
  );
  // Hyphenated words without surrounding spaces are not split.
  assert.match(
    html,
    /<header class="entry-head"><h3>Front-End Studio<\/h3><span class="dates">2012–2014<\/span><\/header>/,
  );
});

test('page 2 starts before the chosen role, with a continued head', async () => {
  const html = await renderResume(
    '# Name\n\nA | me@example.com\n\n## Skills\n\n## Exp\n\n### Org (2014-present)\n\n**Role one**\n\n- a\n\n**Role two**\n\n- b\n',
    { layouts, pageBreak: { layout: 'experience', entry: 0, role: 1 }, pages },
  );
  assert.match(
    html,
    /<li>a<\/li>\s*<\/ul>\s*<div aria-hidden="true" class="page-head"><div class="running-head"><span class="running-head__name">Name<\/span><span class="running-head__meta">me@example\.com   ·   2 \/ 2<\/span><\/div><div class="entry-head entry-head--continued"><span class="entry-head__title"><span class="entry-head__name">Org<\/span><span class="entry-head__continued">continued<\/span><\/span><span class="dates">2014–present<\/span><\/div><\/div>\s*<p class="role">Role two<\/p>/,
  );
});

test('a role can carry its own dates, and still starts page 2', async () => {
  const html = await renderResume(
    '# Name\n\nA | me@example.com\n\n## Skills\n\n## Exp\n\n### Org (2014-present)\n\n**Role one** (2019-present)\n\n- a\n\n**Role two** (2014-2019)\n\n- b\n\n**Not dated** (see below) extra\n',
    { layouts, pageBreak: { layout: 'experience', entry: 0, role: 1 }, pages },
  );
  assert.match(html, /<p class="role role--dated"><span class="role__title">Role one<\/span><span class="dates">2019–present<\/span><\/p>/);
  assert.match(html, /<\/div><\/div>\s*<p class="role role--dated"><span class="role__title">Role two<\/span><span class="dates">2014–2019<\/span><\/p>/);
  // Anything after the dates means it isn't a role line: left as a plain paragraph.
  assert.match(html, /<p><strong>Not dated<\/strong> \(see below\) extra<\/p>/);
});

test('a break at role 0, or past the end, never drops content', async () => {
  const md = '# Name\n\n## Skills\n\n## Exp\n\n### First\n\n- a\n\n### Second\n\n- b\n';
  const before = await renderResume(md, { layouts, pageBreak: { layout: 'experience', entry: 1, role: 0 } });
  assert.match(before, /<li>a<\/li>\s*<\/ul>\s*<\/section>\s*<div aria-hidden="true" class="page-head"><div class="running-head">.*?<\/div><\/div><section[^>]*><h3>Second/s);
  const missingEntry = await renderResume(md, { layouts, pageBreak: { layout: 'experience', entry: 5, role: 1 } });
  assert.ok(!missingEntry.includes('page-head'));
  assert.match(missingEntry, /<h3>Second<\/h3>/);
  const missingRole = await renderResume(md, { layouts, pageBreak: { layout: 'experience', entry: 0, role: 1 } });
  assert.ok(!missingRole.includes('page-head'));
  assert.match(missingRole, /<h3>First<\/h3>/);
});

test('sections nest by heading level and map by position, not text', async () => {
  const html = await render('# A\n\n## Renamed one\n\n### Sub\n\ntext\n\n## Renamed two\n\n## Renamed three\n\n## Four\n\n## Five\n\n## Extra');
  assert.match(html, /section--skills" data-level="2"><h2>Renamed one<\/h2>\s*<section class="section section--default" data-level="3">/);
  assert.match(html, /section--experience" data-level="2"><h2>Renamed two/);
  assert.match(html, /section--timeline" data-level="2"><h2>Renamed three/);
  assert.match(html, /section--projects" data-level="2"><h2>Four/);
  assert.match(html, /section--timeline" data-level="2"><h2>Five/);
  assert.match(html, /section--default" data-level="2"><h2>Extra/);
});

test('lines that do not match a pattern render as plain text', async () => {
  const html = await render(
    '# A\n\n## S\n\n## E\n\n### No dates here\n\n### Has (parens) in the middle\n\n## T\n\n- just a line\n- **Org** with no separator\n- **Org** - Role\n',
  );
  assert.match(html, /<li class="timeline__plain">just a line<\/li>/);
  assert.match(html, /<li class="timeline__plain"><strong>Org<\/strong> with no separator<\/li>/);
  assert.match(html, /timeline__role">Role<\/span><\/span><span class="dates timeline__dates"><\/span>/);
  assert.match(html, /<h3>No dates here<\/h3>/);
  assert.match(html, /<h3>Has \(parens\) in the middle<\/h3>/);
});

test('contact parts that are not emails or URLs stay text', async () => {
  const html = await render('# A\n\n**Tag**\n\nChicago, IL | someone@example.com | example.com/me\n');
  assert.match(html, /<span>Chicago, IL<\/span><a href="mailto:someone@example.com">someone@example.com<\/a><a href="https:\/\/example.com\/me">example.com\/me<\/a>/);

  // A bare host links as written (no `www.` added); a word with a dot in it isn't a host.
  const more = await render('# A\n\n**Tag**\n\nwww.example.com | Node.js | https://x.example/a\n');
  assert.match(more, /<a href="https:\/\/www.example.com">www.example.com<\/a><span>Node.js<\/span><a href="https:\/\/x.example\/a">x.example\/a<\/a>/);
});

test('quotes curl the right way, across inline markup', async () => {
  const html = await render(`# A\n\nI've said 'hi' in the '90s, **Bob**'s "Year in Search" and '"nested"'.\n`);
  assert.match(html, /I’ve said ‘hi’ in the ’90s, <strong>Bob<\/strong>’s “Year in Search” and ‘“nested”’\./);
});

test('the running head counts the configured pages', async () => {
  const md = '# Name\n\nA | me@example.com\n\n## Skills\n\n## Exp\n\n### Org - One (2019-present)\n\n- a\n\n### Org - Two (2014-2019)\n\n- b\n';
  const html = await renderResume(md, { layouts, pageBreak, pages: 3 });
  assert.match(html, /me@example\.com   ·   2 \/ 3/);
});

test('empty or heading-less markdown does not throw', async () => {
  assert.equal(await render(''), '');
  assert.match(await render('Just a paragraph.'), /<p>Just a paragraph.<\/p>/);
});
