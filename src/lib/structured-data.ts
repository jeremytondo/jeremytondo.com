import { site } from '../site.config.ts';

const personId = new URL('/#person', site.url).href;
const websiteId = new URL('/#website', site.url).href;

/**
 * schema.org JSON-LD for one indexed page: who the site is about (Person),
 * the site itself (WebSite), and this page as a ProfilePage about that person.
 * Search engines and AI tools read it; browsers never show it.
 */
export function structuredData(page: { url: string; title: string; description: string }) {
  const { person } = site;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        '@id': personId,
        name: site.name,
        url: site.url,
        description: site.home.description,
        jobTitle: person.jobTitle,
        worksFor: { '@type': 'Organization', name: person.worksFor.name, url: person.worksFor.url },
        alumniOf: { '@type': 'CollegeOrUniversity', name: person.alumniOf },
        email: `mailto:${site.email}`,
        knowsAbout: person.knowsAbout,
        sameAs: [site.linkedin, site.github],
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: site.url,
        name: site.name,
        publisher: { '@id': personId },
      },
      {
        '@type': 'ProfilePage',
        '@id': page.url,
        url: page.url,
        name: page.title,
        description: page.description,
        isPartOf: { '@id': websiteId },
        mainEntity: { '@id': personId },
      },
    ],
  };
}

/** JSON for a `<script type="application/ld+json">`; `<` is escaped so the text can never close the tag. */
export function toJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
