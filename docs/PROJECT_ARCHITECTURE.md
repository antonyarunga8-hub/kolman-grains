# Architecture

## Decision: complete the static site, do not migrate

v1.0 was static HTML, CSS and JavaScript, already deployed by Netlify from `main`. It stays that way.

| Question | Finding |
|---|---|
| Does anything need a server? | Only the enquiry form. Netlify Forms handles that without code, keys or a database. |
| Is content dynamic? | No. 23 pages, edited occasionally by a developer. |
| What would Next.js add? | A build, a dependency tree to keep patched, and a rewrite of working pages. No requirement needs it. |
| What was the real maintenance problem? | The header and footer were copied into nine files and had drifted. A small sync script fixes that. |

Reconsider if the client needs to edit content without a developer, wants more than one language, or needs customer accounts. A static site generator or a headless CMS would be the first step, not necessarily Next.js.

## How a page is made

Each page is a complete HTML file. Shared parts sit between markers and are written in place by `tools/sync.mjs`:

| Block | Source |
|---|---|
| `<!-- @meta -->` | Canonical, Open Graph and icon tags, from the page's own title and description |
| `<!-- @header -->`, `<!-- @footer -->` | `partials/`, with relative paths and the current-page marker filled in |
| `<!-- @credits -->` | `images/credits.json` |

It also writes `sitemap.xml` and `robots.txt`. **Do not edit inside the markers**: the next sync replaces it. `npm run check` fails if a page is out of date. The served files are the committed files, so Netlify runs no build.

### Add a page

1. Copy a similar page. Give it a unique title, description and `h1`.
2. Link to it from another page.
3. Run `node tools/sync.mjs`, then `npm test` in `tools/`.

## JavaScript

`js/main.js` is one deferred file with no dependencies. Each function looks for its own markup and does nothing if it is absent: navigation, tabs, carousel, counters, scroll reveal, knowledge centre filters, enquiry form. Without JavaScript, all content and links are present, tab panels are stacked, and the form posts normally.

## Enquiry form

```
visitor submits -> checks in the browser -> POST / (urlencoded) -> Netlify Forms -> notification email
```

- The page shows success only if the response is OK **and** carries Netlify's `x-nf-request-id` header. A plain web server can answer 200 while storing nothing.
- On an unregistered form, Netlify answers 404 and the visitor sees "Your enquiry was not sent", with their text kept. This was confirmed against the live host.
- Spam: a honeypot field, plus Netlify's own filter.
- Browser checks are a convenience, not a security boundary. Treat submissions as untrusted text.

## Security

Set in `netlify.toml`:

- A content security policy that allows only this site's own files. Inline scripts, inline styles and third-party assets are blocked, so adding a map, analytics or chat widget means changing the policy deliberately.
- No framing, no MIME sniffing, limited referrer, and camera, microphone, location and payment switched off.
- `docs/`, `tools/`, `partials/` and `README.md` return 404 to visitors. The GitHub repository may still be readable, so nothing secret belongs in it.

The site has no keys, no login, no cookies of its own and no third-party requests.
