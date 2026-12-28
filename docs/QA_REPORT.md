# QA report

Run on 27 December 2026 on Windows 11 with Node.js 26.15.0 and Chrome 159, against the **local preview**, which applies the headers and blocked paths from `netlify.toml`. Checks on the live site are listed separately below.

## Results

| Check | Result |
|---|---|
| Static checks (`npm run check`) | Pass: 23 pages, 1,404 links, 105 images |
| Browser tests (`npm test`) | Pass: 25 of 25 |
| axe-core, WCAG 2.2 A and AA plus best practice | No violations on 23 pages at 1440px and 375px, or with menus open, form errors showing and each hero tab selected |
| `npm install` audit | 0 known vulnerabilities |
| External links | 36 of 38 opened, some on a second try. `oar.icrisat.org/9616` timed out and the Uganda National Bureau of Standards PDF refused the automated request. Open those two by hand. |

### What the browser tests cover

- All 23 pages at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920px: no sideways scrolling, nothing outside the screen, controls at least 24px
- 200% zoom and wider text spacing
- No console errors, policy violations, failed requests, third-party requests or broken images
- Menus by mouse, keyboard and touch; focus return; skip link; sticky header; anchors
- Hero tabs, content tabs, carousel, counters, Learn filters
- Form: required and invalid fields, exact data posted, success, unregistered form (404), a server that answers 200 without storing, offline, slow server, double click, prefilled links
- No JavaScript, and reduced motion
- 404 page, clean addresses, blocked paths, security headers

### Lighthouse

Local, simulated throttling, median of three runs. Lab results, not field Core Web Vitals.

| Page | Mobile performance | LCP | CLS | TBT | Desktop performance |
|---|---|---|---|---|---|
| Home | 96 | 1.66s | 0 | 230ms | 100 |
| Grain Storage | 99 | 1.51s | 0 | 144ms | 100 |
| Learn | 95 | 1.89s | 0 | 254ms | 100 |
| Contact | 100 | 0.76s | 0 | 67ms | 100 |
| Hermetic bag guide | 100 | 0.76s | 0 | 88ms | 100 |

Accessibility, best practices and SEO scored 100 on all five pages in both modes. Some runs failed with a Chrome trace error (`NO_NAVSTART`); they contained no data and were repeated automatically.

## Defects found by testing and fixed

| Defect | Fix |
|---|---|
| Drying guide 360px too wide on a phone, because its table stretched the page | The article column can now shrink; the table scrolls by itself |
| Learn page 16px too wide at 320px | Filters can shrink |
| Homepage lost its only `h1` when another hero tab was selected | One permanent `h1`; tab titles are `h2` |
| Logo's accessible name did not match its visible text | Name now comes from the text |
| Product pages did not mark the current page in the menu | Added by the sync script |
| Focus could miss a menu opened a moment earlier when reduced motion was on | Panel becomes focusable immediately |
| Alerts table cut off at desktop width | Given the full page width |

## Live site, after deploying `8e5fc2e` on 27 December 2026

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

## Confirmed on the live host before deploying

- Posting an unregistered form name to the current site returns 404 with `x-nf-request-id`, which the form relies on to detect failure.
- v1.0 served `README.md` and `_navbar-reference.html` to the public.

## Not tested

- Replying to a notification email, which should go to the visitor
- Live performance, and the live site at phone sizes
- Firefox, Safari and physical phones. Phone checks used Chrome with a small screen and touch.
- Screen readers. axe finds only some accessibility problems, so this is not a claim of full WCAG 2.2 AA conformance.
- Field Core Web Vitals, which need real visitors
- Accuracy of technical advice by a grain specialist
