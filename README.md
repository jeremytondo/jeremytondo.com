# jeremytondo.com

Source for **[jeremytondo.com](https://jeremytondo.com)**, a zero-JavaScript Astro static site deployed to Cloudflare Workers Static Assets.

## Highlights

Anyone can create crazy cool personal sites with AI these days. I wanted to do the opposite. I tried
to create something incredibly simple. Just plain old HTML and CSS. Nothing fancy. In fact, there's no
JavaScript at all.

I used Astro, mainly as a quick way to set up a build pipeline so I could keep my content in markdown
files and render it out in whatever formats I wanted. Other than that, it's dirt simple.

```
dist/
  index.html                       ← home page
  resume/index.html                ← web resume
  resume/jeremytondo-resume.pdf    ← stable URL; never rename
  resume.md                        ← raw Markdown copy (canonical → /resume)
  llms.txt                         ← plain-text site map for AI tools
  sitemap.xml                      ← public URLs with git commit lastmod
  404.html                         ← served for unknown paths
```

## Editing content

Edit `home.md` or `resume.md` and push to `main`. Both are plain Markdown (no front matter or custom syntax). Layout comes from heading position, so headings and entries can be reworded or reordered freely, and unmatched lines fall back to plain text instead of breaking the build.

- **Config:** section layouts, titles, meta descriptions, shared links, and PDF settings live in `src/site.config.ts`.
- **Resume PDF:** builds to two Letter pages (`resume.pages`), breaking at `resume.pageBreak`. The build fails if the page count changes.
- **Generated images:** after changing the name, role, or favicon, run `npm run images` and commit the updated files in `public/`.

## Commands

Requires Node 26 (`.node-version`).

```sh
npm install
npm run dev        # http://localhost:4321 (no PDF)
npm test           # unit tests + Astro type-check
npm run setup:pdf  # install Playwright Chromium (once, for PDF and e2e)
npm run build      # build site and resume PDF into dist/
npm run test:e2e   # Playwright + axe-core smoke checks against dist/
npm run preview    # serve dist/ locally with Cloudflare headers
npm run images     # regenerate OG, icon, and favicon assets in public/
```

`dev` and `preview` bind to localhost only. To test on another device over Tailscale, run `tailscale serve --bg --https=8443 http://localhost:4321` (`tailscale serve --https=8443 off` to stop).

## Deploy

Deploys to Cloudflare Workers Static Assets ([`wrangler.jsonc`](wrangler.jsonc)) via GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)), since Cloudflare Workers Builds doesn't include Chromium's libraries for the PDF step.

- **Pull requests:** runs tests, build, and e2e checks; uploads the `resume-pdf` artifact; and posts a Cloudflare preview URL (skipped on forks).
- **Push to `main`:** runs the same checks and deploys with `wrangler deploy`.
- **Setup:** add `CLOUDFLARE_API_TOKEN` (Account → Workers Scripts → Edit) and `CLOUDFLARE_ACCOUNT_ID` repo secrets, attach the custom domain in Cloudflare's **Domains** tab, and keep Cloudflare Workers Builds disconnected.

## License

Code is released under the [MIT License](LICENSE). Personal content and brand assets (`home.md`, `resume.md`, `public/og.png`, `public/favicon.*`, `public/favicon-96x96.png`, `public/apple-touch-icon.png`) remain all rights reserved.
