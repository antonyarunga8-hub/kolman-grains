# Kolman Grains: corporate website

Website for **Kolman Grains Engineering Ltd**: grain storage, monitoring, analysers and drying for African harvests.

Static HTML, CSS and JavaScript, hosted on Netlify. There is no build step and nothing to install to serve it.

**Live site:** https://kolmangrains.netlify.app (Netlify deploys every push to `main`)

> **Status:** the website is built and tested locally. It is not ready to promote publicly until the open items in [docs/IMPLEMENTATION_ROADMAP.md](docs/IMPLEMENTATION_ROADMAP.md) are closed. The first is switching on form detection in Netlify: until then the enquiry form tells visitors that sending failed.

## Preview

Needs Node.js 20.11 or newer. No install is needed for the first two commands.

```
node tools/serve.mjs       # http://127.0.0.1:8080, with Netlify's clean URLs, headers and 404 page
node tools/sync.mjs        # after editing partials/, a page title or a description
```

## Test

```
cd tools
npm ci
npm test                   # static checks, then 25 browser tests in installed Chrome
npm run lighthouse         # writes to tools/reports/ (not committed)
```

## Where things are

| Path | What it is |
|---|---|
| `index.html`, `pages/`, `pages/articles/`, `404.html` | The pages. Edit them directly. |
| `partials/` | Header and footer. Edit here, then run `sync.mjs`. |
| `css/style.css`, `js/main.js` | All styles and behaviour |
| `images/`, `fonts/` | Self-hosted photographs (three sizes each) and Inter |
| `tools/` | Preview, sync and test scripts. Development only. |
| `netlify.toml` | Security headers, caching, blocked paths |
| `docs/` | Documentation |

## Documentation

- [Architecture](docs/PROJECT_ARCHITECTURE.md): why it stayed static, how pages and forms work
- [Feature audit](docs/EXISTING_FEATURE_AUDIT.md): what v1.0 contained and what happened to it
- [Roadmap](docs/IMPLEMENTATION_ROADMAP.md): done, and what is waiting on the client
- [Design system](docs/DESIGN_SYSTEM.md)
- [Content and assets](docs/CONTENT_AND_ASSET_INVENTORY.md): sources, claims to confirm, image licences
- [QA report](docs/QA_REPORT.md): actual test results and what was not tested
- [Deployment guide](docs/DEPLOYMENT_GUIDE.md)
- [Environment configuration](docs/ENVIRONMENT_CONFIGURATION.md)

---

**Developer:** Antony Arunga, [Arunga Studio](mailto:antonyarunga8@gmail.com)
**Client:** Kolman Grains Engineering Ltd
**Baseline:** v1.0 is commit `66d518a`
