<p align="center">
  <a href="https://kolmangrains.netlify.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logos/kolman-grains-primary-reversed.svg">
      <img src="assets/brand/logos/kolman-grains-primary.svg" alt="Kolman Grains Engineering Ltd" width="440">
    </picture>
  </a>
</p>

<p align="center">Website and business platform for grain drying, analysis, storage and monitoring.</p>

<p align="center">
  <a href="https://kolmangrains.netlify.app"><img src="https://img.shields.io/badge/website-live-1A5C2B" alt="Website: live"></a>
  <img src="https://img.shields.io/badge/Node.js-20.11%2B-1A5C2B" alt="Node.js 20.11 or newer">
  <img src="https://img.shields.io/badge/PostgreSQL-database-1A5C2B" alt="Database: PostgreSQL">
  <img src="https://img.shields.io/badge/Android-Kotlin-1A5C2B" alt="Android app in Kotlin">
</p>

<p align="center">
  <a href="https://kolmangrains.netlify.app">Live website</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#run-it">Run it</a> ·
  <a href="#documentation">Documentation</a> ·
  <a href="docs/PROJECT_STATUS.md">Status</a>
</p>

![Homepage of the Kolman Grains website](assets/system-snapshots/website/desktop/homepage-desktop.jpg)

## About

**Kolman Grains Engineering Ltd** works on keeping grain in good condition after harvest, with a focus on Africa and East Africa in particular. This repository holds its public website and the software behind the business, for two purposes:

- **For visitors:** explain the options for drying, testing, storing and monitoring grain, publish free guides with their sources, and take enquiries.
- **For staff:** follow an enquiry through to a quotation, an order and support, edit the website, source products, and run the marketing calendar.

> [!IMPORTANT]
> Only the **website and its enquiry form are online**. Everything else runs and is tested locally, but has no hosted database yet, so staff and customers cannot use it online. The Android app has not been run on a phone, and the iOS app has never been compiled.

## What works today

| Area | What it does | State |
|---|---|---|
| Website | 23 pages, 10 guides and articles, enquiry form, image credits | Live |
| Admin | Dashboard, users, 12 staff roles, audit log, reports with CSV export | Tested locally |
| CRM | Enquiries, leads, pipeline, customers, tasks, communications | Tested locally |
| CMS | Edit pages and articles, review, schedule, publish, roll back | Tested locally |
| Products and stock | Product records, verification before publishing, warehouses, stock movements | Tested locally |
| Sourcing and procurement | Suppliers, due diligence, quote comparison, purchase orders with approval | Tested locally |
| Quotations and orders | Quotations with PDF, customer decision, orders, shipments | Tested locally |
| Support | Tickets with private staff notes | Tested locally |
| Marketing | Campaigns, 90-day calendar, 120 creative files, typed-in results | Tested locally |
| Customer area | Quotations, orders, support, documents | Tested locally |
| Android app | Guides, products, enquiries, customer and staff screens | Tests pass, no phone used |
| iOS app | The same, in SwiftUI | Written, not compiled |
| Email | Notices and links | Written, no provider connected |

There is no online payment, supplier login, automatic social media posting or live sensor data. Details: [project status](docs/PROJECT_STATUS.md).

## Screenshots

Real screens of the running software. The database behind them holds no invented records, so areas that are waiting for their first customer show an empty state. All of them: [screenshot inventory](docs/SCREENSHOT_INVENTORY.md).

### Website

| Product range | Contact |
|---|---|
| ![Grain storage page](assets/system-snapshots/website/desktop/product-grain-storage-desktop.jpg) | ![Contact page with the enquiry form](assets/system-snapshots/website/desktop/contact-desktop.jpg) |

| Phone: home | Phone: menu | Phone: contact |
|---|---|---|
| <img src="assets/system-snapshots/website/mobile/homepage-mobile.jpg" alt="Homepage on a phone" width="240"> | <img src="assets/system-snapshots/website/mobile/navigation-mobile.jpg" alt="Open menu on a phone" width="240"> | <img src="assets/system-snapshots/website/mobile/contact-mobile.jpg" alt="Contact page on a phone" width="240"> |

### Business platform

| Admin dashboard | CRM pipeline |
|---|---|
| ![Admin dashboard](assets/system-snapshots/admin/admin-dashboard-desktop.jpg) | ![Empty CRM pipeline with its stages](assets/system-snapshots/crm/crm-pipeline-desktop.jpg) |

| Page editor | Product details |
|---|---|
| ![Editing a website page](assets/system-snapshots/cms/cms-page-editor-desktop.jpg) | ![Product record with its verification state](assets/system-snapshots/products/product-details-desktop.jpg) |

| Sourcing request | Marketing calendar |
|---|---|
| ![Blank sourcing request form](assets/system-snapshots/sourcing/sourcing-request-form-desktop.jpg) | ![Marketing calendar for January 2027](assets/system-snapshots/marketing/marketing-calendar-january-desktop.jpg) |

### Android app

Drawn from the real app code on a computer, not on a phone.

| Home | Guide | Enquiry |
|---|---|---|
| <img src="assets/system-snapshots/android/android-home.jpg" alt="Android home screen" width="240"> | <img src="assets/system-snapshots/android/android-guide.jpg" alt="Android guide screen" width="240"> | <img src="assets/system-snapshots/android/android-enquiry.jpg" alt="Android enquiry screen" width="240"> |

## Website addresses

| Address | Page |
|---|---|
| `/` | Home |
| `/pages/grain-storage`, `grain-monitoring`, `grain-analysers`, `grain-drying` | Product ranges |
| `/pages/about`, `/pages/sustainability` | Company |
| `/pages/learn`, `/pages/articles/…` | Ten guides, articles and studies |
| `/pages/contact`, `/pages/thank-you` | Enquiry form |
| `/pages/privacy`, `/pages/image-credits` | Legal |
| `/admin/`, `/account/` | Staff and customers. They need the database. |

## Built with

| Part | Technology |
|---|---|
| Website, admin, customer area | HTML, CSS and JavaScript, no framework |
| API and jobs | Node.js, on Netlify Functions |
| Database | PostgreSQL with `pg`, and PGlite on your own computer |
| PDF | pdf-lib |
| Android | Kotlin, Jetpack Compose, minimum Android 8 |
| iOS | Swift, SwiftUI |
| Hosting and forms | Netlify |
| Tests | Node test runner, Playwright, axe, Lighthouse, Robolectric |

## Architecture

```mermaid
flowchart LR
  V[Visitor] --> W[Website]
  W -->|enquiry| F[Netlify Forms] --> A[API]
  S[Staff: admin] --> A
  C[Customer area] --> A
  M[Android and iOS apps] --> A
  A --> D[(PostgreSQL)]
  A -->|publish| B[Build] --> W
```

The website is a set of static files, so it stays up if the platform does not. More in [architecture](docs/PROJECT_ARCHITECTURE.md).

## Where things are

| Path | What it is |
|---|---|
| `index.html`, `pages/`, `partials/`, `css/`, `js/`, `images/`, `fonts/` | Website |
| `platform/` | API, database, admin, customer area, tests |
| `netlify/functions/` | The API and timed jobs on Netlify |
| `android/`, `ios/` | Native apps |
| `marketing/` | Campaign plan and finished creative |
| `assets/brand/` | Logo files |
| `assets/system-snapshots/` | Screenshots |
| `tools/` | Website sync, logo generator, preview and tests |
| `docs/` | Documentation |

## Brand

The symbol is a K: a grain silo with two level marks, and two maize kernels. Green `#1A5C2B`, orange `#E87722`, dark `#0D1B0F` and white, set in Inter. Use the files in [`assets/brand`](assets/brand) and follow the [brand guidelines](docs/BRAND_GUIDELINES.md).

## Run it

Needs [Node.js](https://nodejs.org) 20.11 or newer. The database runs inside Node, so there is nothing else to install.

```
git clone https://github.com/antonyarunga8-hub/kolman-grains.git
cd kolman-grains
npm ci
node platform/cli.mjs create-admin --name "Your Name" --email you@example.com
node platform/cli.mjs dev
```

Open http://localhost:8090, `/admin/` or `/account/`. `node platform/cli.mjs import-products` and `import-marketing` load the product list and the 90-day plan.

For the website alone, without a database: `node tools/serve.mjs`.

### Settings

Nothing is needed locally. Online, these are set in Netlify and never stored in the repository:

| Setting | For |
|---|---|
| `DATABASE_URL` | PostgreSQL |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sending email |

The full list is in [environment configuration](docs/ENVIRONMENT_CONFIGURATION.md).

## Build and test

```
npm run build                          # the public site, into dist/
npm test                               # API, security, workflows, browser clicks, deployment
node platform/test/ui.mjs              # every admin and customer screen at three sizes
cd tools && npm ci && npm test         # public website
node platform/test/mobile.mjs :core:test :app:testDebugUnitTest      # Android, needs JDK 17 and SDK 35
node platform/test/mobile.mjs --ios    # iOS, needs a Mac
```

Browser tests need Google Chrome. Tests use a throwaway database with records marked TEST and never touch real data. Latest results: [QA report](docs/QA_REPORT.md).

## Deployment

Netlify builds `main` and publishes `dist/`. Production builds use the plan's monthly credits, and Netlify skips them when those run out. Steps, including connecting a database, are in the [deployment guide](docs/DEPLOYMENT_GUIDE.md).

## Security

- Permissions are checked on the server for every request, and tested for every role
- Passwords are stored as salted hashes, and important actions are written to an audit log that cannot be edited
- No keys or customer data belong in this repository

Please report a weakness privately by [email](mailto:antonyarunga8@gmail.com), not in a public issue. More in the [security review](docs/SECURITY_REVIEW.md) and [privacy](docs/PRIVACY_AND_DATA_RETENTION.md).

## Contributing

This is a client project, so agree a change with the developer first. Then:

1. Work on a branch and keep each commit to one subject.
2. Run `node tools/sync.mjs` after changing the header, footer or page details.
3. Run the tests above for the part you changed.
4. Do not add invented customers, products, figures or certificates, or pictures without a credit.

## Documentation

**Start:** [Status](docs/PROJECT_STATUS.md) · [Handover](docs/CLIENT_HANDOVER.md) · [Information the client owes](docs/CLIENT_INFORMATION_REGISTER.md) · [Roadmap](docs/IMPLEMENTATION_ROADMAP.md)

**Use:** [Admin](docs/ADMIN_GUIDE.md) · [CRM](docs/CRM_GUIDE.md) · [Website editing](docs/CMS_GUIDE.md) · [Products](docs/PRODUCT_MANAGEMENT_GUIDE.md) · [Sourcing and purchasing](docs/SOURCING_AND_PROCUREMENT_GUIDE.md) · [Quotations and orders](docs/QUOTATION_AND_ORDER_GUIDE.md) · [Support](docs/CUSTOMER_SUPPORT_GUIDE.md)

**Brand and marketing:** [Brand guidelines](docs/BRAND_GUIDELINES.md) · [Design system](docs/DESIGN_SYSTEM.md) · [Strategy](docs/MARKETING_STRATEGY.md) · [Operations](docs/MARKETING_OPERATIONS_GUIDE.md) · [90-day plan](docs/90_DAY_CONTENT_PLAN.md) · [Creative files](docs/MARKETING_ASSET_INVENTORY.md)

**Build:** [Architecture](docs/PROJECT_ARCHITECTURE.md) · [Decisions](docs/TECHNICAL_DECISIONS.md) · [Database](docs/DATABASE_SCHEMA.md) · [API](docs/API_DOCUMENTATION.md) · [Sign-in and permissions](docs/AUTHENTICATION_AND_PERMISSIONS.md) · [Website](docs/WEBSITE_GUIDE.md) · [Android](docs/ANDROID_GUIDE.md) · [iOS](docs/IOS_GUIDE.md) · [Apps and the API](docs/MOBILE_API_INTEGRATION.md)

**Run:** [Deployment](docs/DEPLOYMENT_GUIDE.md) · [Environment](docs/ENVIRONMENT_CONFIGURATION.md) · [Backup](docs/BACKUP_AND_RECOVERY.md) · [Security](docs/SECURITY_REVIEW.md) · [Privacy](docs/PRIVACY_AND_DATA_RETENTION.md) · [QA report](docs/QA_REPORT.md)

**Records:** [Screenshots](docs/SCREENSHOT_INVENTORY.md) · [Content and image sources](docs/CONTENT_AND_ASSET_INVENTORY.md) · [Feature audit](docs/EXISTING_FEATURE_AUDIT.md) · [README maintenance](docs/README_MAINTENANCE.md)

## Ownership and contact

**Client:** Kolman Grains Engineering Ltd. Reach the company through the [enquiry form](https://kolmangrains.netlify.app/pages/contact). Its telephone number, email and address will be added once it confirms them.

**Developer:** Antony Arunga, Arunga Studio, [antonyarunga8@gmail.com](mailto:antonyarunga8@gmail.com)

No open-source licence is granted for the code or the logo. Photographs stay under the licences listed in the [image credits](https://kolmangrains.netlify.app/pages/image-credits), and the Inter font under the SIL Open Font License.
