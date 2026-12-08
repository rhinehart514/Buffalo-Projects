---
version: alpha
name: Buffalo Projects
description: The live, sourced record of Buffalo's builders, companies and opportunities, readable by people and agents.
colors:
  canvas: "#F9FAFC"
  card: "#FFFFFF"
  well: "#F2F5F7"
  hover: "#EAEEF1"
  ink: "#10171D"
  ink-2: "#46515B"
  ink-3: "#626D78"
  inverse: "#FFFFFF"
  brand: "#51ABF6"
  brand-on: "#F5F4EF"
  line: "rgba(10, 23, 35, 0.10)"
  line-strong: "rgba(10, 23, 35, 0.17)"
  line-active: "rgba(4, 109, 206, 0.32)"
  action: "#046DCE"
  action-hover: "#0462B9"
  action-pressed: "#0355A6"
  link: "#0462B9"
  live: "#0887EF"
  live-tint: "rgba(8, 135, 239, 0.09)"
  success: "#279F50"
  success-ink: "#167337"
  warn: "#C16F03"
  warn-ink: "#8C4F02"
  error: "#E6443D"
  error-ink: "#AE2322"
typography:
  hero:
    fontFamily: "Archivo Narrow"
    fontSize: 48px
    fontWeight: 600
    lineHeight: 1.0
    letterSpacing: -0.01em
  page:
    fontFamily: "Archivo Narrow"
    fontSize: 36px
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: -0.01em
  number:
    fontFamily: "Archivo Narrow"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 1.0
  title:
    fontFamily: "Archivo Narrow"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.01em
  body:
    fontFamily: "Public Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
  control:
    fontFamily: "Public Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.25
  meta:
    fontFamily: "Public Sans"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.4
  micro:
    fontFamily: "Public Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0.04em
rounded:
  tag: 4px
  control: 6px
  well: 6px
  menu: 8px
  card: 8px
  pill: 9999px
spacing:
  unit: 4px
  gutter: 16px
elevation:
  float: "0 0 0 1px rgba(10, 23, 35, 0.10), 0 8px 24px -6px rgba(10, 23, 35, 0.16)"
  focus: "0 0 0 1px #046DCE, 0 0 0 4px rgba(8, 135, 239, 0.25)"
components:
  page:
    backgroundColor: "{colors.canvas}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.card}"
  card-edge:
    textColor: "{colors.line}"
  well:
    backgroundColor: "{colors.well}"
    rounded: "{rounded.well}"
  button:
    backgroundColor: "{colors.action}"
    textColor: "{colors.inverse}"
    typography: "{typography.control}"
    rounded: "{rounded.control}"
  button-hover:
    backgroundColor: "{colors.action-hover}"
  button-pressed:
    backgroundColor: "{colors.action-pressed}"
  button-secondary:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
  button-secondary-hover:
    backgroundColor: "{colors.well}"
  field:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.control}"
  tag:
    textColor: "{colors.ink-2}"
    typography: "{typography.meta}"
    rounded: "{rounded.tag}"
  menu:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.menu}"
  page-heading:
    typography: "{typography.page}"
  section-heading:
    typography: "{typography.title}"
  link:
    textColor: "{colors.link}"
  status-live:
    textColor: "{colors.link}"
    backgroundColor: "{colors.live-tint}"
  status-warning:
    textColor: "{colors.warn-ink}"
  status-error:
    textColor: "{colors.error-ink}"
---

# Buffalo Projects

A record people check facts against. The interface is a precise instrument: flat surfaces, 1px lines, one blue for what you can do and what is live.

## Source

`apps/web/src/styles/foundations.css` is the only place a design value is written. Its `@theme` resets Tailwind's defaults, so every class names a value from that file or does not compile. `apps/web/src/tokens/foundations.ts` mirrors the colors for email, Open Graph images, the manifest and map paint; `foundations.test.ts` fails if they drift. This file describes those tokens; when it disagrees with `foundations.css`, the CSS wins and this file is wrong.

## Rules

1. Light only. No dark theme, no `dark:` variants.
2. Hairline. Cards, controls and inputs are flat on a 1px `line`. A shadow (`shadow-float`) appears only on menus, popovers, drawers, modals and toasts.
3. One hue. Every color sits on hue 247, the sky of the rocket tile: the neutrals are that hue at low chroma, and brand, action, link and live are one blue ramp. Blue has two jobs: `action` fills primary buttons; `live`, `link` and `live-tint` mark what is live and what you can follow. Nothing else is blue. `brand` is the mark's color only.
4. `live` (#0887EF) is for dots, lines and halos only. Live text is `link`.
5. Status color is a dot and a border, and always ships with a word. Success text is `success-ink`, warning text `warn-ink`, error text `error-ink`. Success is green, never the live blue.
6. Every text color passes WCAG AA on `canvas`, `card`, `well` and `hover` (`foundations.test.ts`). Sources and check times are `ink-2`: provenance is the product, never the faintest text. `ink-3` is for counts and times that are not evidence.
7. Two faces. Archivo Narrow 600 (`font-display`) for names, titles and numbers, one weight, never synthesised bold. Public Sans (`font-sans`) at 400 and 500 for everything else. No monospace; figures are tabular in rows and tables.
8. Focus is `shadow-focus` on `:focus-visible` only, never on static tags or mouse clicks.
9. Motion: `--duration-micro` for hover and press, `--duration-snap` with `ease-snap` for switches, `--duration-settle` with `ease-settle` for drawers and modals entering, `--duration-exit` with `ease-exit` for leaving. Reduced motion sets them all to 0. Nothing pulses.

## Color

| Token                                               | Use                                                          |
| --------------------------------------------------- | ------------------------------------------------------------ |
| `canvas`                                            | Page ground                                                  |
| `card`                                              | A surface that holds one object                              |
| `well`                                              | Recessed data inside a card                                  |
| `hover`                                             | Row and quiet-button hover                                   |
| `scrim`                                             | Behind drawers and modals                                    |
| `ink` / `ink-2` / `ink-3`                           | Titles and values / body / handles, times, counts            |
| `inverse`                                           | Text on `action` and `ink` fills                             |
| `brand` / `brand-on`                                | The rocket tile (BuffaloMark) / its dots; never a UI color   |
| `line` / `line-strong` / `line-active`              | Default edge / edges that must hold and hover / selected row |
| `action` / `action-hover` / `action-pressed`        | Primary button states                                        |
| `link`                                              | Links and live text                                          |
| `live` / `live-tint` / `live-line`                  | Live dots and charts / live pill fill / live pill edge       |
| `success` · `success-ink` · `success-tint` · `success-line` | Success dot, text, fill, edge                         |
| `warn` · `warn-ink` · `warn-tint` · `warn-line`     | Warning dot, text, fill, edge                                |
| `error` · `error-ink` · `error-tint` · `error-line` | Error dot, text, fill, edge                                  |
| `heat-0` … `heat-5`                                 | Telemetry ramp: baseline, then five solid blues light to dark |
| `stage-idea` … `stage-paid`                         | Stage marks, always beside the Stage word                    |

## Type

| Class          | Face     | Size / line height           | Use                                    |
| -------------- | -------- | ---------------------------- | -------------------------------------- |
| `text-hero`    | Archivo Narrow | 36–48 / 1.0              | A person's or product's name in a hero |
| `text-page`    | Archivo Narrow | 30–36 / 1.05             | The one title a page is about          |
| `text-number`  | Archivo Narrow | 32 / 1.0                 | Hero metrics                           |
| `text-title`   | Archivo Narrow | 22 / 1.15                | Section and card titles                |
| `text-body`    | Public Sans | 15 / 1.55                   | Reading text and row titles            |
| `text-control` | Public Sans | 14 / 1.25                   | Buttons, controls, technical strings   |
| `text-meta`    | Public Sans | 13 / 1.4                    | Metadata, sources and tags             |
| `text-micro`   | Public Sans | 11 / 1.2, +0.06em, uppercase | Section labels                         |

Weights: `font-normal` (400) and `font-medium` (500). Leading: `leading-tight` 1.1, `leading-snug` 1.2, `leading-ui` 1.3, `leading-body` 1.5. Tracking: `tracking-display` −0.005em, `tracking-micro` 0.06em.

## Space and size

Tailwind's 4px spacing (`p-4` is 16px). Use the steps 1, 2, 3, 4, 5, 6, 8 and 12. Control heights: `--size-tag` 24, `--size-control` 32, `--size-input` 36, `--size-cta` 40, `--size-touch` 44 (the phone floor). Fixed widths: `max-w-rail` 320, `max-w-drawer` 440, `max-w-modal` 480, `max-w-prose` 680, `max-w-reading` 1000, `max-w-page` 1440. A line measure is `calc(60 * var(--ch))` or `calc(16 * var(--ch-display))`, never a bare `ch`: `ch` is read from whichever face has loaded, so a bare measure rewraps when the web font arrives.

## Shape and depth

Radii: `rounded-tag` 4, `rounded-control` 6, `rounded-well` 6, `rounded-menu` 8, `rounded-card` 8, `rounded-pill`. A nested radius is the outer radius minus the padding between them. Shadows: `shadow-float`, `shadow-knob` (switch knob) and `shadow-focus`, and nothing else.

## Layouts

Four, and every route is one of them or exempt on purpose (`apps/web/scripts/route-layouts.mjs`). All of them sit in one page frame: `--page-gutter` (16 to 48) on both sides, `--page-top` above, `--page-bottom` 120 below, a `--page-rail` 320 rail `--page-rail-gap` 48 from the column from 1024px, running text to `--page-measure` 70ch, the frame stopping at `--page-max` 1440. The ground is `canvas`.

- **Index**: a list. Crumbs, the title and a line of counts, then rows (`IndexRows` of `IndexRow`s on one white plate, each opening the record's Detail page), with facts in the rail. A list with columns is a Grid whose row opens the record in a Peek beside it.
- **Detail**: one record, its column and a sticky side rail. Read is Detail without its rail, for reports, guides and docs.
- **Workspace**: signed in, master-detail: the list left, the item right.
- **Form**: one task in one centred column, no box: narrow 480, default 680, wide 1000.

Crumbs, title and content start on the gutter; only Form centres. Crumbs are one line above the title that sticks under the shell. The page title is `text-page`; a section heading is `text-title`, with no band behind it.

## Layers

`--z-rail` 10, `--z-popover` 20, `--z-drawer` 30, `--z-modal` 40, `--z-toast` 50.
