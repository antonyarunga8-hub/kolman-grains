# Website guide

23 pages: home, four ranges, About, Sustainability, Contact, Learn with ten pieces, privacy, image credits, thank you and 404. The layout rules are in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md), and sources and licences in [CONTENT_AND_ASSET_INVENTORY.md](CONTENT_AND_ASSET_INVENTORY.md).

## Change wording or a picture

Use the admin: [CMS_GUIDE.md](CMS_GUIDE.md). No developer is needed.

## Change layout or add a page

1. Edit or copy a file in `pages/`. Give a new page its own title, description and `h1`, and link to it.
2. `node platform/annotate.mjs` gives new text a CMS key. Keys are permanent. Do not renumber them, or saved edits will land in the wrong place.
3. `node tools/sync.mjs` updates the shared header, footer, tags and sitemap. Do not edit between `<!-- @… -->` markers.
4. `cd tools && npm test`

Preview only the website: `node tools/serve.mjs`. Preview everything, with the database: `node platform/cli.mjs dev`, then http://localhost:8090.

## The enquiry form

It posts to Netlify Forms and reports success only when Netlify confirms it stored the message. If it fails, the visitor's text stays in the form. If you rename a field, change it in `platform/server/app.mjs` (`websiteForm`) too.

## Rules

- No figure without a source. No certificate, partner, project or testimonial without evidence.
- Photographs of other places carry a caption saying so.
- The content security policy blocks outside scripts. Adding one is a deliberate change in `netlify.toml`.
