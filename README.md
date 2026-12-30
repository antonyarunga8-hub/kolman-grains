# Kolman Grains

The business platform of **Kolman Grains Engineering Ltd**: public website, staff admin, customer area, Android and iOS apps, and marketing programme.

**Live website:** https://kolmangrains.netlify.app. Netlify publishes every push to `main`.

> **Status:** the website and its enquiry form are live. The platform runs locally and is tested, but it is not connected to a hosted database, so staff and customers cannot use it online yet. The iOS app has not been compiled. See [handover](docs/CLIENT_HANDOVER.md) and [QA report](docs/QA_REPORT.md).

## Run it

Needs Node.js 20.11 or newer. The database runs inside Node; there is nothing else to install.

```
npm ci
node platform/cli.mjs create-admin --name "Your Name" --email you@example.com
node platform/cli.mjs dev          # http://localhost:8090, /admin/ and /account/
```

`import-products` and `import-marketing` load the product list and the 90-day plan. For the website alone, without a database: `node tools/serve.mjs`.

## Test

```
npm test                               # API, security, workflows, browser clicks, deployment, Swift models
node platform/test/ui.mjs              # every admin and customer screen at three sizes
cd tools && npm ci && npm test         # public website
node platform/test/mobile.mjs :core:test :app:testDebugUnitTest      # Android, needs JDK 17 and SDK 35
node platform/test/mobile.mjs --ios    # iOS, needs a Mac
```

Tests use a throwaway database with records marked TEST. They never touch real data.

## Where things are

| Path | What it is |
|---|---|
| `index.html`, `pages/`, `partials/`, `css/`, `js/`, `images/`, `fonts/` | Website |
| `platform/` | API, database, admin, customer area, tests |
| `netlify/functions/` | The API and timed jobs on Netlify |
| `android/`, `ios/` | Native apps |
| `marketing/` | Campaign plan and finished creative |
| `screenshots/` | Pictures of the running software |
| `tools/` | Website sync, preview and tests |
| `docs/` | Documentation |

## Documentation

**Start:** [Handover](docs/CLIENT_HANDOVER.md) · [Information the client owes](docs/CLIENT_INFORMATION_REGISTER.md) · [Roadmap](docs/IMPLEMENTATION_ROADMAP.md)

**Use:** [Admin](docs/ADMIN_GUIDE.md) · [CRM](docs/CRM_GUIDE.md) · [Website editing](docs/CMS_GUIDE.md) · [Products](docs/PRODUCT_MANAGEMENT_GUIDE.md) · [Sourcing and purchasing](docs/SOURCING_AND_PROCUREMENT_GUIDE.md) · [Quotations and orders](docs/QUOTATION_AND_ORDER_GUIDE.md) · [Support](docs/CUSTOMER_SUPPORT_GUIDE.md)

**Marketing:** [Strategy](docs/MARKETING_STRATEGY.md) · [Operations](docs/MARKETING_OPERATIONS_GUIDE.md) · [90-day plan](docs/90_DAY_CONTENT_PLAN.md) · [Creative files](docs/MARKETING_ASSET_INVENTORY.md)

**Build:** [Architecture](docs/PROJECT_ARCHITECTURE.md) · [Decisions](docs/TECHNICAL_DECISIONS.md) · [Database](docs/DATABASE_SCHEMA.md) · [API](docs/API_DOCUMENTATION.md) · [Sign-in and permissions](docs/AUTHENTICATION_AND_PERMISSIONS.md) · [Website](docs/WEBSITE_GUIDE.md) · [Design system](docs/DESIGN_SYSTEM.md) · [Content sources](docs/CONTENT_AND_ASSET_INVENTORY.md) · [Android](docs/ANDROID_GUIDE.md) · [iOS](docs/IOS_GUIDE.md) · [Apps and the API](docs/MOBILE_API_INTEGRATION.md)

**Run:** [Deployment](docs/DEPLOYMENT_GUIDE.md) · [Environment](docs/ENVIRONMENT_CONFIGURATION.md) · [Backup](docs/BACKUP_AND_RECOVERY.md) · [Security](docs/SECURITY_REVIEW.md) · [Privacy](docs/PRIVACY_AND_DATA_RETENTION.md) · [QA report](docs/QA_REPORT.md) · [Screenshots](docs/SCREENSHOT_INVENTORY.md) · [Feature audit](docs/EXISTING_FEATURE_AUDIT.md)

---

**Developer:** Antony Arunga, [Arunga Studio](mailto:antonyarunga8@gmail.com)
**Client:** Kolman Grains Engineering Ltd
**Baselines:** v1.0 is commit `66d518a`, the live website is `27aebaa`
