# Architecture

One database and one API serve the website's forms, the staff admin, the customer area and both phone apps. The public website stays a set of static files, so it keeps working if the platform does not.

```mermaid
flowchart LR
  V[Visitor] --> W[Website, static files]
  W -->|enquiry| NF[Netlify Forms]
  NF -->|submission-created| API
  S[Staff] --> AD[Admin, /admin/]
  C[Customer] --> AC[Customer area, /account/]
  AN[Android app] --> API
  IO[iOS app] --> API
  AD --> API[API, /api/v1]
  AC --> API
  API --> DB[(PostgreSQL)]
  J[Jobs, every 15 min] --> DB
  J -->|when connected| EM[Email service]
  API -->|publish| BH[Netlify build hook]
  BH --> B[platform/build.mjs]
  DB --> B --> W
```

## Parts

| Path | What it is |
|---|---|
| `index.html`, `pages/`, `partials/`, `css/`, `js/`, `images/` | The website |
| `platform/db/` | Numbered SQL migrations. The schema is the source of truth. |
| `platform/server/` | The API. `app.mjs` holds the addresses, `resources.mjs` the record types and roles, `workflows.mjs` the steps, `content.mjs` the CMS, `jobs.mjs` the timed work. |
| `platform/admin/`, `platform/account/` | Staff and customer web apps. Plain JavaScript modules, no build step. |
| `platform/build.mjs` | Writes `dist/`, the public site with published CMS content |
| `platform/cli.mjs` | Setup, imports, backup and restore |
| `netlify/functions/` | The same API and jobs, on Netlify |
| `marketing/` | Campaign plan, creative renderer, finished assets |
| `android/`, `ios/` | Native apps |
| `tools/` | Website sync and test scripts, and `brand.mjs`, which writes every logo file |
| `assets/` | Master brand files and screenshots. Not published. |

## How the main paths work

**An enquiry.** The visitor posts to Netlify Forms, as before. Netlify stores it and emails the client, then calls `submission-created`, which adds it to the CRM and opens a lead. If the platform is down, the enquiry is still in Netlify. A repeat of the same submission is recorded once.

**A page edit.** Each editable text, link and picture has a `data-cms` key in its HTML file. The CMS stores only what was changed. Publishing calls the build hook, and the build merges the changes into the files. With no database, the build gives exactly the committed pages, which a test checks.

**The apps** read guides and product ranges from the finished pages through `/public/guides` and `/public/ranges`, so there is one copy of the text.

**The staff screens**, on the web and in the apps, are drawn from `/meta`, which lists the fields and steps this role may use. A new column in the database appears without new screen code.

Reasons for the main choices are in [TECHNICAL_DECISIONS.md](TECHNICAL_DECISIONS.md).
