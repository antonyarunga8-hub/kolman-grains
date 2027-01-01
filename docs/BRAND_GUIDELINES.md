# Brand guidelines

![Kolman Grains logo on white, dark and green, with the symbol, icons and colours](../assets/brand/previews/brand-preview.jpg)

**Status:** designed on 31 December 2026 and used throughout the software. The client has not approved it yet, and no trade mark search has been done. Do both before printing anything in quantity or registering it.

## The idea

The symbol is a **K** made of two things the company works with.

- **The stem is a grain silo:** a domed column. The two gaps are level marks, for storage that is measured.
- **The arms are two maize kernels,** one orange and one green, which meet at the silo.

Everything is flat and built on straight edges and simple curves, so it can be cut, embroidered or printed in one colour. There is no slogan.

## Versions

| Version | File in `assets/brand/logos/` | Use it for |
|---|---|---|
| Primary | `kolman-grains-primary` | First choice where there is room: documents, email, signs. Carries the full company name. |
| Horizontal | `kolman-grains-horizontal` | Headers and other low, wide spaces |
| Stacked | `kolman-grains-stacked` | Square or tall spaces |
| Symbol | `kolman-grains-symbol` | App icons, profile pictures, and places that already say the name |
| Reversed | any of the four with `-reversed` | Dark and green backgrounds |
| One colour, dark | `kolman-grains-monochrome` | Stamps, fax, engraving, orange backgrounds |
| One colour, white | `kolman-grains-white` | One-colour print on dark |

The favicon has a solid silo without the gaps, because gaps blur at 16 pixels. That is the only place for it.

## The name

Write **KOLMAN GRAINS**, or **KOLMAN GRAINS ENGINEERING LTD** in full. In running text: Kolman Grains, Kolman Grains Engineering Ltd. Do not shorten it to KG, and do not add a slogan to the logo.

## Colours

| Colour | Value | Use |
|---|---|---|
| Green | `#1A5C2B` | Silo, lower kernel, main brand colour |
| Orange | `#E87722` | Upper kernel, accents |
| Dark | `#0D1B0F` | Lettering, dark backgrounds |
| White | `#FFFFFF` | Backgrounds, reversed logo |
| Light grey | `#F5F5F5` | Alternate backgrounds |
| Text | `#1A1A1A`, `#4A4A4A` | Headings, body |
| Deep orange | `#A84B08` | Orange **text** on white, where the brand orange is too pale to read |
| Pale green | `#A9C9B0` | "ENGINEERING LTD" in the reversed logo |

Contrast against its background: green on white 8.05, dark on white 17.78, orange on dark 6.01. Orange on white is only 2.96 and orange on green 2.72, so never use those pairs for text. In the logo the orange kernel is always beside the silo and the name, so nothing is lost if it is hard to see.

The values are for screens. Ask the printer for matched print colours and approve a proof.

## Type

**Inter**, ExtraBold for KOLMAN GRAINS and SemiBold, widely spaced, for ENGINEERING LTD. The lettering in the files is outlines, so no font is needed to open them. Inter is free under the SIL Open Font License, and the licence is in `fonts/Inter-LICENSE.txt`.

## Clear space and smallest sizes

Keep an empty margin on every side as wide as **the silo stem**.

| Version | Smallest on screen | Smallest in print |
|---|---|---|
| Primary | 180px wide | 40mm wide |
| Horizontal | 120px wide | 25mm wide |
| Stacked | 90px wide | 22mm wide |
| Symbol | 24px high | 7mm high |
| Favicon | 16px | Not for print |

Below the primary logo's size, ENGINEERING LTD cannot be read. Use the horizontal version instead.

## Backgrounds

| Background | Version |
|---|---|
| White, light grey, pale green | Full colour |
| Dark, brand green | Reversed |
| Orange | One colour, dark |
| Photograph | On a plain panel beside or over the photograph, not straight on it |

## Do not

- Stretch, tilt, outline or add a shadow or gradient
- Change the colours, or swap the kernels' colours
- Retype the name in another font, or rearrange the parts
- Put the full-colour logo on green, dark or a busy photograph
- Put it in a box or badge, except the app icon and profile picture supplied
- Show it twice in the same view
- Save it as JPEG when it needs a transparent background, or enlarge a PNG. Use the SVG.

## File formats

| Format | For |
|---|---|
| SVG | Websites, print, signs, anything that must scale |
| PNG | Office documents, email, social media. Transparent background. |
| JPG | Only where PNG is refused. `kolman-grains-primary.jpg` is on white, `…-on-dark.jpg` on dark. |
| ICO | Older browsers and Windows |

## Where the files are

| Place | Files |
|---|---|
| Master set | `assets/brand/` |
| Website, admin, customer area, email | `images/brand/` |
| Browser icons | `favicon.ico`, `favicon.svg`, `favicon-32.png`, `apple-touch-icon.png` in the repository root |
| Quotation PDF | `platform/server/brand.mjs`, drawn as shapes |
| Marketing creative | `marketing/render.mjs`, drawn from the same shapes |
| Android | `android/app/src/main/res/drawable/ic_mark.xml`, `ic_mark_mono.xml`, `logo.xml` |
| iOS | `AppIcon`, `Mark` and `Logo` in `ios/App/Assets.xcassets` |

**To change the logo,** edit the shapes in `tools/brand.mjs` and run `node tools/brand.mjs`. It writes all of these except the creative, which needs `node marketing/render.mjs`, and `images/social-share.jpg`, which was composed once.

For screen colours, type sizes and components, see [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md).
