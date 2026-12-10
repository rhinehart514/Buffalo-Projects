---
version: alpha
name: Buffalo Projects
description: The live, sourced record of Buffalo's builders, companies and opportunities, readable by people and agents.
colors:
  canvas: "#FAFAFB"
  card: "#FFFFFF"
  well: "#F4F4F5"
  hover: "#ECECEE"
  ink: "#09090B"
  ink-2: "#52525B"
  ink-3: "#71717A"
  inverse: "#FFFFFF"
  brand: "#51ABF6"
  brand-on: "#F5F4EF"
  line: "rgba(0, 0, 0, 0.07)"
  line-strong: "rgba(0, 0, 0, 0.13)"
  line-active: "rgba(0, 112, 243, 0.30)"
  action: "#0070F3"
  action-hover: "#0062D1"
  action-pressed: "#0055B8"
  link: "#0066E0"
  live: "#0A84FF"
  live-tint: "rgba(10, 132, 255, 0.08)"
  warn: "#D97706"
  warn-ink: "#B45309"
  error: "#DC2626"
  error-ink: "#B91C1C"
typography:
  hero:
    fontFamily: "Funnel Display"
    fontSize: 40px
    fontWeight: 400
    lineHeight: 1.08
    letterSpacing: -0.01em
  page:
    fontFamily: "Funnel Display"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.01em
  number:
    fontFamily: "Funnel Display"
    fontSize: 28px
    fontWeight: 400
    lineHeight: 1.1
  title:
    fontFamily: "Funnel Display"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.01em
  body:
    fontFamily: "Funnel Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: "Funnel Sans"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.3
  meta:
    fontFamily: "Funnel Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
  micro:
    fontFamily: "Funnel Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: 0.04em
rounded:
  tag: 6px
  control: 8px
  well: 10px
  menu: 12px
  card: 16px
  pill: 9999px
spacing:
  unit: 4px
  gutter: 16px
elevation:
  float: "0 12px 32px rgba(0, 0, 0, 0.10)"
  focus: "0 0 0 1px #0070F3, 0 0 0 4px rgba(10, 132, 255, 0.25)"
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

A record people check facts against. The interface is a precise instrument: cards that rise off the canvas, lines only where they divide, one blue for what you can do and what is live.

## Source

`apps/web/src/styles/foundations.css` is the only place a design value is written. Its `@theme` resets Tailwind's defaults, so every class names a value from that file or does not compile. `apps/web/src/tokens/foundations.ts` mirrors the colors for email, Open Graph images, the manifest and map paint; `foundations.test.ts` fails if they drift. This file describes those tokens; when it disagrees with `foundations.css`, the CSS wins and this file is wrong.

## Rules

1. Light only. No dark theme, no `dark:` variants.
2. Elevation separates, lines divide (decided 2026-12-08). A card rises off the canvas on `shadow-card`: a 1px ring, lift and depth, over `border: 1px solid transparent` so forced-colors mode still draws its edge. A card that opens something takes `shadow-card-hover` on hover. Menus, popovers, drawers, modals and toasts float on `shadow-float`. A 1px `line` stays only for structure: dividers, rows, table cells, inputs and selected edges. Controls are flat fills.
3. Blue has two jobs. `action` fills primary buttons; `live`, `link` and `live-tint` mark what is live and what you can follow. Nothing else is blue. The rocket's own sky blue, `brand`, is the mark's color only.
4. `live` (#0A84FF) is for dots, lines and halos only. Live text is `link`.
5. Status color is a dot and a border. Warning text is `warn-ink`; error text is `error-ink`.
6. `ink-3` reads on `card` and `canvas`. Inside a `well`, metadata uses `ink-2`.
7. One family, three cuts (2026-12-09). Funnel Display (`font-display`, 500 and 600) for names, titles and numbers, never synthesised bold. Funnel Sans (`font-sans`) at 400 and 500 for everything else. Geist Mono (`font-mono`) only for small uppercase labels and figures in a column; never for running text. Figures are tabular.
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
| `warn` · `warn-ink` · `warn-tint` · `warn-line`     | Warning dot, text, fill, edge                                |
| `error` · `error-ink` · `error-tint` · `error-line` | Error dot, text, fill, edge                                  |
| `heat-0` … `heat-4`, then `live`                    | Telemetry ramp: baseline gray, then blue at 15/35/55/75/100% |

## Type

| Class          | Face     | Size / line height           | Use                                    |
| -------------- | -------- | ---------------------------- | -------------------------------------- |
| `text-hero`    | Funnel Display | 40 / 1.08                    | A person's or product's name in a hero |
| `text-page`    | Funnel Display | 32 / 1.1                     | The one title a page is about          |
| `text-number`  | Funnel Display | 28 / 1.1                     | Hero metrics                           |
| `text-title`   | Funnel Display | 20 / 1.2                     | Section and card titles                |
| `text-body`    | Funnel Sans | 14 / 1.5                     | Reading text and row titles            |
| `text-control` | Funnel Sans | 13 / 1.3                     | Buttons, controls, technical strings   |
| `text-meta`    | Funnel Sans | 12 / 1.3                     | Metadata and tags                      |
| `text-micro`   | Funnel Sans | 11 / 1.2, +0.04em, uppercase | Section labels                         |

Weights: `font-normal` (400) and `font-medium` (500). Leading: `leading-tight` 1.1, `leading-snug` 1.2, `leading-ui` 1.3, `leading-body` 1.5. Tracking: `tracking-display` −0.01em, `tracking-micro` 0.04em.

## Space and size

Tailwind's 4px spacing (`p-4` is 16px). Use the steps 1, 2, 3, 4, 5, 6, 8 and 12. Control heights: `--size-tag` 24, `--size-control` 32, `--size-input` 36, `--size-cta` 40, `--size-touch` 44 (the phone floor). Fixed widths: `max-w-rail` 320, `max-w-drawer` 440, `max-w-modal` 480, `max-w-prose` 680, `max-w-reading` 1000, `max-w-page` 1440. A line measure is `calc(60 * var(--ch))` (Funnel Sans) or `calc(16 * var(--ch-display))` (Funnel Display), never a bare `ch`: `ch` is read from whichever face has loaded, so a bare measure rewraps when the web font arrives.

## Shape and depth

Radii: `rounded-tag` 6, `rounded-control` 8, `rounded-well` 10, `rounded-menu` 12, `rounded-card` 16, `rounded-pill`. A nested radius is the outer radius minus the padding between them. Concentric: where a surface sits inside another at an even inset, the outer radius is the inner radius plus the inset (a segmented track is `rounded-well` 10 around 6px thumbs at 4px; a menu is `rounded-menu` 12 around 6px items at 6px). Shadows: `shadow-card` (cards, the raised segment), `shadow-card-hover`, `shadow-float`, `shadow-knob` (switch knob) and `shadow-focus`, and nothing else. A photo carries a 1px `outline` color edge inset by 1px; a logo or mark on transparency takes none. A `:hover` style sits inside `@media (hover: hover)`.

## Layouts

Four, and every route is one of them or exempt on purpose (`apps/web/scripts/route-layouts.mjs`). All of them sit in one page frame: `--page-gutter` (16 to 48) on both sides, `--page-top` above, `--page-bottom` 120 below, `--page-section` 48 between one section and the next, a `--page-rail` 320 rail `--page-rail-gap` 48 from the column from 1024px, running text to `--page-measure` 70ch, the frame stopping at `--page-max` 1440. The ground is `canvas`.

- **Index**: a list. Crumbs, the title and a line of counts, then rows (`IndexRows` of `IndexRow`s on one white plate, each opening the record's Detail page), with facts in the rail. A list with columns is a Grid whose row opens the record in a Peek beside it.
- **Detail**: one record, its column and a sticky side rail. Read is Detail without its rail, for reports, guides and docs.
- **Workspace**: signed in, master-detail: the list left, the item right.
- **Form**: one task in one centred column, no box: narrow 480, default 680, wide 1000.

Crumbs, title and content start on the gutter; only Form centres. Crumbs are one line above the title that sticks under the shell. The page title is `text-page`; a section heading is `text-title`, with no band behind it.

## Layers

`--z-rail` 10, `--z-popover` 20, `--z-drawer` 30, `--z-modal` 40, `--z-toast` 50.
