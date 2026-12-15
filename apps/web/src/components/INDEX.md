# Component index

Every shared component, by job. Read this before deciding a component does not exist. Primitives are in `ui/` and know nothing about the product; patterns in `patterns/` compose primitives into one way the product reads or behaves. `pnpm lint:design-system` (`index-in-sync`) fails when a file in `ui/` or `patterns/` is missing here or a line names a file that is gone.

## Actions

- Button: runs an action; `variant="move"` / `"move-quiet"` on profile and org screens, with `hint` (its key) and `working` (its word while pending). Use ConfirmButton when the action can't be undone. `@/components/ui/Button`
- ConfirmButton: an action that can't be undone, asked twice in place. Use ConfirmDialog from Dialog only when the consequence needs a paragraph to explain. `@/components/ui/ConfirmButton`
- LinkPending: inside a `next/link` `Link`, the row's quiet "on its way" state while navigation is pending. `@/components/ui/LinkPending`

## Forms

- Field: the label, description and error around one control: `Field.Root`, `Field.Label`, `Field.Description`, `Field.Error`, `Field.Control`. `@/components/ui/Field`
- Input: one line of text. Use Autocomplete once it offers suggestions. `@/components/ui/Input`
- Textarea: more than one line of text. `@/components/ui/Textarea`
- Autocomplete: a text box that suggests while someone types and still accepts free text. Use Select when the answer must be one of a short fixed list. `@/components/ui/Autocomplete`
- Select: picks one from a short fixed list in a menu. Use SegmentedControl for two to four options that fit on one line, Autocomplete once the list needs search. `@/components/ui/Select`
- Checkbox: a yes/no that is submitted with a form. Use Switch for a setting that takes effect the moment it is flipped. `@/components/ui/Checkbox`
- Switch: a setting that takes effect the moment it is flipped. Use Checkbox inside a form that saves on submit. `@/components/ui/Switch`

## Selection

- SegmentedControl: one of two to four options, all visible on one line. Use ChoiceCard when each option needs a sentence, tabs when the choice swaps a panel below. `@/components/ui/SegmentedControl`
- ChoiceCard: one of a few options that each need a title and a sentence. Use SegmentedControl when a word per option is enough. `@/components/ui/ChoiceCard`
- tabs: switches between panels of one place: `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`. Use SegmentedControl when the choice filters one list rather than swapping panels. `@/components/ui/tabs`
- Toggle: one pressed or unpressed control, `variant="filter"` or `"chip"`. Group several with FilterToggleGroup. `@/components/ui/toggle`
- Filter: `FilterToggleGroup`, a row of Toggles that filter one list, one or many on. `@/components/ui/Filter`
- Check: the tick a picked row shows (off, on, some). A mark, never the control itself; the row is what you press. `@/components/ui/Check`

## Labels and status

- Tag: a word or two on a quiet fill: `tone` default, `muted`, `success`, `warning` or `danger`; `fill="bare"`; `logo`; `onRemove`. Use StatusWord for a status and Toggle for anything pressed. `@/components/ui/Tag`
- StatusWord: a status said as a word in its tone, never a dot, pill or box. Use Tag for a label that is not a status. `@/components/ui/StatusWord`
- Freshness: whether a record is still true at its source, as a mark beside it: `new` (a live dot), `current` (a check), `stale` (a dashed ring: confirmed only on an earlier check), `closed` (a dash). The word is its accessible name, and a list that uses it says the word in its group heading too. Use StatusWord for a status a person reads. `@/components/ui/Freshness`
- DeadlineTile: a date someone must act by, as a mono count of days on a light well (`days`, `title`, `detail`); "Today" under a day. Use it wherever a record has a deadline from its source; never for a date that has passed. `@/components/ui/DeadlineTile`
- Count: a number shown at its true value, formatted; it never counts up. `@/components/ui/Count`
- Key: a key cap beside the move it answers to; `on` names what it sits on, which decides how it is cut. `@/components/ui/Key`
- Icon: the product's own drawn line icons; vendor icons stay behind `@/icons`. A new glyph is an entry in this file, never an inline `<path>`. `@/components/ui/Icon`

## Containers and layout

- Plate: the one object container, a white card raised on the card shadow with a 16px radius by default. `variant` is its role (`surface`, `raised`, `selected`, `warning`, `success`, and `floating` for overlays only); `padding` and `radius` set its geometry; `PlateHeader`, `PlateTitle`, `PlateDescription`, `PlateContent`, `PlateFooter` and `PlateMeta` are its anatomy. Use Rows for a list of like things inside it. `@/components/ui/Plate`
- HoverGround: one hover ground that glides between the rows inside it (rows carry `data-listing`) after the pointer and lands on keyboard focus in place. Wrap a server-rendered list in it; the rows stay server components. `@/components/patterns/HoverGround`
- Grid: a table of records with 40px rows on the pane with no plate (shadcn's table, Linear's list): typed columns (fixed width step, figures on the right, sortable into `?sort=`), a picture before a cell's words (`pictures`: a Mark, an event's cover), an optional checkbox and row number, up to two actions a row, a selection bar of up to four, J/K/X/Space on the keyboard, folded groups, and the record opened beside it (`peek`: from 1280px the page moves over so the panel covers no column, a sheet on a phone). Two-line rows on a phone. Use Rows for a short list without columns. `@/components/patterns/Grid`
- Peek: a record as it opens beside a Grid: `Peek` (name, one line under it, one action; a `mark` beside the name, a `cover` above it), `PeekAction`, `PeekFacts`, `PeekSection`, `PeekLinks`, `PeekNote`, `PeekCover` (the record's own picture, whole, with its credit under it). Jobs, events and organizations open in it. Use Detail for the record's own page. `@/components/patterns/Peek`
- Rows: `Rows` and `Row`, a table without rules, set apart by room and a hover ground. Use DetailRows inside a Detail page. `@/components/ui/Rows`
- PageShell: `PageShell` and `PageHeader`, the frame and heading of an older ordinary page. Not for new pages: use IndexPage, DetailPage or FormPage. `@/components/ui/PageShell`
- IndexPage: the Index layout, a list of records: `IndexPage` (the page bar naming the list with its counts, one line under it, `filters` as chips in a toolbar above the listings, the listings, a rail beside them, answers and links after), `IndexGroup`, `IndexRows`, `IndexRow`, `IndexLinks`, `IndexAnswers`, `IndexFacts` (renders Properties), `IndexNote`, `IndexTableScroller`. Every listing page renders it; put a Grid inside an `IndexGroup` for columns. Use DetailPage for one record, FormPage when the page asks something of a person. `@/components/patterns/IndexPage`
- FormPage: the Form layout, one task in one centred column with no box around it: sign-in, claims, invites, corrections. `width` is `narrow` (480), `default` (680) or `wide` (1000); `title` and `summary` (or a longer `lede`) render a PageHead when the form has no heading of its own; `step` puts its count and bar above it. Use DetailPage when the page shows a record rather than asking for one. `@/components/patterns/FormPage`
- ReadPage: the Read layout, for reports, guides, data, docs and legal pages: `crumbs`, `eyebrow`, a display `title`, `lede`, `meta` beside the heading, the text as children. Without `title` it is the frame alone around a page that draws its own heading. Use DetailPage for one record. `@/components/patterns/ReadPage`
- Detail: the Detail layout, one record: `DetailPage` (sticky crumbs from `trail`, the record's column, its properties in a sticky rail; without `side` it is Read, one column on the gutter for a report, guide or doc), `DetailHead` (renders PageHead), `DetailSection` (renders SectionHead), `DetailRows`, `DetailRow`, `DetailFeed`, `DetailEvent`, `DetailProperties` and `DetailProperty` (render Properties), `DetailWord`. Every record's own page and every Read page renders it. Use IndexPage for a list, FormPage for one task. `@/components/patterns/Detail`
- PageHead: the parts every layout's head is built from: `PageCrumbs` (the 48px page bar that sticks under the shell: the trail, and on a list the page's `title`, its `purpose` and `figures`, actions at its end; a direct child of the page), `PageHead` (the `text-page` title, a summary line, quiet actions) and `SectionHead` (a `text-title` section heading with its count and an aside). Use them only to assemble a layout; a page renders IndexPage, DetailPage or FormPage, which already hold them. `@/components/patterns/PageHead`
- Properties: `Properties` and `Property`, a titled group of label and value pairs, in a Detail rail or beside an Index list (`DetailProperties` and `IndexFacts` render it). Use Peek's `PeekFacts` inside a Peek, IndexLinks for a list of links. `@/components/patterns/Properties`
- Display: the editorial display-scale headline, for a page argument or an editorial moment. Use `PlateTitle` or `DetailHead` for ordinary UI. `@/components/ui/Display`
- Skeleton: a static placeholder shaped like what it reserves; the owning region announces loading. `@/components/ui/Skeleton`

## Charts and the signed-in frame

- RollingNumber: a count whose digits roll to a new value, with the change ("+2", "−1") beside it for a moment; never counts up on first paint, and a change of `of` (the week) rolls without the change. `Figure` renders it. `@/components/ui/RollingNumber`
- Instrument: the frame every signed-in page is built from (12/14), so Projects, a project, Sources and Agents read as one product. `PageBar` (`crumbs` on a record, title, a `purpose` of six words or fewer, the `stamp`, `tools`, one blue `action`; renders PageCrumbs), `LeadRow` of up to four `Figure`s (a label, the number at 30 with a `unit` (words, or marks such as agents' logos), a chart under it, an optional one-line mono `note` of how it is worked out, or `empty`), `FigureGrid` (more Figures on the same hairlines, four to a row or two in Peek) or one `LeadSentence` (a sentence from data and one hero chart, same slot), `ChartTable` (every column a chart) of `ChartRow`s with a `RowHead` (glyph, name, marks), `ChartCell` (mono value over its chart; without a value, a row of glyphs that lines up with the charts), `ChartCellNone` and `ChartRowSpan`, `BrandMark` (a source's or agent's own logo from Simple Icons, else the site, agent or source glyph), `StageGlyph` (Idea a bulb, Building a hammer, Live a signal, Used people, Paid coins; the word is its name), `StageLadder` (the five rungs: done in ink, the current in blue, each rung not reached a dashed slot with the marks of the sources that fill it; `reached` dates a rung from its evidence; `compact` in Peek), `RecordRows` (a few dated facts, each a rocket when it went live or a commit glyph, its title and its source's mark; never a running log), `EmptySlot` (the marks of the sources that would fill a measure, "From GitHub or a site", and the way to connect one; never a sketch number; `compact` inside one table cell: marks and the action on a dashed baseline, the words kept for assistive tech), and `SourceStamp` ("From GitHub · checked Dec 14, 6:12 AM"; `size="row"` in a row that already names the source shows only the time, amber once stale; an interim copy until branch t3/brand-sections-features merges it into PageHead). Interactions: `Figure` takes a signed `delta` against last week (`deltaOf`), a `when` (the week the clock is on) and `evidence`; `ChartCell` takes `changed` (outlined once) and `evidence` (`EvidenceTip` with an `EvidenceBody`: counts by kind and source, the newest records linked; hover, focus or tap); `ChartCellEmpty` is `EmptySlot` in one cell; `ChartRow` takes `active` (J/K) and `arrived`; `RowHead` takes a `note` (`SinceMark`, "since Tue") and `presence` (`AgentPresence`, the agent's mark breathing beside its focus line); `ChartFold` folds quiet rows into one ("3 quiet · 68 to 80 days") with a strip each; `LeadRow` takes `announce` for screen readers. Rules in DESIGN.md (Signed-in frame). `@/components/patterns/Instrument`
- Chart: the six charts and the one crosshair: `DayStrip` (a tick a day), `LineChart` (a line against its usual, amber below), `WeekBars` (a bar a week, a grey total `behind`, `tone="base"`, `warn` weeks), `ShareArea` (a 0 to 1 share as an area), `HeatGrid` (weekday by hour), `SinceBullet` (days since, amber past `after`), inside a `CrosshairProvider`. Each takes `label` (its accessible name) and `tip` (the chip's date and exact value). Use these and nothing else to draw data on a signed-in page. One clock: `useClock()` reads the week under the pointer or pinned, `useClockKeys()` steps weeks with the arrow keys and Escape returns to now. `@/components/patterns/Chart`
- CommandField: a signed-in page's one "find or do" field in its bar (⌘K and / reach it through `data-shell-bar`): typed words map to the page's own actions by fixed rules, suggestions listed under it as a combobox, Enter runs the first. Plain words filter. The page supplies the rules (`profile/projects/intent.ts` on Projects). `@/components/patterns/CommandField`

## Overlays

- Sheet: the modal sheet anything is made or changed on, with its own title (`hideTitle` when what it holds opens with the same name), 520 wide or `width="wide"` (896, `--container-wow`) for rows and charts; a drawer at the foot of a phone. Lay out its inside with the exported `sheet` styles. Use Panel when the page around it must stay in reach. `@/components/patterns/Sheet`
- Panel: a non-modal panel opened in place, under its row or beside a list; gives focus back when it closes. Use Sheet to make or change something, DropdownMenu for a list of actions. `@/components/patterns/Panel`
- Dialog: the modal engine (`Dialog.Root`, `.Trigger`, `.Portal`, `.Backdrop`, `.Popup`, `.Title`, `.Description`, `.Close`), with `Drawer` for the phone and `ConfirmDialog`. Build on Sheet rather than assembling a Dialog in a feature. `@/components/ui/Dialog`
- Popover: a small surface hung from a control: `Popover.Root`, `.Trigger`, `.Content`, `.Title`, `.Description`, `.Close`. Use DropdownMenu when it holds only actions, Tooltip when it only names the control. `@/components/ui/Popover`
- Collapsible: one region that opens and closes in place from its own trigger, findable by the browser's search when closed (`hiddenUntilFound`): `Collapsible.Root`, `.Trigger`, `.Panel`. Use Panel for something opened under a row, Sheet to make or change something. `@/components/ui/Collapsible`
- DropdownMenu: a list of actions, or of choices (radio items for one of several, checkbox items for on or off, with group labels and separators), from one control. Use Popover when it holds anything else. `@/components/ui/DropdownMenu`
- Tooltip: names a control on hover or focus, beside its `aria-label` and never instead of one, never `title=`. `Tooltip.Provider` is already in `SurfaceProviders`. `@/components/ui/Tooltip`

## Feedback

- Say: `say()` for anything that just happened; a capsule by default, `look: "toast"` for the corner toast. Every call carries `undo` or `irreversible: true`. The only place `sonner` is imported. Import `say` from `@/components/patterns/Say/say`, never the capsule or toaster files.
- Empty: a place with nothing to show: `nothing-yet`, `error` (announced, with a retry; `page` fills a route's error boundary) or `gated`. `@/components/patterns/Empty`

## People and pictures

- Face: a person: their picture, else their initials on one of six quiet grounds. Use BuffaloMark for an agent. `@/components/ui/Face`
- BuffaloMark: the Buffalo Projects rocket in dots, traced from the brand SVG; on its tile it is the brand in a top bar and the face of every agent, `state` `idle`, `working` (the flames fire), `waiting` (needs a person) or `done`; `tile={false}` for the bare rocket beside text. Regenerate its dots with `pnpm brand:dots`. Use Face for a person. `@/components/ui/BuffaloMark`
- Mark: an organization, as the logo we hold for it (alt text its name), else its two letters on the well; `size` `sm` in a grid row, `md` beside a record's name, `lg` on its page. Find the logo with `organizationMark` from `@/organizations/marks`. Use Thumb for a project, Face for a person. `@/components/ui/Mark`
- Thumb: a project, as the picture its own page offers, else its site's mark, else its first letter. `@/components/ui/Thumb`
- CoverImage: an event's cover inside its frame, the host's letter until it draws. `@/components/ui/CoverImage`
- initials: the letters that stand in for a picture: `initials` for a person (Face), `monogram` for an organization (Mark). Plain functions any server or client code can call; they never split an emoji or accent. `@/components/ui/initials`
- OwnPicture: the picture layer Face and Thumb share. Use Face or Thumb in a feature, never this directly. `@/components/ui/OwnPicture`
