# Design system

For the logo, its versions and rules, see [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md).

Everything is in `css/style.css`, in 16 numbered sections. Tokens are at the top.

## Colour

| Token | Value | Use |
|---|---|---|
| `--green` | `#1A5C2B` | Primary actions on light, links, rules |
| `--orange` | `#E87722` | Primary action on dark, small accents |
| `--dark` | `#0D1B0F` | Hero, monitoring panel, footer |
| `--grey` | `#F5F5F5` | Alternate sections |
| `--text-dark`, `--text-mid` | `#1A1A1A`, `#4A4A4A` | Headings, body |
| `--orange-deep` | `#A84B08` | Orange **text** on light backgrounds |

Brand orange does not have enough contrast for text on white, and white text on orange fails too. Use `--orange-deep` for the first and dark text for the second.

## Type

Inter, self-hosted as one variable file. Sizes run from `--step--1` to `--step-4`, and headings scale with the screen. Body text is 17px, article text 18px with lines up to 68 characters. The font file covers Latin only: check it before adding a language outside that range.

## Layout

- `.container` sets the page width, `.section` the vertical rhythm (`--section`)
- `.split` for two columns, `.columns` for ruled lists of short points
- `.section-head` for a heading with supporting text
- The desktop menu starts at 1025px. Other breakpoints follow the content.

## Components

| Component | Class or attribute |
|---|---|
| Buttons | `.btn` with `--primary` (light), `--accent` (dark), `--ghost`, `--outline` |
| Text link | `.text-link` |
| Home hero, page hero | `.hero`, `.page-hero` |
| Product entry | `.product` |
| Tabs | `[data-tabs]` |
| Carousel | `[data-carousel]` |
| Article teaser | `.teaser` |
| Table | `.table-wrap > .table`, which scrolls by itself on small screens |
| Monitoring panel | `.monitor`, always labelled as sample data |

## Rules

- No `style` attributes or inline scripts: the security policy blocks them.
- Separate content with space and thin rules rather than boxes and shadows.
- Motion is short and never loops. It is off for visitors who ask for reduced motion.
- Every control needs a visible focus outline and at least a 24px target; most are 44px or more.
- Photographs need a caption when a reader could mistake them for Kolman Grains equipment.

## Admin, customer area and apps

| | Admin and customer area | Android | iOS |
|---|---|---|---|
| Tokens | `platform/admin/admin.css` | `Theme.kt` | `Parts.swift` |
| Shared parts | `platform/admin/ui.js` | `Parts.kt` | `Parts.swift` |

The same green, orange, dark and Inter are used everywhere. Corners are 6px. The buttons follow each platform's own habits: system back, system pickers, system text size.

- Status is always written in words. Colour only supports it.
- Empty lists say what will appear there and offer the next step.
- Errors say what happened and what to do, next to the field where possible.
- Touch targets are at least 44pt on iOS and 48dp on Android.

## Marketing creative

`marketing/render.mjs` draws every file from the same tokens: one idea per picture, one large line of text, line drawings instead of stock photographs, and the KG mark in the same corner. The renderer refuses text that does not fit.
