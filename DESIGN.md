---
version: alpha
name: Buffalo Projects
description: The live, sourced record of Buffalo's builders, companies and opportunities, readable by people and agents.
colors:
  canvas: "#FFFFFF"
  card: "#FFFFFF"
  well: "#FFFFFF"
  hover: "#EFF6FF"
  ink: "#09090B"
  ink-2: "#52525B"
  ink-3: "#6A6A73"
  inverse: "#FFFFFF"
  brand: "#51ABF6"
  brand-on: "#F5F4EF"
  line: "#E4E4E7"
  line-strong: "#D4D4D8"
  line-active: "rgba(0, 112, 243, 0.30)"
  action: "#0070F3"
  action-hover: "#0062D1"
  action-pressed: "#0055B8"
  link: "#0066E0"
  live: "#0A84FF"
  live-tint: "#E8F2FF"
  warn: "#D97706"
  warn-ink: "#B45309"
  error: "#DC2626"
  error-ink: "#B91C1C"
typography:
  hero:
    fontFamily: "Cal Sans"
    fontSize: 32px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.025em
  page:
    fontFamily: "Cal Sans"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: -0.02em
  heading:
    fontSize: 20px
    lineHeight: 1.3
  number:
    fontFamily: "Cal Sans"
    fontSize: 24px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.02em
  title:
    fontFamily: "Cal Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: -0.012em
  lede:
    fontFamily: "Geist"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.55
  read:
    fontFamily: "Geist"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "Geist"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 1.5
  control:
    fontFamily: "Geist"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 1.3
  meta:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.35
  micro:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 1.35
rounded:
  mark: 2px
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
  card: "0 0 0 1px #E4E4E7"
  card-hover: "0 0 0 1px #D4D4D8"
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
    backgroundColor: "{colors.hover}"
  field:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.control}"
  tag:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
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
  status-warning:
    textColor: "{colors.warn-ink}"
  status-error:
    textColor: "{colors.error-ink}"
---

# Buffalo Projects

A record people check facts against, drawn in Linear's geometry (Jacob, 2026-12-14): flat surfaces on hairlines, small radii, a compact scale, one blue. Buffalo shows up in the content and on home, not in decoration.

## Source

`apps/web/src/styles/foundations.css` is the only place a design value is written, and the list of every token with what it is for. Its `@theme` resets Tailwind's defaults, so every class names a value from that file or does not compile. `apps/web/src/tokens/foundations.ts` mirrors the colors and motion values for email, Open Graph images, the manifest, map paint and Motion; `foundations.test.ts` fails if they drift. The front matter above is a summary for design tools; when it disagrees with `foundations.css`, the CSS wins.

Lead: canvas (Jacob, 2026-12-16: "get all of everything in the canvas and overriding the code"). The pen.dev canvas is the spec for every screen people see; code changes to match it. A screen or state the code has and the canvas doesn't is drawn into the canvas (imported from the running page, then designed there), never deleted for being missing. Where the canvas and the rules on this page disagree, the canvas wins ("the whole point of me designing the canvas right now is because that's what I want it to be", 12/16): its sizes, faces and colours go into `foundations.css`, and these rules and their tests are rewritten to say what the canvas does. Boards named Explore or Archive are not the spec. How the code uses these is in the `design-system` skill. Jacob's verdicts on rendered screens are the reference for taste: read them through the `design-verdicts` skill before design work (`design/verdicts/log.md`, local only, in the main checkout and absent in a fresh worktree).

## Rules

1. Light only. No dark theme, no `dark:` variants, no dark surface, and no black cards (Jacob, 2026-12-14): a deadline is a mono count in a row like any other figure.
2. Flat, edged by hairlines (2026-12-14). A card, a plate and the page pane are white with a 1px hairline (`shadow-card`, a ring, over `border: 1px solid transparent` so forced-colors mode still draws the edge); hovering one that opens something darkens the ring (`shadow-card-hover`). Only what floats casts a shadow: menus, popovers, drawers, modals and toasts on `shadow-float`, and one exception, the Needs you deck on Projects (Jacob, 2026-12-16: "ban the borders", "overlapped cards on the right side"), whose cards have no hairline and lift on `shadow-stack`. A 1px `line` divides rows, table cells, inputs and selected edges. No light gray fills (Jacob, 2026-12-15): the page, cards, wells and secondary buttons are all white, and a hairline, not a gray fill, gives a box its shape. No glow, no gradient.
3. Small radii: `mark` 2 for data marks (a bar, a swatch, a diagram unit), `tag` 4, `control` 6, `well` 8, `menu` and `card` 10. Every `border-radius` is one of these, `0`, `50%` for a true circle, or `inherit`. A nested radius is the outer minus the inset between them (a segmented track is `control` 6 around 4px thumbs at 2px, a tab list `well` 8 around them at 4px; a menu is `menu` 10 around 4px items at 6px). Past 24px of inset they are separate surfaces. `pill` only for avatars, dots, a switch and its thumb, a sheet's grab bar, and thin progress lines; never a button, chip or field.
4. Blue has two jobs. `action` fills primary buttons; `live`, `link` and `live-tint` mark what is live and what you can follow. The one exception is `hover`, a faint blue tint (#EFF6FF) for a hovered or selected row, chip or nav item, so those states are never gray. Nothing else is blue. The rocket's own sky blue, `brand`, is the mark's color only. The brand in a top bar, the sidebar and the footer is the rocket in 3D (`BuffaloProjectsMark`): a rendered still with no tile, never under 24px, that turns once when its link is hovered and keeps turning while a page loads; it is the only shaded object in the product. An agent's face stays the dot rocket on its tile. `live` (#0A84FF) is for dots, lines and halos; live text is `link`.
5. Status is a word in its tone (`StatusWord`): live and done in `link`, building in `warn-ink`, failed in `error-ink`, queued and idle in `ink-2`. No dot, pill or box, except `Freshness`, the mark beside a record. Warning text is `warn-ink`; error text is `error-ink`.
6. Every text token reads at 4.5:1 or more on every surface it can sit on, row hover included (`ink-3` is #6A6A73 so metadata passes inside a `well` and under a hovered row). `live` (3.65:1 on white) is never text and never a fill under text.
7. Type. Linear's interface scale (Jacob, 2026-12-15). What is scanned or pressed is 13: rows, cells, labels, buttons, nav and one-line notes (`text-body`, `text-control`). What is read is 15 at a looser 1.6 line: paragraphs, guide, report and about prose, answers under a question, empty-state and sheet sentences (`text-read`), and the line under a page title (`text-lede`). A list row's second line stays 13; a paragraph is 15. Titles are display sizes, tracked tighter as they grow: a section title 15 (`text-title`), a page title and a number 24 (`text-page`, `text-number`), the hero 32 (`text-hero`); each carries its own letter-spacing and line-height tokens. Cal Sans (`font-display`, one weight) for page titles, section titles and numbers, never synthesised bold. Geist (`font-sans`) at 400 and 500 for everything else, labels included: a label is `text-micro` 12, sentence case, no tracking. Nothing is set in capitals. Geist Mono (`font-mono`) only for figures in a column. Figures are tabular, except in the display face: its tabular figures widen spaces and punctuation, and Cal Sans's own space is drawn for 32px and runs 13px names together, so display text takes proportional figures and a wider word space (how, and what checks it, is in the `design-system` skill). Cal Sans is never below 15px: the page bar's title is Geist 13 like the trail beside it (2026-12-16).
8. Focus is `shadow-focus` on `:focus-visible` only, never on static tags or mouse clicks.
9. Motion: `--duration-micro` for hover and press, and with `ease-out` the default for a bare transition; `ease-drawer` for a sheet travelling its own height; `--duration-draw` (180) for a chart drawing in, `--duration-stagger` (40) between siblings, `--duration-stagger-row` (24) between chart rows; `--duration-snap` with `ease-snap` for switches, `--duration-settle` with `ease-settle` for drawers and modals entering, `--duration-exit` with `ease-exit` for leaving, `--duration-reveal` (400) for a one-time reveal meant to be watched (a sheet's contents, a diagram building), `--duration-ambient` (2s) with `ease-in-out` for a loop while something works or waits; slower beats are multiples of it. Every duration and curve is one of these; `linear` only where progress tracks time or scroll one to one. Reduced motion keeps the durations, so fades and colour changes still ease, and drops travel: transform, size and position land at once (`globals.css`). Nothing pulses, except an agent at work on a record right now (`AgentPresence`): its ring breathes, and stands still under reduced motion.
10. Imagery: pictures are photos, never printed as dots or filtered. The grain elevators photo sits on home only, with "Build it in Buffalo." and the start under them at `text-hero` and the week's three numbers on the same floor (home has no page bar); a list never opens on a photo or a stat block. A record may carry its place's photo. An event's cover shows as its host published it; with none, its day. A picture fades in once it has drawn, with no credit line under it (credits are on `/legal/credits`). A photo carries a 1px `outline` edge inset by 1px; a logo or mark on transparency takes none.
11. A `:hover` style sits inside `@media (hover: hover)`, so a tap on touch never leaves it stuck.
12. A line measure is written `calc(n * var(--ch))` (Geist) or `calc(n * var(--ch-display))` (Cal Sans), never a bare `ch`: `ch` is read from whichever face has loaded, so a bare measure rewraps when the web font arrives. Running text stops at `--page-measure` (70).
13. Sizes: type 12/13/15/20/24/32 (rule 7; 20 is `text-heading`), controls `--size-tag` 24 (extra-small buttons), `--size-control` 32 (small buttons, chips, sidebar items), `--size-input` 36 (buttons and fields), `--size-cta` 40, `--size-row` 40 (a table row), `--size-header` 48 (the page bar), `--size-touch` 44 (the phone floor). The signed-in screens (`/projects`, `/agents`, `/saved`, a project) are denser (Jacob, 12/18: "have buttons be smaller"): inside `data-density="compact"`, set once by `app/(profile)/layout.tsx`, small buttons, chips and icon buttons are 28, buttons and fields 32 and the large button 36, with a touch screen still at 44; the shell around them keeps the usual sizes. A switch is 36 by 20 everywhere, its off track in `line-strong` so it still reads as a switch, with a 44px hit area. Space is `calc(var(--spacing) * n)`, Tailwind's 4px base; 1, 2, 3, 4, 5, 6, 8 and 12 are the usual steps.

## Layouts

Four, and every route is one of them or exempt on purpose (`apps/web/scripts/route-layouts.mjs`). Three widths, and no others: a phone below 640 (`max-width: 639px`), a top bar below 1024 (`max-width: 1023px`), and the roomy desktop from 1280 (`min-width: 1280px`); a layout that depends on its own room rather than the window uses a container query. All sit in one frame, Linear's at shadcn's scale (2026-12-11): from 1024px a 256px sidebar sits flush on `well` and the page is one white pane inset 8px beside it on its hairline; below that a top bar. Every page opens with the page bar, 48px across the pane and sticky, its line running edge to edge. Inside the pane: `--page-gutter` (16 to 24) on both sides, `--page-top` under the bar, `--page-bottom` 64 below, `--page-section` 32 between sections, a `--page-rail` 320 rail `--page-rail-gap` 24 from the column from 1024px, running text to `--page-measure` 70ch, the frame stopping at `--page-max` 1440, except a list with columns, which fills the pane as Linear's does.

Search lives in the sidebar on a desktop, in the same place on every page: on a list without its own field it searches that list, and anywhere else the same box reads "Search Buffalo ⌘K" and opens ⌘K, which searches them all. A list that searches in a field of its own (Organizations and Funding, listed in `OWN_SEARCH`) gets "Search Buffalo ⌘K" in the sidebar instead of a second box. The board's own field is `IndexSearch`, which takes "/"; a route that renders it adds its path to `OWN_SEARCH`. On a phone (canvas, 12/17) the top bar holds a search glass that opens ⌘K and the menu, and a bottom tab bar (`PhoneBar`) holds five tabs, each an icon over its word (12/21): Projects first ("Start" until you have one), then Jobs, Events, Organizations and Funding. A sheet, its backdrop and its buttons always sit above the tabs; the search bar at the foot is the map's only, above the tabs.

Signed out, the sidebar's foot is one card: "Sign in to put your projects on this board." and a Sign in button. The sidebar has two halves (12/14): yours on top, Buffalo's places under a "Buffalo" label. Signed out, yours is Start a project and Saved. Signed in, it is the one raised card on the well (who you are, by name and picture, never letters in a tile; from the first project, the last 28 days as dots, one per day a connected source saw work, today ringed). With no project yet the places are Start a project and Saved; from the first, Projects with each project under it (its Stage glyph and its last 7 days as smaller dots, greyed after 14 quiet days), Agents and Saved. Until the page knows who is here, yours holds its room empty, never the signed-out places first. A place's count shows only when it isn't zero. Signed-in screens (Projects and its Sources view, a project, Agents, Saved) carry no site footer. Every other page ends in one, in three named groups: Build, Buffalo and About, its links named as the sidebar names them. The dots are the brand's, the same ones the rocket and the skylines are drawn in; a dot is only ever a sourced day.

- **Index**: a list. The page bar names it with its counts (one count on a phone), one line under it, chips, then rows on one plate, each opening the record's Detail page, with facts in the rail. The canvas's board (12/17) is the spec for every public list; `IndexPage` builds it (the `design-system` skill) and no route renders it yet: a page bar with the title, its purpose, the chips as one hairline group (pills on a phone), the stamp and one blue button; a lead row of four figures; the list's own filter field; a Cal Sans lead sentence with a legend of dots; then groups, each a head (title, count, how it's ordered) over edge-to-edge rows on hairlines: a 28px tile, the name over its meta line (its new part blue), a middle column (a DayStrip, a pay Tag, a time), a right column of one line over a quiet one, and one secondary button; past five rows a blue "Show 175 more employers". A list with columns has no plate, and its row opens the record in a Peek beside it; its checkboxes show on hover until a row is picked. Every name in its first column starts on one edge: a row that folds others carries its chevron after the name. Every list's chips are the one chip (32px, 13px words, its count after), and questions that narrow a list beyond its chips fold behind one more chip at the toolbar's end (Funding's "Which fit you") so the rows come first.
- **Detail**: one record, its column and a sticky side rail; without the rail it reads reports, guides and docs.
- **Workspace**: signed in, master-detail: the list left, the item right.
- **Form**: one task in one centred column, no box: narrow 480, default 680, wide 1000.

The bar, title and content start on the gutter; only Form centres. A record's bar holds its trail and its title opens the pane under it. The page title is `text-page`; a section heading is `text-title`, with no band behind it and no inset.

## Signed-in frame (Instrument, 2026-12-14)

Jacob picked the Instrument frame for every signed-in page: Projects and its Sources view, a project and its Peek, Agents and Saved. One frame so no page drifts; each page chooses only its body. Built from `components/patterns/Instrument` and `components/patterns/Chart`; their props are in `src/components/INDEX.md`.

1. **One head.** `PageBar`: title, a purpose of six words or fewer, the proof stamp, one blue button. On Projects, the first thing under it is Needs you (Jacob, 12/16), with no borders or row lines: on the left, how many are your move and every item as a quiet line (whose move, project and ask, how long it has waited); on the right, a deck of overlapped cards, the chosen item in front with its one move, Snooze and Previous/Next, up to three behind it, each 5% smaller and 12px lower. Choosing a line brings its card forward; a snoozed card slides off and the next comes up. On a phone the deck comes first. "Nothing needs you" when the list is empty. Fixed rules in `projectRecord/queue.ts`, never advice. Under it exactly one `LeadRow`: up to four `Figure`s (a label of three words or fewer, the number at 24 with a short unit and its small chart beside it, one quiet line under it saying what it counts; on a phone the figures scroll sideways on one line), or one `LeadSentence` built from data with one hero chart in the same slot. The lead row and the table run edge to edge across the pane on hairlines that line up their figures.
2. **Only these charts.** Day strip, line against usual, week bars, share area, heat grid, since bullet, and the instruments (pictograms and seals, 12/14): glyph grid, pace arrow, share ring, sky arc, hourglass, seal. Blue is what went live, the measure in a bar or line, and the crosshair; `glyph` (#3F3F46) a counted day; grey the baseline; amber "needs a look" (a measure below usual, quiet fourteen days or more). An empty day is nothing, over one faint baseline: no dashes. Strokes are 1 for what a chart stands on and 1.5 for what it measures; heat cells and bars take the 2px `mark` radius, heat cells on a 2–3px gap with the empty cell in `heat-0` and the most never the full live colour. Charts draw in once per load (under 400ms, rows 24ms apart), a seal turns only when its row is hovered, and reduced motion fades instead. One 1px crosshair through every time chart in a `CrosshairProvider`; the chart under the pointer shows a chip with the date and the exact value. Every chart has an accessible name that says its headline value. A measure is drawn the same way wherever it appears.
3. **Every column a chart; the Projects board is dense, and its columns follow its sources.** A record list is a `ChartTable` of the measures that answer a decision at a glance (Sources, Agents; Sessions and When live in Peek). The Projects board (Jacob, 12/18: "it should feel like inside of an incubator", "condense linear like and have it setup for lots of data", then the same day "people should be able to put in keys and ui and ux adapts", "polishing by cutting") is a dense `ChartTable`: 36px rows grouped under their Stage (furthest along first, each group folds), with the room above it (`Spread` of projects by Stage, four counts for this week, what is open in Buffalo). Its columns: 12 weeks (`WeekBars`, went live over progress), Latest (the newest thing a source wrote, cut at the cell, and when), Live (when it last went live, warn ink once work piles up behind it), People and Sales (this week against last, drawn only once a project in view has Plausible or Stripe connected, never in a team's view), Funding (the open programs its facts meet) and Next Stage (`Steps`; the steps open from it). Goal's old place, 7 days, Pace, Next move and Checked left the board: whose move it is lives in Needs you, and when sources were read is the page's one stamp. A project still named by its repository's address shows as the repository. Two or more projects with no source fold into one row, "4 with no source", as quiet ones do. Health left the board; it stays on the project. Each row ends in one quiet actions button (`ChartActions`): Open in Peek, Open the project, Hand off a task, Move to the back burner and Connect a source (owners), Share with a team or Take out of it (owners on a team, with Undo), then "Around it", which is for beta users only and is drawn blurred with that label and no data behind it, then who sees the project.

   Over it, one `Show` switch (Projects or People) and one `Whose` switch (Mine, then each team), each as wide as its words, and an `Audience` line at the right saying who sees it. People is one row per person or agent holding open moves: how many, the oldest's age, how many of them you asked for and how many of yours they asked for, opening to the moves themselves; an agent is its own lane, "Claude · your agent". A team's board drops People / $, because a team never sees private sources.

   Each column head says its name and, under it in `ink-3`, what its number counts ("of 100", "vs. usual"), so no cell needs words under its value (12/16). A `RowHead` (its Stage glyph, name, the Stage's word under the name, and the marks of what feeds it; the row's one seal is its Health cell, ringed by the score), then in each cell one mono value, beside an instrument (`side`) or over a chart, with no repeated unit. A column under 110px wide puts every `side` value over its instrument instead, numbers on one line and the instruments on one floor, so nothing is drawn too small or under its number; an empty cell is the marks on a dashed baseline, never words or a dash. No words under values in the table; Peek and a phone row may name the measure.

4. **Real marks for real things.** A source or an agent is its own logo (`BrandMark`, Simple Icons 16.41.0, CC0 and MIT, monochrome in `currentColor`, never recoloured, never larger than our own name). A kind with no single service takes the product glyph: a site the globe, an agent the robot, any other source the plugs. ChatGPT and Codex use the robot: OpenAI's terms need written permission for the Blossom. Everything else is one icon family, Phosphor through `@/icons` at its regular weight (`fill` only as a state, such as saved), or the product's own `Icon`, stroked 1.5 on its 24 grid to match. Icons are 16, 14 in a dense row, 20 in a large button or an empty state; 12 only inside a mark.
5. **Stage is a glyph and its word.** Idea a bulb, Building a hammer, Live a signal, Used people, Paid coins, on a 24px well tile. The word is printed under the project's name in a row (12/16), so the glyph is learned rather than remembered; Peek and a record print it beside the glyph. On a record and its Peek, Stage is the `StageLadder`: rungs reached in ink and dated by the evidence that filled them, the current rung blue, every rung not reached a dashed slot with the marks of the sources that would fill it.
6. **Nothing unsourced.** A measure with no source shows the `EmptySlot`: the marks of the sources that would fill it, "From GitHub or a site", and Connect. Never a sketch number, never a row of dots or a caption explaining the chart.
7. **One stamp.** Freshness is `SourceStamp`, "From GitHub · checked Dec 14, 6:12 AM", absolute times, no "ask" on signed-in pages.
8. **Numbers drawn one way; amber only past a line; say who sees it (12/16).** A number in a cell is `Metric`: mono, tabular, plain ink, and `warn-ink` only when it is past a line the code names (a move waiting three days, quiet within three, pace under half of usual, Off track), never as decoration. A state in words is `Metric words`. A value the sources can't give is `NoValue`: a dash, with what would fill it said aloud. Any view whose audience isn't obvious carries `Audience`: "Only you", "Team · 4 people" or "Anyone with this link", with what it covers; the shared link page shows it first.

### Interactions (2026-12-14)

The record answers before anyone asks. Every interaction is computed from sourced records, the same way each time: no advice, no guesses.

1. **Honest cells.** A measure the project's sources cannot report shows its `EmptySlot` in the cell (the marks of what would fill it, "From releases or deploys"). A 0 appears only when a connected source reported zero.
2. **Since you last looked.** The last look is kept on the person's own record, after a sitting of 30 minutes. Rows with new records rise to the top with "since Tue" in link colour under the name, then the rows that need you; each changed cell is outlined once and keeps a small `live` dot after its value until the next look (12/16), so a change far from where the eye was is still there. Lead figures carry a signed delta against last week ("+2", "−19 pts"); no change draws nothing and is said only to a screen reader.
3. **Quiet projects fold.** Two or more projects with no evidence for 14 days or more fold into one row, "3 quiet · 68 to 80 days", with a small strip each; the row opens them in place.
4. **One clock.** One crosshair through the lead row and every chart in the table. Hover a week anywhere and the lead figures restate for that week, its label in link colour; the arrow keys step through weeks and Escape returns to now.
5. **Evidence on hover.** Every number opens what it is made of on hover or focus (a tap on a phone): counts by kind and source, then the newest three records, linked. This replaces captions under numbers. A number that opens is underlined dotted in `ink-3`, so it says it can be opened.
6. **Live presence.** An agent's focus line from the last 30 minutes shows under the project's name beside the agent's mark, its ring breathing. Records that arrive while the page is open fade into their cells without a reload.
7. **Keyboard first.** J and K move between rows, Space opens Peek (which follows J and K), Enter opens the project, A adds one, / reaches the page's `CommandField` ("Filter projects"; ⌘K stays the site's one search), whose fixed rules map words to actions ("connect stripe to rodentradar", "quiet over 30 days", "back burner company kernel"). A narrowed table says so under the lead row with Show all. Every change gets a toast with Undo.
8. **Motion.** Short and for a reason: an outline, a fade, a breathing ring. Nothing moves layout; under reduced motion nothing travels or pulses.

## Sheets and steps (2026-12-14)

Jacob asked for a standard after rejecting the first onboarding modal ("no black cards, hierarchy is awful", 12/14 verdict). It holds for every `Sheet`, and for any flow told in steps. Taken from Linear's onboarding (a few one-minute screens, one question and one action each, no tour, no progress bar) at this product's scale.

1. **Geometry.** A sheet is 520 (a form) or 896 (`width="wide"`, `--container-wow`, rows and charts). One inset, 24, on every side of head, body and foot. Inside, 8 between a line and the line it supports, 24 between a step's parts. Text stops at `--page-measure`; rows and charts run the full width.
2. **One lead per step.** Each step is three parts and only three: its one line in `text-page` (the only display type in the sheet; a figure the step is about sits inside that line, in `link` blue), one supporting sentence in `text-read` `ink-2`, then one object: a `well`, a list of rows on hairlines, or a field. No section heading, card, plate, tile or second object inside a step. Above the line, `text-micro` `ink-3` says where you are: "Step 2 of 3". No numbered pills, no progress bar.
3. **Moves in the foot.** The foot is the sheet's last band, on canvas: Back (ghost) at the start, the one blue move at the end, a second way (ghost) beside it. Nothing in the body is blue except a link.
4. **Rows, not cards.** Anything listed inside a sheet (a repository, a deadline, a night) is a row on a 1px `line`: a mono figure or glyph in a fixed first column, the name, one quiet line. The same rows sit under the table on Projects.
5. **Phone.** The sheet is a drawer from the foot; the foot stays in reach; a row keeps its charts three across, each named, under who it is.
