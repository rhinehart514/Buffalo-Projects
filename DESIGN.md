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
    fontSize: 30px
    fontWeight: 500
    lineHeight: 1.15
    letterSpacing: -0.01em
  page:
    fontFamily: "Funnel Display"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.2
    letterSpacing: -0.01em
  number:
    fontFamily: "Funnel Display"
    fontSize: 24px
    fontWeight: 500
    lineHeight: 1.15
  title:
    fontFamily: "Funnel Display"
    fontSize: 16px
    fontWeight: 500
    lineHeight: 1.3
    letterSpacing: -0.01em
  body:
    fontFamily: "Funnel Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: "Funnel Sans"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.3
  meta:
    fontFamily: "Funnel Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
  micro:
    fontFamily: "Funnel Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.3
rounded:
  tag: 4px
  control: 6px
  well: 8px
  menu: 10px
  card: 10px
  pill: 9999px
spacing:
  unit: 4px
  gutter: 16px
elevation:
  card: "0 0 0 1px rgba(0, 0, 0, 0.08)"
  float: "0 0 0 1px rgba(0, 0, 0, 0.08), 0 4px 16px rgba(0, 0, 0, 0.08)"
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

A record people check facts against, drawn in Linear's geometry (Jacob, 2026-12-14): flat surfaces on hairlines, small radii, a compact scale, one blue. Buffalo shows up in the content and on home, not in decoration.

## Source

`apps/web/src/styles/foundations.css` is the only place a design value is written, and the list of every token with what it is for. Its `@theme` resets Tailwind's defaults, so every class names a value from that file or does not compile. `apps/web/src/tokens/foundations.ts` mirrors the colors for email, Open Graph images, the manifest and map paint; `foundations.test.ts` fails if they drift. The front matter above is a summary for design tools; when it disagrees with `foundations.css`, the CSS wins. How the code uses these is in the `design-system` skill. Jacob's verdicts on rendered screens are the reference for taste; read them before design work.

## Rules

1. Light only. No dark theme, no `dark:` variants, no dark surface. Exception: `DeadlineTile`, the ink countdown a deadline gets (decided 12/10); nothing else is drawn on ink.
2. Flat, edged by hairlines (2026-12-14, replacing 12/08's elevation). A card, a plate and the page pane are white with a 1px hairline (`shadow-card`, a ring, over `border: 1px solid transparent` so forced-colors mode still draws the edge); hovering one that opens something darkens the ring (`shadow-card-hover`). Only what floats casts a shadow: menus, popovers, drawers, modals and toasts on `shadow-float`. A 1px `line` divides rows, table cells, inputs and selected edges. Controls are flat fills. No glow, no gradient.
3. Small radii: `tag` 4, `control` 6, `well` 8, `menu` and `card` 10. A nested radius is the outer minus the inset between them (a segmented track is `well` 8 around 4px thumbs at 4px; a menu is `menu` 10 around 4px items at 6px). Past 24px of inset they are separate surfaces. `pill` only for avatars and dots.
4. Blue has two jobs. `action` fills primary buttons; `live`, `link` and `live-tint` mark what is live and what you can follow. Nothing else is blue. The rocket's own sky blue, `brand`, is the mark's color only. `live` (#0A84FF) is for dots, lines and halos; live text is `link`.
5. Status color is a dot and a border. Warning text is `warn-ink`; error text is `error-ink`.
6. `ink-3` reads on `card` and `canvas`. Inside a `well`, metadata uses `ink-2`.
7. Type. Funnel Display at 500 (`font-display`) for page titles, section titles and numbers, never synthesised bold. Funnel Sans (`font-sans`) at 400 and 500 for everything else, labels included: a label is `text-micro` 12, sentence case, no tracking. Nothing is set in capitals. Geist Mono (`font-mono`) only for figures in a column. Figures are tabular, except that the display face's tabular figures widen spaces and punctuation, so `h1`, `h2` and `.font-display` reset `font-variant-numeric` to normal.
8. Focus is `shadow-focus` on `:focus-visible` only, never on static tags or mouse clicks.
9. Motion: `--duration-micro` for hover and press, `--duration-snap` with `ease-snap` for switches, `--duration-settle` with `ease-settle` for drawers and modals entering, `--duration-exit` with `ease-exit` for leaving. Reduced motion keeps the durations, so fades and colour changes still ease, and drops travel: transform, size and position land at once (`globals.css`). Nothing pulses.
10. Imagery: the halftone grain elevators sit on home only; a list never opens on a photo or a stat block. A record may carry its place's photo in colour. A photo carries a 1px `outline` edge inset by 1px; a logo or mark on transparency takes none.
11. A `:hover` style sits inside `@media (hover: hover)`, so a tap on touch never leaves it stuck.
12. A line measure is `calc(60 * var(--ch))` (Funnel Sans) or `calc(16 * var(--ch-display))` (Funnel Display), never a bare `ch`: `ch` is read from whichever face has loaded, so a bare measure rewraps when the web font arrives.
13. Shadcn's scale (2026-12-11): type 12/14/16/24/30, controls `--size-control` 32 (small buttons, chips, sidebar items), `--size-input` 36 (buttons and fields), `--size-cta` 40, `--size-row` 40 (a table row), `--size-header` 48 (the page bar), `--size-touch` 44 (the phone floor). Space is Tailwind's 4px scale at the steps 1, 2, 3, 4, 5, 6, 8 and 12.

## Layouts

Four, and every route is one of them or exempt on purpose (`apps/web/scripts/route-layouts.mjs`). All sit in one frame, Linear's at shadcn's scale (2026-12-11): from 1024px a 256px sidebar sits flush on `well` and the page is one white pane inset 8px beside it on its hairline; below that a top bar. Every page opens with the page bar, 48px across the pane and sticky, its line running edge to edge. Inside the pane: `--page-gutter` (16 to 24) on both sides, `--page-top` under the bar, `--page-bottom` 64 below, `--page-section` 32 between sections, a `--page-rail` 320 rail `--page-rail-gap` 24 from the column from 1024px, running text to `--page-measure` 70ch, the frame stopping at `--page-max` 1440, except a list with columns, which fills the pane as Linear's does. Search lives in the sidebar on a desktop and in a bar at the foot on a phone; a page with its own field (`data-shell-bar`) hides both. The sidebar has two halves (12/14): yours on top, Buffalo's places under a "Buffalo" label. Signed out, yours is Start a project and Saved. Signed in, it is the one raised card on the well (who you are, and the last 28 days as dots, one per day a connected source saw work, today ringed), then Your projects with each project under it (its last 7 days as smaller dots, greyed after 14 quiet days), Sources and Saved. The dots are the brand's, the same ones the rocket and the skylines are drawn in; a dot is only ever a sourced day.

- **Index**: a list. The page bar names it with its counts (one count on a phone), one line under it, chips, then rows (`IndexRows` of `IndexRow`s on one plate, each opening the record's Detail page), with facts in the rail. A list with columns is a Grid with no plate, whose row opens the record in a Peek beside it; its checkboxes show on hover until a row is picked.
- **Detail**: one record, its column and a sticky side rail. `ReadPage` is Detail without its rail, for reports, guides and docs.
- **Workspace**: signed in, master-detail: the list left, the item right (`ProfileShell`).
- **Form**: one task in one centred column, no box: narrow 480, default 680, wide 1000.

The bar, title and content start on the gutter; only Form centres. A record's bar holds its trail and its title opens the pane under it. The page title is `text-page`; a section heading is `text-title`, with no band behind it and no inset.
