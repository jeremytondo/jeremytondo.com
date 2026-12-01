# jeremytondo.com

Astro static site. The home page is generated from [`home.md`](home.md), and the resume at
`/resume/` and its PDF from [`resume.md`](resume.md), on every build.

```
dist/
  index.html                       ← home page
  resume/index.html
  resume/jeremytondo-resume.pdf   ← stable URL; never rename
  404.html                         ← served for unknown paths
```

## Editing the resume

Edit `resume.md` and push to `main`. Keep it plain markdown, with no front matter or custom
syntax. Layout comes from heading position, so headings can be reworded freely:

| Markdown | Rendered as |
| --- | --- |
| `#` (1st) + bold line + `a \| b \| c` line + paragraph | Masthead: name, tagline, contact lines (emails and URLs become links), summary, Download PDF button |
| 1st `##` with `###` children | "What I do" panel, 2 × 2 when there's room (one column on phones and narrow tablets) |
| 2nd `##` with `### Org - Role (dates)` → bullets (or `### Org (dates)` → `**Role**`) | Experience entries |
| 3rd and 5th `##` with `- **Org** - Role (dates)` items | Org / role / dates rows ("Where else I've been", "Education") |
| 4th `##` | Paragraph and bullets ("Side projects") |
| Any further `##` | Default stacked section |

Lines that don't match a pattern render as plain text; the build never fails on content.
Year ranges get an en dash and apostrophes curl at build time, so `resume.md` can stay plain
(`2014-present`, `I've`). Positions are mapped in `src/site.config.ts`
(`resume.sectionLayouts`), alongside the page title, meta description and PDF filename.

The PDF is two Letter pages (`resume.pages`). Page 2 starts at `resume.pageBreak` in
`src/site.config.ts` (today: before the second Google role), with a running head. If an edit
changes the page count, the build fails, so CI never deploys a resume that doesn't fit: trim the
text or move the break.

## Editing the home page

Edit `home.md` and push to `main`. Same rules as the resume: plain markdown, no front matter or
custom syntax, apostrophes curl at build time, and layout comes from heading position, so
headings and entries can be reworded or reordered freely:

| Markdown | Rendered as |
| --- | --- |
| `#` line | Hero headline |
| Paragraph right after `#` | Lede under the headline; the template adds the blinking cursor at its end (or after the headline if there's no lede) |
| List right after those, items `key: value` | Meta lines (today `me`, `at`, `role`, `uptime`) |
| 1st `##` | Work log; the page shows `$ git log --selected` and the entry count instead of the heading, which screen readers still get |
| `### Title` under the 1st `##` | One entry |
| Paragraph under an entry | One-liner |
| List under an entry | Example pills: a linked item is a link pill, a plain item (`internal only`) a muted pill; no list, no pills |
| 2nd `##` with one `### [Title](url) (stack)` | Now building panel: the title and a "view on github" line link to the repo, the `·`-separated stack in the parentheses shows as pills, paragraph is the body |
| 3rd `##` | Contact line above the footer; a link in it gets an accent underline |
| Any further `##` | Plain heading and text |

Lines that don't match a pattern render as plain text; the build never fails on content. The
terminal prompts, the `● now building` label, the header nav and footer links live in
the templates (`src/components/`); positions and the page title and description live in
`src/site.config.ts` (`home`), next to the email, LinkedIn and GitHub URLs both pages share.

## How it works

- `src/lib/rehype-sectionize.ts` wraps each heading and its content in nested `<section>`s
  and assigns layouts by heading position.
- `src/lib/rehype-resume.ts` splits existing patterns (`(dates)`, `Org - Role`, `a | b`) into
  elements the CSS can place.
- `src/lib/home.ts` reads the same sections from `home.md` into data for the home page
  components in `src/components/`, styled by `src/styles/home.css`. Geist and Geist Mono are
  self-hosted via `@fontsource-variable`, and no page ships JavaScript.
- `src/lib/hast.ts` holds the helpers both pipelines share, including the typography pass.
- `src/styles/base.css` holds the shared color and type tokens, links, and the site header and
  footer.
- `src/styles/resume.css` styles the resume: dark on screen, light in print, with `@page`
  rules for Letter paper.
- `scripts/build-pdf.mjs` runs after `astro build`: it serves `dist/`, prints `/resume/` with
  headless Chromium (Playwright) and writes the PDF. The text stays selectable for ATS
  parsing. It fails the build if the PDF isn't exactly `resume.pages` long.
- `src/pages/sitemap.xml.ts` writes `/sitemap.xml` (the two pages and the PDF; add new pages
  there), and `public/robots.txt` points to it.
- `scripts/make-images.mjs` (`npm run images`) draws the link-preview card
  (`public/og.png`) and the home-screen icon (`public/apple-touch-icon.png`) in the site's
  fonts and colors. Run it after changing the name or role in `src/site.config.ts` or the
  favicon, and commit the PNGs.

## Commands

Uses Node 26 (`.node-version`). `npm install` also downloads Chromium for the PDF step.

```sh
npm install
npm run dev        # http://localhost:4321 (no PDF in dev)
npm run build      # site and PDF into dist/
npm run preview    # serve dist/ the way Cloudflare does, headers included (run build first)
npm test           # tests and type-check
```

`dev` and `preview` only listen on localhost. To open them from a phone or laptop on the
tailnet, publish the port with Tailscale once (it stays on until you turn it off):

```sh
tailscale serve --bg --https=8443 http://localhost:4321   # https://<machine>.<tailnet>.ts.net:8443
tailscale serve --https=8443 off                          # to stop
```

## Deploy: Cloudflare Workers

The site deploys as a static-assets Worker (no Worker code). [`wrangler.jsonc`](wrangler.jsonc)
points Cloudflare at `dist/` and serves `404.html` for unknown paths. `public/_headers` sets
the security headers (the CSP allows no inline scripts or styles, so `astro.config.mjs` keeps
CSS in files) and long-lived caching for the hashed files in `/_astro/`. The PDF is served without the CSP, so
browsers' built-in PDF viewers can open it (the Download PDF button opens it in a new tab).

GitHub Actions builds and deploys it ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)).
Cloudflare's own Workers Builds can't run the PDF step: its image lacks Chromium's system
libraries and has no root to install them.

- **Pull requests:** `npm test` and `npm run build`. The resume PDF is uploaded as the
  `resume-pdf` artifact on the run's summary page (kept 14 days) so you can check it before
  merging. `wrangler versions upload` then uploads a preview version that serves no production
  traffic, and a PR comment (updated on each push) links to it:
  - a branch URL, `<branch>-jeremytondo-com.<subdomain>.workers.dev`, that always serves the
    branch's latest push;
  - a URL for that one commit.

  PRs from forks skip the preview, since they don't get the repo secrets.
- **Push to `main`:** the same, then `npx wrangler deploy` publishes `dist/`. To redeploy
  without a commit, run the workflow by hand on `main` (Actions → CI → Run workflow).

The workflow uses Node from `.node-version` and caches npm and Playwright's Chromium. On a cache
hit the `postinstall` download does nothing, and `npx playwright install --with-deps chromium`
only adds the system libraries.

One-time setup:

- Repo secrets `CLOUDFLARE_API_TOKEN` (an API token with **Account → Workers Scripts → Edit**)
  and `CLOUDFLARE_ACCOUNT_ID`.
- The Worker's name in Cloudflare must match `name` in `wrangler.jsonc` (`jeremytondo-com`).
- `wrangler.jsonc` sets the Worker's `workers.dev` URLs, and each deploy from `main` applies
  them: `"preview_urls": true` turns on preview URLs, and `"workers_dev": false` keeps the
  production `jeremytondo-com.<subdomain>.workers.dev` URL off, so the site is served only on
  its own domain. Until the first deploy, the toggles on the Worker's **Domains** tab decide.
- Workers Builds must stay disconnected (Worker → **Settings → Build → Git repository →
  Disconnect**), or Cloudflare runs its own failing build alongside this one.

The custom domain `jeremytondo.com` is attached on the Worker's **Domains** tab (Add Domain), not
in `wrangler.jsonc`, so deploys leave it alone and the API token needs no zone permissions. Add
`www.jeremytondo.com` the same way if wanted.
