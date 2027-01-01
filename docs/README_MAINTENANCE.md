# Keeping the README right

The README is the public face of a public repository. Every sentence in it must be true today.

| When this changes | Update | How |
|---|---|---|
| A feature is finished | "What works today" and [PROJECT_STATUS.md](PROJECT_STATUS.md) | Only after its test passes |
| A screen changes | Screenshots | `node platform/test/mobile.mjs --pictures`, then `node platform/test/shots.mjs` |
| The logo changes | All brand files | `node tools/brand.mjs`, then `node marketing/render.mjs` |
| A page is added | Website addresses | Run `node tools/sync.mjs` as well |
| A test count changes | [QA_REPORT.md](QA_REPORT.md), not the README | Copy the number from the run |
| The live site, domain or contact details change | "Live website", "Contact", and GitHub's About box | The client confirms first |
| A dependency gets a new major version | "Built with" | Read it from the manifest |

## Rules

- **Badges** state facts that can be checked in the repository. None for tests, coverage, downloads or app stores unless a service produces it.
- **Pictures** are real screenshots, saved as JPEG, linked with relative paths, each with a description. Never mock-ups, and never test records.
- **Words** such as "production-ready", "certified" or "trusted by" need evidence. Without it, leave them out.
- **Names, addresses, telephone numbers and figures** come from the client in writing.

## GitHub's About box

It is not stored in the repository. Open the repository's main page and press the gear beside **About**.

| Field | Text |
|---|---|
| Description | Website and business platform for Kolman Grains Engineering Ltd: grain drying, analysis, storage and monitoring. |
| Website | https://kolmangrains.netlify.app |
| Topics | `agriculture` `grain-storage` `grain-monitoring` `grain-drying` `grain-quality` `agricultural-technology` `corporate-website` `crm` `cms` `nodejs` `postgresql` `javascript` `netlify` `android` `jetpack-compose` |

`ios` and `swiftui` are left out until the iOS app has been compiled.

## Check before pushing

```
cd tools && npm test
```

Then open the README on GitHub and look at it on a phone.
