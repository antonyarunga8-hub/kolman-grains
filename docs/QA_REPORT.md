# QA report

## Logo and new screenshots, 1 January 2027

Run on the same computer after the logo went into every interface.

| Check | Result |
|---|---|
| `npm test`: API, security, workflows, clicks, deployment, Swift models, branded email | Pass: 41 of 41 |
| `node platform/test/ui.mjs`: admin and customer screens at 360, 768 and 1440px | Pass: 246 screens, no problems |
| `npm test` in `tools/`: website files, and Chrome at 320, 360, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px | Pass: 23 pages, 1,404 links, 151 images, 26 of 26 browser tests |
| Android: client tests, screen tests, lint, debug build | Pass: 17 of 17 and 3 of 3, build successful |
| `node marketing/render.mjs` | 120 files, 0 layout problems |
| Quotation PDF, and ten creative files, looked at by eye | Logo correct |
| iOS | Not compiled |

The enquiry form was tested on a local copy only: it checks the answers, explains what is missing, and reports a failed sending honestly. No message was sent to the live form, which was last proved to work on 28 December 2026.

| Defect found | Fix |
|---|---|
| The new logo made the header 19px too wide at 320px | Smaller below 360px |
| The footer logo had a pale box behind it that hid the white lettering. Found by looking, not by a test. | Box removed, and a test added |
| The screen check could stop with a timeout instead of naming an error | Reads the error in one step |

The computer was short of memory during these runs. One website run crashed for that reason and passed when repeated. Lighthouse was not repeated, because a busy computer gives wrong scores.

# First full test of the platform

Run on 29 and 30 December 2026 on Windows 11 with Node.js 26.15.0, Chrome 159 and JDK 17. Everything ran **on one computer with test data**. The platform has not been deployed, so nothing here describes it online.

## Results

| Check | Command | Result |
|---|---|---|
| API, security, workflows, clicks, deployment files, Swift models | `npm test` | Pass: 39 of 39 |
| Security and workflows through the production database driver | `KG_TEST_DRIVER=pg node --test` with the two files | 28 of 29 at first. The backup test failed, was fixed and then passed on its own. |
| Every admin and customer screen at 360, 768 and 1440px | `node platform/test/ui.mjs` | Pass: 246 screens, no script error, overflow, broken picture or axe finding |
| Website, static | `npm run check` in `tools/` | Pass: 23 pages, 1,404 links, 105 images |
| Website in Chrome at ten widths, 320 to 1920px | `npm test` in `tools/` | Pass: 25 of 25 |
| Android client, 12 alone and 5 against the server | `node platform/test/mobile.mjs :core:test` | Pass: 17 of 17 |
| Android screens, drawn on the computer | `node platform/test/mobile.mjs :app:testDebugUnitTest`, and once without a server | Pass: 4 of 4 |
| Android lint | `./gradlew :app:lintDebug` | 0 errors, 28 warnings, nearly all "a newer library exists" |
| Android builds | `./gradlew :app:assembleDebug :app:assembleRelease` | Debug APK 11.5 MB, signature valid. Release APK 2.2 MB, unsigned. |
| iOS | | **Not compiled.** Only its models and addresses are checked against real answers. |

### What the server tests prove

- Every route against every role: visitors, customers and 12 staff roles reach only what their permissions say
- A customer cannot read another customer's records, internal notes or unreleased quotations
- Enquiry to lead to quotation to acceptance to order to delivery
- Sourcing request to supplier quotations to approval to purchase order to goods received
- Website page from draft to review, approval, schedule, publication and rollback, checked on the built page
- Products hidden until confirmed. Campaign to manual publication to typed-in results. Ticket to resolution.
- Every report runs, exports and matches the records
- Backup restored into an empty database, files included
- Uploads judged by content, links that work once, blocked password guessing, an audit log that cannot be changed

### Lighthouse, public website

Local, simulated throttling, median of three runs, with nothing else running. Lab results, not real visitors.

| Page | Mobile | LCP | CLS | Desktop |
|---|---|---|---|---|
| Home | 99 | 1.66s | 0 | 100 |
| Grain Storage | 100 | 1.51s | 0 | 100 |
| Learn | 98 | 2.18s | 0 | 100 |
| Contact | 100 | 0.75s | 0 | 100 |
| Hermetic bag guide | 99 | 0.75s | 0 | 100 |

Accessibility, best practices and SEO are 100 on all five. A run while the computer was busy gave 87 to 96 on mobile, so slow phones will score lower than this table.

## Defects found by testing and fixed

| Defect | Fix |
|---|---|
| Backup asked for a second connection while holding the first, so it could wait forever on the production driver | Uses one connection |
| The deployed function would have missed a file it reads | Listed in `netlify.toml`, with a test |
| The build left out two site icons | Copied, with a test |
| A half-written article could be lost by clicking away | Asks first |
| When a session ended, the sign-in form was replaced by an error | Sign-in stays |
| Fast clicking in the customer area could show the wrong page | Screens are drawn in turn |
| "Ask for changes" was the main button when reviewing | Approve comes first |
| Apps showed yesterday's date for things done just after midnight | Uses the reader's own day |

## Not tested

- **Hosted PostgreSQL.** The production driver was tested over the PostgreSQL protocol against the embedded database, not against a provider, with its encryption, pooling and limits.
- **Netlify Functions and bundling.** The function files were loaded and called locally. The npm registry could not be reached, so Netlify's own bundler and `npm audit` were not run for the platform.
- **Sending email.** No service is connected.
- **Phones.** Android ran on no phone or emulator. The smaller release build was never opened. iOS was not compiled.
- Firefox, Safari, screen readers. axe finds only some problems, so this is no claim of full WCAG 2.2 AA conformance.
- Many people at once, and very large amounts of data
- An independent security test
- Accuracy of technical advice by a grain specialist

Known small limit: the server counts days in UTC, so "overdue" and "expired" change at 03:00 in Kenya.

## Earlier: the first website, 27 and 28 December 2026

### Defects found on the first website

| Defect | Fix |
|---|---|
| Drying guide 360px too wide on a phone, because its table stretched the page | The article column can now shrink; the table scrolls by itself |
| Learn page 16px too wide at 320px | Filters can shrink |
| Homepage lost its only `h1` when another hero tab was selected | One permanent `h1`; tab titles are `h2` |
| Logo's accessible name did not match its visible text | Name now comes from the text |
| Product pages did not mark the current page in the menu | Added by the sync script |
| Focus could miss a menu opened a moment earlier when reduced motion was on | Panel becomes focusable immediately |
| Alerts table cut off at desktop width | Given the full page width |

### Live site, after deploying `8e5fc2e` on 27 December 2026

| Check | Result |
|---|---|
| CSS, JavaScript, sitemap and robots.txt | Identical to the commit |
| All 22 public pages in Chrome at 1440px | Loaded with no console, policy or HTTP errors and no third-party requests |
| Unknown addresses | Site's own 404 page, status 404 |
| `/README.md`, `/docs/`, `/tools/`, `/partials/` files | 404 |
| Security and font cache headers | Present as configured |
| Enquiry form | Working since 28 December 2026. A test sent through the live Contact page was accepted (200), and the site owner confirmed that it reached both Netlify and the notification inbox. An unregistered form name still gets 404. |
| Lighthouse | No usable result. The test machine's connection was dropping, for other websites too. |

`/readme.md` in lower case is still served, because Netlify ignores letter case for files but not for redirects. The file holds nothing private.

### Confirmed on the live host before deploying

- Posting an unregistered form name to the current site returns 404 with `x-nf-request-id`, which the form relies on to detect failure.
- v1.0 served `README.md` and `_navbar-reference.html` to the public.
