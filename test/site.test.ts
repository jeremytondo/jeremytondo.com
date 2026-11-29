import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { structuredData, toJsonLd } from '../src/lib/structured-data.ts';
import { lastModified } from '../src/lib/last-modified.ts';
import { site } from '../src/site.config.ts';

test('structured data still matches resume.md', () => {
  const resume = readFileSync('resume.md', 'utf8');
  const { person } = site;
  for (const fact of [site.name, person.jobTitle, person.worksFor.name, person.alumniOf]) {
    assert.ok(resume.includes(fact), `site.person is out of date: "${fact}" is not in resume.md`);
  }
});

test('structured data links the page to the person', () => {
  const data = structuredData({ url: 'https://jeremytondo.com/resume/', title: 'T', description: 'D' });
  const [person, website, page] = data['@graph'];
  assert.equal(person['@type'], 'Person');
  assert.equal(page['@type'], 'ProfilePage');
  assert.deepEqual(page.mainEntity, { '@id': person['@id'] });
  assert.deepEqual(page.isPartOf, { '@id': website['@id'] });
  assert.deepEqual(person.sameAs, [site.linkedin, site.github]);
});

test('JSON-LD can never close its script tag', () => {
  const json = toJsonLd({ x: '</script><b>' });
  assert.ok(!json.includes('<'));
  assert.deepEqual(JSON.parse(json), { x: '</script><b>' });
});

test('lastModified is a commit date, or null when it cannot be known', () => {
  const date = lastModified(['resume.md']);
  assert.ok(date === null || /^\d{4}-\d{2}-\d{2}$/.test(date), `unexpected ${date}`);
  assert.equal(lastModified(['no-such-file.md']), null);
});
