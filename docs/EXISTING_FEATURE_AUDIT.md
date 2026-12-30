# Feature audit

This lists what the first version (v1.0) contained and what happened to it, then what the platform added.

Baseline: commit `66d518a`, branch `main`, 14 tracked files, clean working tree. Recover anything from it with `git show 66d518a:<path>`.

## State on arrival

| Area | Found | Now |
|---|---|---|
| Pages | Home and 8 content pages | Kept and rebuilt, plus 10 articles, privacy, image credits, thank you, 404 |
| Header and footer | Copied into 9 files; `_navbar-reference.html` as a master | `partials/` and sync script; reference file removed |
| Desktop menus | Hover only | Hover, click, touch and keyboard |
| Mobile menu | Submenus and the Inquire button hidden | Every link reachable |
| Links | Most footer links and many buttons were `#` | No placeholder links, enforced by a test |
| Enquiry form | A click handler showed success and **sent nothing** | Posts to Netlify Forms, reports real result |
| Images | No `images/` folder; missing files hidden by script; emoji and gradients instead | 23 licensed photographs, credited |
| SEO | No descriptions, canonical, social tags, sitemap, favicon or 404 | All present |
| Accessibility | Clickable spans, focus outline removed, auto-moving carousel without pause, no reduced-motion support | Fixed; see the QA report |
| Fonts | Google Fonts | Self-hosted |

## Removed, and why

Nothing below had evidence in the repository, and a web search for the company name found no such company. Each can return once the client supplies proof.

| Removed | Reason |
|---|---|
| Company totals: 40+ countries, 2M+ farmers, 30% reduction, 25+ years, 12M bags, 480M litres, 1.2M tonnes | Unverified. Replaced with cited FAO and World Bank figures labelled as sector data. |
| Four named leaders | Could not be verified as real people |
| ISO 9001 and 14001, KEBS, FAO and PICS marks | Claiming a certification that is not held is a legal risk |
| FAO, WFP and USAID partnerships | Unverified |
| Three testimonials | Unverified, and attributed to named people |
| Case studies (Kakamega, Mbeya, Amhara, Nakuru, Uganda) | Read as real client work. Replaced with published research and stories labelled as illustrative. |
| Product models and specification tables (TMS6000, TMS2000, Moisture Meter 5, C-Pro and others) | Unverified; the old README says this content came from another supplier's site |
| Impact Report 2025, take-back scheme, recycling targets, delivery times, training durations | Unverified |
| Phone, P.O. Box, Upper Hill office, `@kolmangrains.com` addresses | The number and box look like placeholders. `kolmangrains.com` does not exist in DNS, so the addresses cannot receive mail. |
| Language switch, newsletter box, social icons | Did nothing. No translation, mailing list or accounts supplied. |
| Trade mark symbols, such as "Bubble Dryer™" | See the trade mark note in the content inventory |

## State before the platform: commit `27aebaa`

A finished static website with a working Netlify enquiry form. It had no database, sign-in, admin, CRM, CMS, products, orders, support, marketing tools or apps.

| Kept unchanged | Changed |
|---|---|
| All 23 pages, their addresses, text and design | Pages gained `data-cms` keys, which visitors do not see |
| The Netlify form and its notification email | Each submission is also copied to the CRM once a database is connected |
| Security headers | Publishing now goes through `dist/` instead of the repository root |
