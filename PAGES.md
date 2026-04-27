# Buffalo Projects — Pages Spec

> One page, one focus. Every screen in the product, the job it does, the layout pattern it uses, every component, every state, every interaction.
>
> Companion to `DESIGN.md` (tokens, glass system, dock) and `PRODUCT_DIRECTION.md` (thesis, systems). Read those first.
>
> **Use this doc to:** (1) build a new screen without re-deciding patterns, (2) audit an existing screen against the system, (3) hand a designer a single page and have them produce something that fits — without follow-up questions.

---

## 0. Aesthetic Anchors (do not violate)

Every page inherits these. If a screen breaks one, it's wrong.

- **Background:** `#0A0D14` void. No opaque cards on top. Everything is glass.
- **Glass:** `rgba(255,255,255,0.024)` fill, `rgba(255,255,255,0.063)` border, `56px` backdrop blur, `inset 0 1px 0 rgba(255,255,255,0.03)` top-edge highlight.
- **Blue is ambient.** Glow, border tint, active state at low opacity. Never a large blue filled surface. If you see a blue rectangle, it's wrong.
- **Text hierarchy is mandatory.** Primary `#EAEDF3` / Secondary `#8B8FA5` / Tertiary `#5C6078`. Never one level.
- **Radii:** Card `20px`, Button/Input `12px`, Row `14px`, Pill `9999px`.
- **Type:** Geist for UI, Inter for body. Page title 28/700, card heading 16-18/600, body 13-14/400.
- **Icons:** Lucide, 1.5px stroke. Nothing else. No decorative SVGs. No Sparkles.
- **Ambient glows:** Blue + indigo radial gradients behind content, barely perceptible (opacity 0.3–0.5).

---

## 1. Shells & Cross-Page Patterns

Three shells. Pick one per page.

### 1.1 PublicShell

Used by: landing, project page, opportunities, vouch, invite, legal, employer, university.

- Top-anchored slim glass header, `60px` height. Transparent at page load → `.glass` (fill `0.024`, border `0.063`, blur `56px`) at `scrollY > 40px`. Transition: `opacity` + `backdrop-filter` over `200ms ease`.
- Logo left (`#EAEDF3` wordmark). Right: `ButtonGhost` "Sign in" + `ButtonPrimary` "Start for free" (collapses to single CTA at 375px).
- Full-bleed canvas, no dock.
- Footer: tertiary text, three columns (Product / Legal / Contact), `1px` divider above. `12/400 #5C6078`.
- Max content width: `1200px`, side padding `32px` desktop / `20px` mobile.

### 1.2 AppShell (authenticated)

Used by: dashboard and all sub-routes, admin, project edit.

- **Floating glass dock** on the left (see DESIGN.md §Navigation). 56px pill, vertically centered, `16px` from edge, `border-radius: 28px`.
- Content area: `96px` left padding (dock clearance), `32px` top/right/bottom.
- Page title row at top: `28/700` title + `13/400` secondary subtitle + optional right-aligned action.
- Section gap between cards: `24px`.
- Mobile (≤768px): dock collapses to fixed bottom bar — `60px` height, `border-radius: 28px 28px 0 0`. Content removes left pad, uses `16px` side padding.

### 1.3 FocusShell (single-purpose)

Used by: signin, signup, join, linkedin-complete, vouch submission, invite acceptance, offline, 404, error.

- Centered glass card on void, max-width `440px`, padding `32px`.
- One blue ambient glow behind the card (radial, `500px`, opacity `0.35`).
- Logo top-center above card. Fine print below card.
- No dock, no header chrome.

### 1.4 Reusable Components (the only set you should reach for)

| Component           | Use                                                                              | Spec                                                                  |
| ------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `GlassCard`         | Default container                                                                | `glass`, 20px radius, 24px padding                                    |
| `GlassCardElevated` | Stat cards, modals                                                               | `glass-strong`, brighter border                                       |
| `GlassCardAccent`   | Featured/active content                                                          | blue-tinted border + soft blue shadow                                 |
| `GlassRow`          | List item                                                                        | `glass-row`, 14px radius, 12-16px padding, hover lifts to `0.04` fill |
| `StatTile`          | Number + label                                                                   | 36/700 value, 13/500 label, optional trend chip                       |
| `SectionHeader`     | Card top                                                                         | 16-18/600 title left + ghost "View all" link right (blue at 75%)      |
| `Tag`               | Skill/category                                                                   | Pill, `glass-row` fill, 11-12/500, 8px horizontal padding             |
| `ButtonPrimary`     | Inverted (light fill, dark text), 40px, soft blue shadow                         |
| `ButtonSecondary`   | Glass fill, primary text                                                         |
| `ButtonGhost`       | Transparent, secondary text                                                      |
| `ButtonDanger`      | `rgba(232,93,93,0.1)` fill, `#E85D5D` text                                       |
| `EmptyState`        | Centered icon + 14/500 line + ghost CTA, inside the card it would have populated |
| `CTABanner`         | Full-width `glass-accent` row with copy left + primary button right              |
| `AvatarStack`       | 24-32px circles, -8px overlap, last is "+N" pill                                 |
| `StatusDot`         | 8px, `success` / `muted` / `warning` / `destructive`, with optional 12/500 label |
| `Heatmap`           | 7-row × 26-col grid of 12px cells, opacity scaled by activity                    |
| `Toast`             | Bottom-center, glass-strong, auto-dismiss 4s                                     |
| `Dialog`            | Centered glass-strong card, scrim is `rgba(10,13,20,0.6)` + 8px blur             |
| `Switch`            | Glass toggle, `role="switch"`, `aria-checked`                                    |

---

## 2. State Patterns (every page must define all four)

For each page, designer must produce all four states.

1. **Default / populated** — happy path with realistic data.
2. **Empty** — first-time / no data. Always actionable: icon + 14/500 explainer + ghost CTA. Never a sad face. Never "Nothing here yet."
3. **Loading** — skeleton glass shapes at the same dimensions as the loaded content. No spinners except for inline button states.
4. **Error** — glass card with `destructive` 16px icon, 14/500 explanation, secondary "Retry" + ghost "Report" buttons. Never a stack trace.

---

## 3. Page-by-Page

### 3.1 Public Marketing & Legal

#### Landing — `/`

**Route:** `/`
**Shell:** PublicShell
**Focus:** Convince a cold visitor that their work can be the resume and that signing up takes one click.
**Audience:** Student from a friend's link, social post, or cohort page referral. No prior context. Has been burned by LinkedIn theater.
**Above-the-fold goal:** Understand the thesis, see a real project page preview, click the CTA — in under 8 seconds.

**Header**
PublicShell top bar. Transparent → `.glass` at `scrollY > 40px`. Height `60px`. Logo left, right: ghost "Sign in" + primary "Start for free". 375px collapses to single primary CTA.

**Block 1 — Hero**
Full-bleed, `min-height: 100vh`, `#0A0D14`. Two columns 50/50 desktop, single column on 375px (copy top, mock at 75% height bottom).

Left column, vertically centered, `max-width: 560px`:

- Overline: `11/700 / 1px tracking / #5C6078` uppercase — `"OPEN-SOURCE ACCELERATOR · WESTERN NEW YORK"`
- Headline: Geist `48/700 / #EAEDF3 / line-height 1.1` — `"Your work is the resume. Everything else is theater."`
- Subtitle: Inter `16/400 / #8B8FA5 / margin-top 16px` — `"Buffalo Projects builds your project page as you work. No updating. No performing. Just proof."`
- CTA row, `margin-top 32px`: `ButtonPrimary` "Start building" + `ButtonGhost` "See a project page" (links to a featured `/b/[handle]`).
- Fine print, Inter `12/400 / #5C6078` — `"Free. Always. No waitlist."`

Right column — static screenshot or recording of a real `/b/[handle]`. `GlassCardAccent` frame, `border-radius: 20px`, `overflow: hidden`. Slight `rotate(-1deg)` on desktop. Drop shadow `0 32px 80px rgba(0,0,0,0.4)`.

Ambient glow: blue radial `rgba(59,130,246,0.09)`, `600px`, opacity `0.4`, center-right behind mock.

768px: stacks. 375px: mock height `280px`, no rotation.

**Block 2 — Proof Strip**
Three `StatTile`s in `GlassCardElevated`, max-width `720px`, centered. Only render if stat ≥ 100. Real numbers only. Examples: `"412" / "builders active"`, `"1,847" / "work entries logged"`, `"284" / "vouches collected"`.

**Block 3 — Three-Up Value**
Section label `11/700 / #5C6078 / uppercase / 1px tracking` — `"WHY IT WORKS"`. Three `GlassCard` in 3-column grid, gap `24px`, stack on 375px.

Each card: Lucide icon `24px / 1.5px / #3B82F6`, headline Geist `18/600 / #EAEDF3`, body Inter `13/400 / #8B8FA5`.

- `FolderOpen` — `"Your page builds itself"` / `"Connect GitHub once. Every commit, deploy, and release updates your project page automatically. No maintenance, no stale screenshots."`
- `Users` — `"Your work gets witnessed"` / `"Vouches come from people who saw you build, not strangers endorsing skills they've never seen. Structured. Attributed. Permanent."`
- `Crosshair` — `"Be found for what you build"` / `"Opportunities matched to your actual skills, not your job title. Recruiters, mentors, and collaborators find you through the work."`

**Block 4 — How It Works**
Four-step horizontal strip (vertical on 375px). Each step: `glass-row` `14px radius / 16px padding`. Step number `11/700 / #5C6078 / uppercase`, title Geist `14/600 / #EAEDF3`, body Inter `13/400 / #8B8FA5`.

1. `"STEP 01" / "Sign up" / "One click with LinkedIn or email. No waitlist, no application."`
2. `"STEP 02" / "Connect GitHub" / "Your commits start building your project page immediately."`
3. `"STEP 03" / "Log your work" / "Add milestones, evidence links, and what you shipped each week."`
4. `"STEP 04" / "Send your link" / "Share buffaloprojects.com/b/[handle] instead of a resume."`

**Block 5 — Featured Project Pages**
Section label + `SectionHeader`-style "See all builders" ghost link right.

Three `GlassCardAccent` in 3-column grid, horizontal scroll on 375px (scroll-snap). Each: `aspect-ratio: 3/4`, real `/b/[handle]` screenshot as background, gradient overlay `linear-gradient(to top, rgba(10,13,20,0.9) 0%, transparent 60%)` over name `16/600 / #EAEDF3` + track tag `13/400 / #8B8FA5`.

Hover: `translateY(-4px)`, `box-shadow 0 24px 60px rgba(0,0,0,0.3)`, `180ms ease`.

Indigo glow behind: `rgba(99,102,241,0.06)`, `700px`, opacity `0.35`.

**Block 6 — Cohort Callout**
`CTABanner`, `glass-accent`, `20px radius / 24px padding`. Copy left, button right.

Copy: Geist `18/600 / #EAEDF3` — `"Solo builders get a project page. Cohort builders get a career."` Sub: Inter `13/400 / #8B8FA5` — `"5 weeks. Small pods. Ship something real. Starting in WNY, open everywhere."` If a cohort is active with a deadline, add `Tag` `12/500 / #F59E0B` — `"Cohort closes in 14 days"`.

Right: `ButtonPrimary` "Join the cohort". 375px stacks vertically, button full-width.

**Footer**
`1px / rgba(255,255,255,0.032)` divider above. Three columns: Product / Legal / Contact. `12/400 / #5C6078`. Wordmark left, `"Free. Open-source. Always."` right.

**States:** Loading swaps mock for skeleton. Error swaps mock for `GlassCard` with `"Preview unavailable."`.

**Accessibility:** `<h1>` on headline, `<h2>` on section labels, `<h3>` on value card headlines. CTA `aria-label="Start building your project page"`. Featured cards `aria-label="View [Name]'s project page"`. Touch targets ≥ 44px. WCAG AA verified.

---

#### Home (compressed alt-landing) — `/home`

**Shell:** PublicShell
**Focus:** Deliver landing-level conviction in half the scroll for shared/embedded contexts.
**Audience:** Followed a link from cohort email, social bio, embed.
**Above-the-fold goal:** Same tagline + CTA as `/`. Page fits in one viewport on desktop.

**Layout:**

1. Hero — identical to `/`.
2. Three-up value — identical to `/` Block 3, no section label.
3. Footer — minimal.

No proof strip, no carousel, no cohort callout, no how-it-works.

One blue ambient glow center-page, opacity `0.35`.

States: loading shows skeleton mock. Error degrades to text + CTA only.

---

#### Legal Privacy — `/legal/privacy`

**Shell:** PublicShell
**Focus:** Be readable. No marketing.

Single column, max-width `720px`, side padding `32px / 20px`. No glass card — text on void.

- Title Geist `28/700 / #EAEDF3` — `"Privacy Policy"`
- Last updated Inter `12/400 / #5C6078` — `"Last updated April 1, 2026"`
- Divider `1px / rgba(255,255,255,0.032)`, `margin: 24px 0`
- Section heading Geist `18/600 / #EAEDF3`, body Inter `14/400 / #8B8FA5 / line-height 1.7`. `32px` between sections, `12px` heading→body.

Sections:

- `"What we collect"` — `"We collect your name, email, GitHub username, and content you create (work entries, milestones, project descriptions). We do not sell your data."`
- `"How we use it"` — `"To build and display your project page. To send you a weekly digest if you opt in. To match you with relevant opportunities."`
- `"What's public"` — `"Your project page at /b/[handle] is public by default. You can set it to link-only or private in settings."`
- `"Third parties"` — `"GitHub (OAuth and sync), Resend (email delivery), Vercel (hosting), Firebase (storage and auth). None of these providers receive your data for advertising."`
- `"Your rights"` — `"Delete your account and all data at any time from Settings > Danger Zone. Export your data via the integrations page."`
- `"Contact"` — `"Questions: hi@buffaloprojects.com"`

**Accessibility:** `<h1>` on title, `<h2>` on each section.

---

#### Legal Terms — `/legal/terms`

**Shell:** PublicShell. Identical structure to `/legal/privacy`.

- Title `"Terms of Service"`. Last updated line.

Sections:

- `"The basics"` — `"Buffalo Projects is free. No paid tiers, no hidden fees. You own your content. We host and display it."`
- `"What you can do"` — `"Create a project page, log your work, collect vouches, and share your link. Build in public or keep it private. Use the platform for any legitimate builder, operator, or student work."`
- `"What you can't do"` — `"Impersonate someone else. Post vouch content you didn't write. Scrape the platform. Use it to spam or harass."`
- `"Your content"` — `"You own everything you post. By using Buffalo Projects you grant us a license to display it on your public project page. We don't claim ownership."`
- `"Account termination"` — `"We can suspend accounts that violate these terms. You can delete your account at any time — no questions asked."`
- `"Liability"` — `"Buffalo Projects is provided as-is. We're not liable for opportunities you miss, vouches you don't receive, or outages. Use your judgment."`
- `"Changes"` — `"We'll update this page and note the date above. If anything material changes, we'll email you."`
- `"Contact"` — `"hi@buffaloprojects.com"`

---

### 3.2 Project Page (Hero Surface)

#### Project Page — `/b/[handle]`

**Shell:** PublicShell. Header collapses to logo + share chip after identity block scrolls out.
**Focus:** Make a hiring manager, mentor, or collaborator believe this builder is real and worth a reply — in 30 seconds.
**Audience:** Warm lead. Someone the builder sent the link to.
**Above-the-fold goal:** Name, face, one-liner, track, and one piece of social proof visible before any scroll.

**Ambient glows:** Blue radial behind identity block (`rgba(59,130,246,0.09)`, 600px, 0.4). Indigo radial behind vouches (`rgba(99,102,241,0.06)`, 700px, 0.3).

**Block 1 — Identity Block**
No card. `96px` top, `32px` sides, max-width `860px`, centered.

- Avatar: 88px circle, `border-radius: 9999px`, `2px` border `rgba(255,255,255,0.094)`, `box-shadow: 0 0 0 4px rgba(59,130,246,0.08)`. Loading: glass-strong skeleton.
- Right cluster, `8px` gap:
  - Name: Geist `28/700 / #EAEDF3`.
  - One-liner: Inter `16/400 / #8B8FA5`, single line, max `480px`, fade truncate.
  - Tags row: `Tag` pills. Track badge `glass-accent`, others `glass-row`. `8px` gap, Geist `11/500` uppercase.
  - Cohort badge (if applicable): `glass-accent` pill, `"Buffalo Projects · Spring 2026 Cohort"` Geist `12/500`. Click → cohort info `Dialog`.
- Top-right (absolute): `ButtonGhost` Share (`Share2 16px`) + QR (`QrCode 16px`). Share opens `Dialog` with URL copy + Twitter/LinkedIn share + QR. Copy → `Toast`.
- Builder-mode: pencil chip `glass-accent / 12/500` "Edit identity" bottom-right → opens edit drawer.

**Block 2 — Live Project Preview**
`GlassCardAccent`, `20px / 24px`. `32px` top margin.

- `SectionHeader`: "Live Project" left + `StatusDot` (success/destructive) + `13/400 #8B8FA5` "live" / "unreachable" + ghost "Open" right (`ExternalLink 13px / #3B82F6 / 75%`).
- Iframe `16:9`, `border-radius 12px`, `border 1px rgba(255,255,255,0.063)`. Pointer events disabled (click → open URL new tab).
- URL row Geist `12/400 / #5C6078`, click → copy + Toast.
- Empty (no URL): `EmptyState` `Globe 24px / #5C6078`, `"No live project yet."` `14/500`. Hidden externally; builder sees ghost "Add your project URL →".

**Block 3 — Activity Heatmap**
`GlassCard / 24px`. `Heatmap` 7×26, 12px cells, 3px gap, 3px radius. Cell fill `rgba(59,130,246,N)` where N scales `0.06–0.7` by activity. Zero cells `rgba(255,255,255,0.024)`.

- Caption Inter `13/500 / #8B8FA5` — `"234 work entries · 12 weeks active"`.
- Day labels (Mon/Wed/Fri) tertiary 11px left. Month labels above tertiary 11px.
- Hover cell: glass-strong tooltip `12px` — `"3 entries on Tue, Mar 4"`.
- Empty: zero opacity, caption `"No logged activity yet."`. Builder ghost CTA "Log your first entry →".
- 375px: 13 columns (6 weeks), 10px cells.

**Block 4 — Milestone Journey**
`GlassCard`. Vertical timeline. `SectionHeader` "Milestone Journey" + ghost "View all".

Each milestone is a `GlassRow / 14px / 16px`, `12px` row gap. Left edge: `2px` connector `rgba(59,130,246,0.2)` with `10px` circle at each milestone (filled `#3B82F6` shipped, `rgba(59,130,246,0.3)` in-progress).

Inside row:

- Date stamp Geist `12/500 / #5C6078` top-right — `"Week 4 · Mar 10"`.
- Three sub-blocks, `8px` gap:
  - "Shipped" — label Geist `11/700 uppercase / #8B8FA5`, value Inter `13/400 / #EAEDF3`.
  - "Learned" — same label, value Inter `13/400 / #8B8FA5`.
  - "Next" — same label, value Inter `13/400 italic / #5C6078`.
- Evidence chips: `Tag` pills, `Link` icon `10px` + domain, `glass-row`, `8px` gap.

Hover: row → `glass-elevated` (`0.04` fill), shadow `0 4px 24px rgba(0,0,0,0.12)`, `150ms`.

Empty: single row with placeholder copy in italic `#5C6078`. Builder ghost CTA. External: section hidden.

**Block 5 — Vouches**
`SectionHeader` "Vouches" + ghost "Get vouched for →" (builder-only).

Two-column grid, `16px` gap. Each vouch: `GlassCardAccent / 20px / 20px padding`.

- Quote Inter `14/400 / #EAEDF3 / 1.6 leading`, no quote marks.
- Attribution row: 32px avatar + name Geist `13/600 / #EAEDF3` + role Inter `12/400 / #8B8FA5`. Fall back to org if no role.
- Hover: border → `rgba(59,130,246,0.16)`, shadow `0 8px 40px rgba(59,130,246,0.08)`, `150ms`.

Empty: two ghost cards with dashed `rgba(255,255,255,0.063)` border. Builder copy: `"Your first vouch goes here. Share your vouch link →"`. External: section hidden.

375px: single column.

**Block 6 — Impact Metrics**
3–5 `StatTile`s in `GlassCardElevated`. Horizontal scroll on mobile.

Each tile: value Geist `36/700 / #EAEDF3`, label Geist `13/500 / #8B8FA5`, optional trend chip `Tag` (`+12%`, success/warning color). Examples: page views (7d), total vouches, work entries (all-time), GitHub stars, cohort sessions attended.

Empty: tiles hidden. Builder `EmptyState` ghost CTA "Add impact metrics".

**Block 7 — About + Social**
`GlassCard`. Two columns, `24px` gap. Left 66%: bio Inter `14/400 / #8B8FA5`, max 280 chars. Right 33%: social link buttons stacked, each `ButtonGhost` full-width with Lucide icon (`Github / Linkedin / Globe / Twitter`, 16px) + label Geist `13/500 / #EAEDF3`. No brand colors.

Hover button: fill → `rgba(255,255,255,0.04)`, border → `rgba(255,255,255,0.094)`.

Empty: ghost CTA "Add a bio and social links" (builder-only).

**Block 8 — Matched Opportunities**
`GlassCard`. `SectionHeader` "Matched Opportunities" + ghost "Browse all →".

Three `GlassRow`s. Each: type `Tag` + title Geist `14/600 / #EAEDF3` + org Inter `13/400 / #8B8FA5` + match score chip right (`glass-accent / "94% match" 12/500 / #3B82F6`). Hover lifts row.

Empty: section hidden externally. Builder copy `"Your tags haven't matched anything yet. Add skills →"`.

**Block 9 — Footer**
`32px` margins. Centered Geist `13/400 / #5C6078` — `"Built on Buffalo Projects · buffaloprojects.com"` with the domain a ghost link.

**Builder-mode vs External-viewer**

- Builder: all `EmptyState` placeholders visible, "Edit identity" chip, hover edit chips on every section, page-strength card at top (`GlassCard`, "Your page is 60% complete — add a bio to improve it").
- External: empty sections fully hidden (no trace), no edit affordances, share/QR visible.

**Mobile**

- 375px: single column throughout. Identity stacks. Heatmap 13 cols. Vouches single col. Impact metrics horizontal scroll. Social links full-width. Header collapses to logo + share only.
- 768px: two-column vouches; identity horizontal; max-width 768px.

**OG Image (1200 × 630)**
`#0A0D14` bg. Left 40%: 88px avatar, name Geist `32/700`, one-liner Geist `18/400 / #8B8FA5`, track tag pill. Right 60%: mini heatmap (12w, full opacity), vouch + view `StatTile`s. Bottom-right: `"buffaloprojects.com"` `12/500 / #5C6078`. Blue glow behind avatar.

**Accessibility**

- Avatar `alt="[Name]'s photo"`.
- Heatmap cells `aria-label="N entries on [date]"`.
- Social buttons `aria-label="[Name] on GitHub"`.
- WCAG AA verified.
- Focus ring `2px solid rgba(59,130,246,0.6)` on all interactives.
- Iframe `title="[Project] live preview"`, keyboard skip link before it.

---

#### Project Page Edit — `/b/[handle]/edit`

**Shell:** AppShell.
**Focus:** Let the builder shape the public page without leaving it — inline edits, right-drawer forms, live result.
**Audience:** Builder only. Auth-gated, redirects to `/signin`.

**Edit-mode visual layer**
Identical render to `/b/[handle]` plus an `edit-region` treatment on hover for every editable region:

```
border: 1px solid rgba(59,130,246,0.25)
background: rgba(59,130,246,0.03)
border-radius: inherits
transition: border-color 120ms, background 120ms
```

Top-right of hovered region: ghost chip `glass-strong` pill, pencil `12px` + label `"Edit"` Geist `11/600 / #8B8FA5`. Click chip or region (excluding links/buttons) opens drawer. Cursor `pointer` within edit regions.

**Right Drawer**
480px wide, slides from right (`translateX 200ms ease-out`). Floats over content. `glass-strong` (`0.05` fill, `border-left 1px rgba(255,255,255,0.094)`, `blur 56px`), full viewport height, `z-index 50`.

- Header (`32px / 16px bottom`, `border-bottom 1px rgba(255,255,255,0.063)`): section title Geist `16/600 / #EAEDF3` + `X` ghost button (`X 20px`).
- Body (`24px`, scrollable): form fields, `16px` gap. Labels Geist `13/500 / #8B8FA5`. Inputs `glass-row / 12px radius / 12px padding / 14/400 / #EAEDF3`, placeholder `#5C6078`. Focus: border `rgba(59,130,246,0.4)`, shadow `0 0 0 3px rgba(59,130,246,0.08)`.
- Footer (`24px`, `border-top 1px`): `ButtonPrimary` "Save changes" right + `ButtonGhost` "Cancel" left.

**Editable regions and drawer forms**

- **Identity:** avatar upload (drag-drop `glass-row` 80px square preview), name, one-liner (100 char counter), bio (280 char counter), track radio (pills, active `glass-accent`), tag chip multi-select.
- **Live project:** project URL input (`StatusDot` validation), project name. "Check status" ghost button.
- **Milestone:** three textareas Shipped/Learned/Next (80px min). Evidence URL chips (`+` to add, `X` to remove, max 5). Week date picker `glass-row`.
- **Vouches:** vouch link generator — shareable URL in `glass-row` field + `ButtonSecondary` "Copy link". Existing vouches list as `GlassRow`s with `Trash` ghost (Dialog confirm).
- **Impact metrics:** five label/value rows. Add/remove.
- **Social links:** five rows GitHub / LinkedIn / Website / Twitter / Other. Lucide icon + URL `glass-row`.

**Autosave indicator**
Top-right of content area, fixed `top: 20px`, `right: 96px` (clears dock).

- Saving: `StatusDot` warning + Inter `12/400 / #8B8FA5` "Saving…".
- Saved: success dot + "Saved" — fades after 2000ms.
- Error: destructive dot + "Save failed" + ghost "Retry" inline.

Triggers: drawer close (blur), every 30s with unsaved changes, explicit "Save changes" button.

**"Done editing" exit**
Page title row: "Editing your project page" Geist `18/600` left + `ButtonPrimary` "Done editing" right → navigates to `/b/[handle]`. Subtitle: Inter `13/400 / #8B8FA5` "Changes visible to anyone with your link · buffaloprojects.com/b/[handle]".

**Mobile**

- 375px: drawer becomes full-screen bottom sheet (`100vw / 85vh / radius 20 20 0 0`). Swipe-down dismiss. Edit chips hidden — replaced by floating `ButtonSecondary` "Edit page" pill bottom-center, opens section picker bottom sheet.
- 768px: drawer 360px wide.

**Accessibility**

- Drawer focus-trap, `role="dialog"`, `aria-labelledby` to header.
- `Escape` closes, returns focus to trigger.
- Edit triggers `aria-expanded`.
- Autosave indicator `aria-live="polite"`.

---

### 3.3 High-Leverage Public Conversion

#### Vouch Submission — `/vouch/[token]`

**Shell:** FocusShell
**Focus:** Get a real human who witnessed the work to submit a structured endorsement in under 90 seconds.
**Audience:** Someone the builder personally reached out to — classmate, mentor, client, collaborator. Warm, no account, needs none.
**Above-the-fold goal:** Communicate in 3 seconds who they're vouching for and that the action is quick, meaningful, and requires no sign-up.

> This is the highest-leverage page in the product. Treat it with the same care as the project page.

**Ambient Glow:** Blue radial 500px, `rgba(59,130,246,0.09)`, opacity 0.35, behind card.

**Above-card block:**

- Builder avatar 72px circle, `radius 9999px`, border `1px rgba(255,255,255,0.063)`.
- Builder name Geist `18/600 / #EAEDF3`, 8px below avatar.
- Sub-line Geist `13/500 / #8B8FA5` — `"vouched by you on Buffalo Projects"`, 4px below name.
- 24px to card.

**Card** (`GlassCard / 440px / 32px / 20px radius / blur 56px`):

**Block 1 — Instruction**

- Geist `18/600 / #EAEDF3` — `"What did they actually do?"`
- Sub Inter `13/400 / #8B8FA5 / margin-bottom 24px` — `"One real vouch is worth more than ten recommendations from people who didn't watch you build."`

**Block 2 — Relationship**

- Label Geist `13/500 / #8B8FA5 / margin-bottom 6px` — `"How do you know them"`.
- `<select>` `12px radius / glass-row / 40px / 14px Inter / #EAEDF3`. Focus: blue ring.
- Options: `— select one —` (disabled), `Classmate`, `Instructor / Professor`, `Mentor`, `Teammate`, `Client`, `Employer / Manager`, `Collaborator on a project`, `Pod member`, `Other`.
- `margin-bottom 20px`.

**Block 3 — Contribution textarea**

- Label `"What did they contribute or build?"`.
- Textarea `12px / glass-row / 80–200px / 14px Inter / #EAEDF3`, placeholder `"Describe the work you actually saw — a project, a decision, a thing they shipped or figured out."`.
- Char counter right `"0 / 200"` `12/400 / #5C6078`. At 160+ → warning. At 200 → destructive, input stops accepting.
- `margin-bottom 20px`.

**Block 4 — Outcome textarea**

- Label `"Why did it matter?"`.
- Textarea same, 80–240px max.
- Placeholder `"What changed because of their work? What would have been different without them?"`.
- Counter `"0 / 300"`, warn at 240+.
- `margin-bottom 20px`.

**Block 5 — Identity row**

- Two side-by-side: `"Your name"` placeholder `"Alex Rivera"` + `"Your role or relationship"` placeholder `"Mentor at UB"`.
- 12px gap, both `glass-row / 12px / 40px / 14px Inter`.
- `margin-bottom 28px`.

**Block 6 — Submit**

- `ButtonPrimary` full-width `"Submit vouch"`. 40px, inverted, shadow `0 2px 12px rgba(59,130,246,0.08)`.
- Hover: bg `#F0F3FA`, shadow `0 4px 20px rgba(59,130,246,0.14)`, `150ms`.
- Active: scale 0.98.
- Loading: `Loader2 16px` spinner replaces label.
- Disabled (incomplete): opacity 0.5.

**Below card:** Geist `12/400 / #5C6078` — `"Buffalo Projects · Vouches are visible on their project page"`. Margin-top 16px.

**Success state** (replaces card, `opacity 0→1 + translateY 8px→0`, `300ms ease-out`):

- `CheckCircle2 24px / --success` top.
- Geist `22/700 / #EAEDF3` — `"Your vouch is on their page."`
- Inter `14/400 / #8B8FA5 / margin-bottom 24px` — `"[Builder name] will see it the next time they open Buffalo Projects."`
- Divider `1px rgba(255,255,255,0.063)`, `margin: 24px 0`.
- Conversion block (`glass-accent / 16px radius / 20px padding`):
  - Overline Geist `11/700 / 1px tracking / --primary 70%` — `"YOUR WORK IS THE RESUME"`.
  - Headline Geist `16/600 / #EAEDF3` — `"Build your own project page. It builds itself."`.
  - Sub Inter `13/400 / #8B8FA5` — `"Connect GitHub once. Everything else is automatic."`.
  - `ButtonPrimary` full-width `"Start building"` → `/signup`.
  - Below: `12/400 / #5C6078` — `"Free. No credit card."`.
- Only path to convert voucher → user. One moment, one action.

**Invalid / expired state:**

- `LinkOff 24px / #5C6078`, centered.
- Headline `"This link has expired."` Geist `18/600 / #EAEDF3`.
- Body Inter `14/400 / #8B8FA5` — `"Vouch links are single-use. If you're trying to vouch for someone, ask them to send you a fresh link."`.
- Ghost button `"Tell them it expired"` (mailto with prefilled subject `"Your vouch link expired"`).
- No glow.

**Already-submitted state:**

- Same layout shape, copy `"You already vouched for them."` + `"We only accept one vouch per link. If you want to say more, reach out directly."`. No retry path.

**Loading:** Card-dimensioned skeleton, three textarea-position bars (`0.04` fill, shimmer), avatar circle skeleton above.

**Mobile 375px:** Card fills viewport, 20px side padding. Identity row stacks vertically. Min touch 44px; textareas min 100px.

**Accessibility:**

- Explicit `<label htmlFor>` on every input — no placeholder-only labeling.
- Char counter `aria-live="polite" aria-atomic="true"`.
- Submit `aria-disabled` (not `disabled`) so it stays in tab order.
- Focus ring: `outline 2px solid rgba(59,130,246,0.6) / outline-offset 2px / :focus-visible`.
- Success card `role="status"` / `aria-live="assertive"`.

---

#### Invite Acceptance — `/invite/[token]`

**Shell:** FocusShell
**Focus:** Accept a project, cohort, or pod invite with one intentional action.
**Audience:** Someone sent a direct invite link.
**Above-the-fold goal:** Tell them what they're being invited to, who sent it, and make accept one click.

**Ambient Glow:** Blue radial 500px, opacity 0.35.

**Card** (`GlassCard / 440px / 32px`):

**Block 1 — Inviter row**

- 48px avatar + name Geist `15/600 / #EAEDF3` + role Inter `13/400 / #8B8FA5`. Flex row, 12px gap, margin-bottom 20px.

**Block 2 — Invite context**

- `Tag` overline `"PROJECT INVITE" / "COHORT INVITE" / "POD INVITE"` Geist `11/700 uppercase`, glass-row pill, 8px horizontal padding.
- Headline Geist `22/700 / #EAEDF3 / margin 8px 0 4px` — `"[Inviter] invited you to [Target]"`.
- Description Inter `14/400 / #8B8FA5 / margin-bottom 24px`.
- For cohort: add `GlassRow / 14px` with three metadata chips (season, dates, pod size) `12/500 / #5C6078`.

**Block 3 — Actions**

- `ButtonPrimary` full-width `"Accept invite"` 40px.
- 12px gap, `ButtonGhost` full-width `"No thanks"` 40px / `#8B8FA5`.
- Ghost hover: border `rgba(255,255,255,0.063)`.

**Unauthenticated state:**
Between context and actions, slim `glass-accent / 12px / 16px padding`:

- `"Create a free account to accept"` Geist `13/600`.
- Email input + `ButtonPrimary` "Continue" inline.
- Or `ButtonSecondary` full-width `"Sign in instead"`.
- Accept creates account + processes invite in one flow.

**Invalid/expired:** `LinkOff 24px` muted, `"This invite has expired."` `18/600`, body `"Invite links expire after 7 days. Ask [Inviter name] to send a new one."`, ghost `"Back to Buffalo Projects"` → `/`.

**Loading:** Skeleton avatar + two bar skeletons + two button skeletons.

**Mobile 375px:** Full-width card, 20px padding. Email + button stack.

**Accessibility:** Heading on invite headline. Decline button always reachable.

---

#### Opportunities Index — `/opportunities`

**Shell:** PublicShell
**Focus:** Browse and filter real opportunities matched to builder skills without an account.
**Audience:** Public — no auth, no gate.
**Above-the-fold goal:** How many opportunities exist, what types, start filtering immediately.

**Ambient Glow:** Indigo 600px, `rgba(99,102,241,0.06)`, opacity 0.3, behind title.

**Block 1 — Header**

- Title Geist `28/700 / #EAEDF3` — `"Opportunities"`.
- Sub Inter `14/400 / #8B8FA5 / margin-top 4px / margin-bottom 24px` — `"87 opportunities · updated daily"`.

**Block 2 — Filter row** (flex row, 12px gap, margin-bottom 24px)

- Type chips: pills `glass-row / 9999px / 12px horizontal / 32px / Geist 13/500`. Options: `All`, `Job`, `Internship`, `Grant`, `Mentorship`, `Fellowship`. Default `All`. Selected → `glass-accent` (blue-tinted border + `rgba(59,130,246,0.06)` bg, text `--primary`). Hover: `0.04` fill, `150ms`. Active: scale 0.97. **Multi-select** (toggles, not radio).
- Search: `glass-row / 12px / 40px`, `Search 16px` icon left, Inter `14/400`, placeholder `"Search by role, skill, or org"`. Focus: blue ring. Max-width 280px desktop, full mobile. Debounce 300ms.
- Sort dropdown: `glass-row / 12px / 40px / 13/500 Geist`. Options: `Newest`, `Deadline: soonest`, `A–Z`. Default `Newest`.

**Block 3 — Results grid**
2-col desktop, 1-col mobile, 24px gap.
**Decision: infinite scroll** with skeleton loader. Justification: opportunity browsing is exploratory — users scan until something catches them. Pagination forces artificial stops. Trigger: load next batch when user is 200px from last card.

**Opportunity card** (`GlassCard / 20px / 24px`, full-width within column):

- Top row: type `Tag` left + `ButtonGhost` `Bookmark 16px` right (44px touch). Saved → bookmark fills `--primary`, border `rgba(59,130,246,0.3)`. Auth-gate: unauth click → `Toast` `"Sign in to save opportunities"`.
- Title Geist `18/600 / #EAEDF3 / margin-top 8px`.
- Org + location Inter `13/400 / #8B8FA5`, `MapPin 12px` inline before location.
- Tag row, 8px gap, wrapping, margin-top 8px.
- Deadline chip: `glass-row / 8px / Clock 12px / Geist 12/500 / #5C6078`. Within 7 days → `--warning` text + border `rgba(245,158,11,0.2)`.
- Hover: `0.024 → 0.04` fill, border `0.063 → 0.094`, shadow spreads, `150ms`. Cursor pointer. Entire card is link.
- Active: scale 0.99.

**Empty filter state:** `EmptyState` centered: `FilterX 20px / #5C6078`, `"No matches for those filters."` `14/500`, sub `"Try removing a type or clearing search."` `13/400`, ghost `"Clear filters"`.

**Empty content state:** `"Opportunities are coming."` + `"We add new ones regularly. Check back soon."`, no CTA.

**Loading:** 12 skeleton cards, glass `0.02` fill, shimmer.

**Mobile 375px:** Filter row stacks: type chips horizontal-scroll (overflow-x auto, no visible scrollbar), search full-width below, sort below that. Single col grid. 20px side padding.

**768px:** Filter fits one row (chips + search), sort wraps to row 2. 2-col grid maintained.

**Accessibility:**

- Filter chips `role="checkbox" aria-checked`, group `role="group" aria-label="Opportunity type"`.
- Search `aria-label="Search opportunities"`.
- Results `aria-live="polite"` — announces `"42 opportunities"` on change.
- Cards `<article>` with accessible name from title.

---

#### Opportunity Detail — `/opportunities/[id]`

**Shell:** PublicShell
**Focus:** Give enough detail to apply with confidence in one screen.
**Audience:** Builder evaluating whether to apply.
**Above-the-fold goal:** Role, org, type, deadline visible before scroll. Apply reachable without scrolling.

**Ambient Glow:** Blue radial 500px, opacity 0.35, behind title.

**Desktop:** two columns, 1200px max.

**Left (66%):**

- Breadcrumb: `"Opportunities"` → `"[Title]"` Inter `12/400 / #5C6078`, `ChevronRight 12px` separator. Margin-bottom 16px.
- Header: type `Tag`, title Geist `28/700 / margin 8px 0`, org `16/500 #EAEDF3` + `·` + location `14/400 #8B8FA5`, tag row `12px gap` margin-top 12px. Margin-bottom 32px.
- About card (`GlassCard / 24px`): heading `"About this opportunity"` Geist `16/600`. Body Inter `14/400 / #8B8FA5 / 1.6 leading`, rendered markdown.
- Requirements card (`GlassCard / 24px / margin-top 16px`): heading `"What they're looking for"`. Bullet list — `Check 14px / --primary 70%` as bullet, Inter `14/400 / #8B8FA5`, 8px row gap.
- Related (margin-top 40px): `SectionHeader` `"More opportunities"` + ghost `"Browse all"`. Three `GlassRow`s: type tag + title `14/500` + org `13/400` + deadline chip right. Hover lifts row, full-row link. Match by tags / category fallback.

**Right (33%, sticky `top: 32px`):**
Apply panel (`GlassCardAccent / 24px / 20px radius`):

- Deadline block: `Clock 16px / --warning`, `"Closes [date]"` Geist `14/600`, `"[N] days left"` Inter `13/400` (`--warning` if ≤14 days, else `--foreground-secondary`).
- Metadata rows (each `GlassRow / 14px / 12px padding`, 8px gap): Location `MapPin`, Compensation `DollarSign` (or `"Unpaid"` muted), Type `Briefcase`, Duration `Calendar`. Icon 14px muted, value Inter `13/400 #8B8FA5`. Margin-bottom 20px.
- `ButtonPrimary` full-width `"Apply now"` 40px, `target="_blank" rel="noopener noreferrer"`. `ExternalLink 14px` trailing. Click: 200ms scale 0.98 before navigate.
- Margin-top 12px: two ghost buttons side-by-side — `Bookmark "Save"` + `Share2 "Share"`. 44px height. Save: same auth-gate. Share: `navigator.share()` mobile, clipboard fallback desktop with `Toast` `"Link copied"`.

Sticky behavior: panel fixed in right column as left scrolls. Unsticks naturally when left ends. No JS.

**Mobile/768px collapse:**

- Right panel moves to top, below breadcrumb, above left content. Not sticky. `GlassCardAccent` full-width.
- Deadline + metadata + apply render compact: metadata 2-col grid, apply full-width.
- Body content (description, requirements) follows.
- Related at bottom.

**External apply link:** Always `target="_blank"`. Log click event server-side (opportunity ID + timestamp + referrer). Button always `"Apply now"`.

**Loading:** Left two tall card skeletons, right panel skeleton at loaded height.

**Error:** `GlassCard` with `AlertCircle 20px / --destructive`, `"Couldn't load this opportunity"` `16/600`, body `"It may have been removed or the link is broken."` `14/400`, `ButtonSecondary "Retry"` + ghost `"Back to opportunities"`.

**Accessibility:**

- `<main>` wraps both columns.
- Sticky panel `aria-label="Apply to this opportunity"`.
- Apply button `aria-label="Apply now (opens external site)"` + visually hidden `"(opens in new tab)"`.
- `<h1>` on title, `<h2>` on section headers.
- Tab order matches DOM order via CSS grid.

---

### 3.4 Auth (FocusShell)

All auth pages: ambient blue glow behind card. Logo above card.

#### Sign In — `/signin`

**Shell:** FocusShell
**Focus:** Return a known builder to their project page in under 10 seconds.
**Audience:** Returning builder.
**Above-the-fold goal:** One clear action — LinkedIn OAuth — and a password fallback.

**Card** (440px GlassCard, 32px padding):

1. Logo centered, 24px above card, `#EAEDF3` wordmark.
2. Ambient glow blue 500px, `rgba(59,130,246,0.09)`, opacity 0.35.
3. Headline `"Welcome back."` Geist `24/700 / --foreground`.
4. Subline `"Sign in to your project page."` Inter `13/400 / --foreground-secondary`, 8px below.
5. **LinkedIn OAuth button** — full-width, 44px, `--radius-button 12px`. Treatment: `glass-elevated` fill (`rgba(255,255,255,0.05)`), LinkedIn-blue border `rgba(10,102,194,0.5)`, accent glow `0 0 12px rgba(10,102,194,0.15)`. Icon `Linkedin 16px / rgb(10,102,194)`. Label `"Continue with LinkedIn"` Geist `14/500 / --foreground`. Hover: border opacity → 0.8, glow → 0.25. Active: scale 0.98. Beats email/password through size + accent without big blue fill. Focus ring `2px solid rgba(10,102,194,0.6)`.
6. Divider — 24px margin top/bottom. Two `1px rgba(255,255,255,0.063)` lines with `"or"` Geist `12/500 / --muted-foreground` centered. Total 16px.
7. Email input — full-width, 44px, 12px radius, `glass` fill, border `rgba(255,255,255,0.063)`. Label `"Email"` Geist `13/500 / --foreground-secondary` 8px above. Placeholder `"you@example.com"` muted. Focus: border `rgba(59,130,246,0.4)`. Error: border `rgba(232,93,93,0.5)`, inline error `12/400 / --destructive` 4px below.
8. Password input — same. Label `"Password"` with `"Forgot password?"` ghost link right Geist `12/500 / rgba(59,130,246,0.75)`, hover underline. Error: `"Incorrect email or password."` — never specify which.
9. Sign in button — `ButtonPrimary` full-width, 44px, `"Sign in"`. Loading: spinner replaces label.
10. Fine print — `"Don't have an account? Sign up →"` Inter `13/400 / --foreground-secondary`, link `rgba(59,130,246,0.75)`, centered, 16px below card.

**Forgot password:** Navigates to `/forgot-password` (separate page). Single FocusShell card: email + `"Send reset link"` primary. Success: card body swaps to `"Check your email."` + resend ghost link.

**States:** Loading = three glass rect skeletons. Errors inline per field, no card-level banner. Auth failure inline below password.

**Mobile:** 375px full-width card with 16px margin. 768px 440px centered identical.

**Accessibility:** Tab: LinkedIn → email → password → forgot → sign in. Errors announced via `aria-live="polite"` visually-hidden region. `aria-describedby` on password to error.

---

#### Sign Up — `/signup`

**Shell:** FocusShell
**Focus:** Convert intent into a project page claim in under 30 seconds.
**Audience:** First-time visitor from CTA, vouch link, or landing.
**Above-the-fold goal:** LinkedIn is the fast path. Handle is the commitment moment.

**Card** (440px / 32px):

1. Logo above.
2. Ambient blue glow.
3. Headline `"Your work is the resume."` Geist `24/700`.
4. Subline `"Claim your project page. It builds itself."` Inter `13/400 / --foreground-secondary`.
5. LinkedIn OAuth — same treatment as `/signin`. Label `"Sign up with LinkedIn"`. Primary path, visually dominant.
6. Divider.
7. Email — inline validation on blur. Malformed → `"Enter a valid email."` `12/400 / --destructive`. No domain gating.
8. Password — show/hide toggle (`Eye/EyeOff 14px / --foreground-secondary`, right-inside). **Strength indicator:** 4-segment bar 4px below input, `--radius-full`. Segments fill L→R: 1=destructive tint, 2=warning, 3=`rgba(59,130,246,0.5)`, 4=success. Label right of bar `12/400 / --muted-foreground`: `Weak / Fair / Good / Strong`. Requirements tooltip on focus, dismissed on blur. Lists: 8+ chars, 1 uppercase, 1 number. `glass-strong` popover.
9. **Handle input** — Label `"Your handle"`. Prefix fixture inside input: `"b/"` Geist `13/500 / --muted-foreground`, left-padded, non-editable. **Live availability:** 400ms debounce. Checking: `Loader 14px / --foreground-secondary` spins right-inside. Available: `CheckCircle 14px / --success`, URL preview below. Taken: `XCircle 14px / --destructive`, `"[handle] is taken."` 12/400. Invalid chars: `"Handles can only contain letters, numbers, and hyphens."`. **URL preview:** Available → `12/400 / --muted-foreground` below input — `"buffaloprojects.com/b/[handle]"` with handle in `rgba(59,130,246,0.75)`. Disappears on error.
10. Create account — `ButtonPrimary` full-width 44px `"Create my page"`. Disabled until email valid + password ≥ Fair + handle available. Loading: spinner.
11. ToS line `"By creating an account, you agree to our Terms and Privacy Policy."` Inter `12/400 / --muted-foreground`, 12px below button. Links `rgba(59,130,246,0.75)`. No checkbox — agreement implied.
12. Sign-in cross-link `"Already have an account? Sign in →"` Inter `13/400`, below card.

**States:** Loading = skeleton rects. Network error on submit → `Toast` bottom-center, glass-strong, `"Something went wrong. Try again."`, dismiss 4s.

**Mobile 375px:** Same as signin. Handle URL preview wraps gracefully.

**Accessibility:** Handle availability via `aria-live="polite"`. Strength announced on change `"Password strength: Good."`. Tab: LinkedIn → email → password → handle → create. Errors `role="alert"`.

---

#### Join (Cohort) — `/join`

**Shell:** FocusShell
**Focus:** One-action commitment to a cohort.
**Audience:** Builder from cohort link, landing CTA, or cohort page.
**Above-the-fold goal:** "Here's what you're joining, here's how many people did, one button."

**Cohort details card** (`GlassCardAccent`, blue-tinted border, soft blue shadow):

- Overline Geist `11/700 / --muted-foreground / uppercase / 1px tracking` — `"SPRING 2026"`.
- Title Geist `18/600 / --foreground` — `"Buffalo Projects Cohort"`.
- Date range Inter `13/400 / --foreground-secondary` — `"May 5 – June 6, 2026"`.
- Pod size `Tag` pill — `"Pods of 4–6 builders"`.
- Three-line what-you'll-do Inter `13/400 / --foreground-secondary / margin-top 8px` — `"Ship something real. Log your work. Demo on week 5."`.
- Builder counter (if >0) Inter `13/400 / --foreground-secondary` — `"27 builders already in."` with `AvatarStack` 3–4 faces, 24px, -8px overlap, left of count. Hidden if 0.

**State A — Signed in:**
Single `ButtonPrimary` full-width 44px `"Join this cohort"`. Click → loading → success: card body becomes `"You're in."` Geist `18/600`, `"We'll see you on May 5."` `13/400`, ghost `"Open your dashboard →"`.

**State B — Signed out:**
Below details, second `GlassCard`: `"Create your account to join."` Geist `16/600`, then LinkedIn OAuth + divider + email + password + handle (same fields as `/signup`). Submit `"Create account and join"`. Success: joins cohort, redirects to dashboard with `Toast` `"You're in the Spring 2026 cohort."`.

**Fine print:** `"Buffalo Projects · Free. Always."` Inter `12/400 / --muted-foreground`.

**States:** Loading = skeleton card. Invalid/expired: `AlertCircle 20px / --destructive`, `"This invite link has expired."` Geist `16/600`, ghost `"Join the waitlist"` mailto. Cohort full: `"This cohort is full."` + `"Get notified when a spot opens"` ghost.

**Mobile 375px:** Full-width card, 16px margin. AvatarStack stacks below details, not inline.

**Accessibility:** `<h1>` cohort title. Builder counter reads `"27 builders already joined"`. Success state `aria-live`.

---

#### LinkedIn Complete — `/linkedin-complete`

**Shell:** FocusShell
**Focus:** Collect what LinkedIn couldn't give — your handle — and confirm everything else in one screen.
**Audience:** First-time post-OAuth user.

**Card** (440px / 32px):

1. Logo above.
2. Ambient glow blue.
3. Headline `"Almost there."` Geist `24/700`.
4. Subline `"We grabbed what we could from LinkedIn. Just set your handle."` Inter `13/400 / --foreground-secondary`. Self-aware — acknowledges the source without celebrating it.
5. Avatar preview 64px circle `radius 9999px`. LinkedIn photo prefilled. Ghost `"Change photo"` link `12/400 / --muted-foreground` below avatar opens file picker. Centered.
6. Name field — Label `"Name"`. Prefilled from `displayName`. Editable. 44px input glass-row. Placeholder `"Your name"` if blank.
7. Handle input — Label `"Choose your handle"`. Same live-availability spec as `/signup`. URL preview `"buffaloprojects.com/b/[handle]"`. **Suggestion chips** below input as `Tag` pills auto-populated from name (e.g., "Jacob Rhinehart" → `jacob-rhinehart`, `jrhinehart`, `jacobr`). Click pill to populate.
8. Email — Label `"Email"`. Prefilled, **read-only** with `rgba(255,255,255,0.04)` bg tint + lock icon. Tooltip on click: `"Email comes from your LinkedIn account."`.
9. Continue — `ButtonPrimary` full-width 44px `"Claim my project page"`. Disabled until handle available.
10. Fine print `"You can change any of this in settings."` `12/400 / --muted-foreground`.

**Prefilled from OAuth:** `displayName`, `profilePicture`, `email`. Track selection happens later (post-login nudge). GitHub not surfaced here.

**Not on this page:** bio/one-liner, tags (auto-detected later via GitHub), track.

**States:** Loading = skeleton 64px circle + 2 inputs + button. Error LinkedIn data unavailable = blank fields with placeholders, non-blocking. Duplicate email = inline error `"An account with this email already exists. Sign in instead."` + sign-in link.

**Mobile 375px:** Full-width card, 16px margin. Suggestion chips wrap.

**Accessibility:** Avatar change `aria-label="Change profile photo"`. Suggestion chips keyboard-navigable, `role="button"`. Email `aria-readonly="true"`. Tab: avatar → name → handle → continue. Handle status `aria-live`.

---

### 3.5 Authenticated — Dashboard Core

#### Dashboard — `/dashboard`

**Shell:** AppShell
**Focus:** Glance at current state, act on the one most important next thing. Not a workspace.
**Audience:** Returning builder, daily or weekly.
**Above-the-fold goal:** "I know where I stand and what to do next" in 3 seconds.

**Ambient glows:** Blue 600px opacity 0.4 behind stat row. Indigo 500px opacity 0.3 behind suggested-action.

**Block 1 — Page Title Row** (64px)

- Title `"Welcome back, [first name]"` Geist `28/700 / #EAEDF3`.
- Subtitle `"Last active 2 days ago"` Inter `13/400 / #5C6078`.
- No right action. Resist adding one.

**Block 2 — Cohort Countdown Card** (cohort members only; else omit entirely)
`GlassCardAccent`, full-width, 96px, `20px radius / 24px padding`.

- Left: overline `"COHORT · SPRING 2026"` Geist `11/700 / #3B82F6 / 1px tracking`. Then `"14 days until Demo Day"` Geist `18/600 / #EAEDF3`. Then `"Next session: Thursday, 7 PM"` Inter `13/400 / #8B8FA5`.
- Right: `ButtonGhost` `"Open cohort tools"` + `ChevronRight 16px`.
- Hover: border `rgba(59,130,246,0.18)`, shadow `rgba(59,130,246,0.08)`.

**Block 3 — 3-up StatTile Row**
Three `GlassCardElevated` tiles, gap 16px, flex-1 each, `glass-strong / 20px radius / 24px padding`.

Tile 1 — Profile views (7d): value Geist `36/700` e.g. `"47"`, label Geist `13/500 / #8B8FA5` `"profile views · 7 days"`. Trend chip pill `9999px / 8x20 padding / 12/500 Geist`. Positive: `rgba(92,184,92,0.12)` fill, `#5CB85C` text, `"+12%"` + `TrendingUp 12px`. Negative: `rgba(232,93,93,0.1)` fill, `#E85D5D`, `TrendingDown`. Neutral: muted, no icon.

Tile 2 — Vouches received: e.g. `"3"` / `"vouches received"`. Trend `"+1 this week"`; if 0, chip reads `"none yet"` tertiary.

Tile 3 — Work entries (7d): `"12"` / `"work entries · 7 days"`. Trend `"+4 vs last week"` / `"same as last week"` / `"-2 vs last week"`.

Hover: shadow lifts `0 8px 40px → 0 12px 48px rgba(0,0,0,0.16)`. No fill change.

**Block 4 — Suggested Action Card**
`GlassCardAccent` full-width, `20px / 20px 24px padding`. One card. One action. Priority logic:

| Condition                   | Headline                                   | Sub                                                                                              | CTA                                                |
| --------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `vouchCount === 0`          | `"Your work hasn't been vouched for yet."` | `"Send your first vouch link — it takes 30 seconds for someone who saw you build."`              | `"Send vouch link"` → `/dashboard/profile#vouches` |
| `githubConnected === false` | `"GitHub isn't connected."`                | `"Connect it once and your project page starts building itself from your commits."`              | `"Connect GitHub"` → `/dashboard/integrations`     |
| `profileCompleteness < 60`  | `"Your project page is half-built."`       | `"Add a one-liner, your live URL, and one tag. That's the difference between noise and signal."` | `"Finish your profile"` → `/b/[handle]/edit`       |
| `projectCount === 0`        | `"No projects yet."`                       | `"Add your first project — import from GitHub or create one manually."`                          | `"Add a project"` → `/dashboard/projects/new`      |
| `workEntriesLast7d === 0`   | `"You haven't logged work this week."`     | `"What did you ship? Log it — takes 2 minutes."`                                                 | `"Log work"` → `/dashboard/log`                    |
| all clear                   | `"You're building in public."`             | `"Share your project page."`                                                                     | `"Copy link"` (clipboard)                          |

Layout: Left — Lucide icon 20px `#3B82F6` + headline Geist `15/600` + sub Inter `13/400 / #8B8FA5`, stacked, gap 4px. Right — `ButtonPrimary` 40px with CTA.

**Block 5 — 2x2 Category Summary Grid**
Four `GlassCard` tiles, gap 16px, 2 cols. Each `20px radius / 20px padding`, hover lifts border to `0.094`.

Per card: Lucide icon 20px `#8B8FA5` top-left, title Geist `16/600`, status Inter `13/400 / #8B8FA5`, `ArrowRight 16px / #5C6078` bottom-right.

- **Profile** — `User`. Status `"Public · 47 views this week"` or `"Private · hidden from search"`.
- **Integrations** — `GitBranch`. `"GitHub connected · synced 2h ago"` or `"GitHub not connected"`.
- **Projects** — `FolderOpen`. `"3 projects · 1 active"` or `"No projects yet"`.
- **Opportunities** — `Briefcase`. `"4 saved · 12 matches"` or `"Browse open opportunities"`.

Click target = entire card.

**Block 6 — Recent Activity Feed**
`SectionHeader` `"Recent activity"` Geist `16/600`. No "View all" — 5 entries, not pageable.

Five `GlassRow`, `14px radius / 12x16 padding`, gap 8px. Event types (Lucide 20px / `#8B8FA5`):

- Profile view: `Eye` — `"Your project page was viewed"` + referrer if known (`"from linkedin.com"`).
- Vouch received: `MessageSquare` — `"[Name] vouched for you"`.
- Work logged: `PenLine` — `"You logged work on [Project]"`.
- Milestone submitted: `CheckCircle` — `"Milestone submitted for Week [N]"`.
- GitHub push: `GitCommit` — `"Pushed to [repo]"`.
- Project created: `FolderPlus` — `"[Project] created"`.
- Cohort event: `Users` — `"Session [N] recorded"`.

Row: icon left 20px, event line Inter `14/500 / #EAEDF3` flex-1, timestamp Inter `12/400 / #5C6078` right. Hover: fill `0.02 → 0.04`.

**States:**

1. Default
2. Empty (new user) — skip cohort + stat row entirely. Title row + suggested action ("Add a project") + activity feed `EmptyState` (`Activity 24px` tertiary, `"Your activity will show up here as you build."`, no CTA).
3. Loading — skeleton: 96px cohort rect, three 104px stat tiles, 80px accent card, 2x2 80px tiles, five 52px rows. All `0.024` fill, no border.
4. Error — destructive card, `"Dashboard couldn't load"`, secondary Retry + ghost Report.

**Mobile (375px):** Stat row vertical stack. Category grid stays 2-col, smaller padding (16px). Cohort countdown stacks text + full-width CTA.

**Accessibility:** Touch ≥ 44px. Trend chip color not sole indicator — icon required. StatTile labels `aria-label` includes unit. Activity feed `role="list"` + `role="listitem"`.

---

#### Projects List — `/dashboard/projects`

**Shell:** AppShell
**Focus:** See all projects, judge status without opening, jump in.
**Above-the-fold goal:** All projects, current status, one-click entry.

**Block 1 — Title Row**

- Title `"Projects"` Geist `28/700`.
- Subtitle `"3 projects"` Inter `13/400 / #5C6078` (pluralized, suppressed if 0).
- Right: `ButtonPrimary` `"New project"` + `Plus 16px` → `/dashboard/projects/new`.

**Block 2 — Filter Chips**
Horizontal scroll, gap 8px, no wrap. `GlassRow` pills `9999px / 6x14 padding / Geist 13/500`.

States — Inactive: `0.02` fill, border `0.032`, `#8B8FA5` text. Hover: `0.04` fill, `0.063` border, `#EAEDF3` text. Active: `rgba(59,130,246,0.1)` fill, `rgba(59,130,246,0.2)` border, `#3B82F6` text.

Chips: `All` · `Active` · `Shipped` · `Archived`. Count badge tertiary pill appended when >0.

**Block 3 — Project Card Grid**
2-col, gap 16px. Each `GlassCard / 20px radius / padding 0` (thumbnail bleeds top) then 16px side/bottom.

Card:

1. **Thumbnail** 160px height, `radius 20px 20px 0 0`, overflow hidden. Live screenshot `<img>` `object-fit: cover`. Fallback: glass tile, project initial Geist `48/700 / #EAEDF3 / 40% opacity`, centered, bg `rgba(255,255,255,0.03)`. Three-dot menu (`MoreHorizontal 16px / ButtonGhost 32px`) absolute `top: 12px right: 12px`.
2. **Content** padding `16px 20px 20px`:
   - Title Geist `18/600`.
   - Repo URL row: `GitBranch 14px / #5C6078` + Inter `13/400 / #5C6078` repo name + `StatusDot 8px` (success deployed, muted no data, warning down).
   - Last activity Inter `12/400 / #5C6078` — `"Active 3h ago"` / `"Last logged 4 days ago"`.
   - Tag row: `Tag` components, gap 6px, max 3 visible then `"+2 more"` tertiary pill.

**Three-dot menu** (click, not hover) — `GlassCard` dropdown `min-width 160px / 14px radius / 8px padding`:

- `Edit` — `Pencil 14px` → project detail.
- `View project page` — `ExternalLink 14px` → `/b/[handle]` new tab.
- `Archive` — `Archive 14px / #8B8FA5`. `Dialog` confirm `"Archive [Project]?"` + `"Archived projects are hidden from your project page."` + secondary Archive + ghost Cancel.
- `Delete` — `Trash2 14px / #E85D5D`, `ButtonDanger` in dialog, requires typing project name.

Drag-to-reorder: not in this spec. Sorted by `lastActiveAt` desc. Manual ordering = scope creep.

Card hover: shadow lifts, border `0.063 → 0.094`. Cursor pointer, click anywhere outside three-dot opens detail.

**States:**

1. Default
2. Empty (no projects) — full-width `GlassCard` `EmptyState`: `FolderOpen 32px / #5C6078`, `"You haven't added any projects yet."` Inter `14/500 / #8B8FA5`, two CTAs side-by-side: `ButtonPrimary "Import from GitHub"` (if connected) or `ButtonSecondary "Connect GitHub"` + `ButtonGhost "Create manually"`.
3. Empty filter — inside grid: `"No [Active/Shipped/Archived] projects."` + ghost `"Clear filter"`.
4. Loading — two skeleton cards, 160px thumb rect + three content lines.
5. Error — destructive card, `"Couldn't load projects"`, retry.

**Mobile 375px:** 1-col grid. Filter chips horizontal scroll. Three-dot menu becomes bottom sheet drawer.

---

#### New Project — `/dashboard/projects/new`

**Shell:** AppShell
**Focus:** Create a project in under 60 seconds via either path.
**Above-the-fold goal:** Choose path — GitHub or manual — done in one form.

**Block 1 — Title Row**

- Title `"New project"` Geist `28/700`.
- Subtitle `"Add a project to your page"` Inter `13/400 / #8B8FA5`.

**Block 2 — Path Picker**
Max-width 640px, centered. Two `GlassCardAccent` tiles side-by-side, gap 16px, 20px padding, 20px radius. Each: icon 24px, title Geist `16/600`, description Inter `13/400 / #8B8FA5`.

- Left: `GitBranch` `"Import from GitHub"` / `"Pull in repos you've already built."`
- Right: `FilePlus` `"Create manually"` / `"Name it, describe it, link it."`

Selected: border `rgba(59,130,246,0.25)`, shadow `0 0 0 2px rgba(59,130,246,0.15)`. Unselected: opacity 0.6.

Default: GitHub if connected, else manual.

**Block 3 — GitHub Import Form** (when GitHub selected)
`GlassCard / max-width 640px / 20px radius / 24px padding`, animates `opacity 0→1 + translateY 8→0 / 200ms ease-out`.

- Section header Geist `14/600` `"Your repositories"` + Inter `12/400 / #5C6078` right `"Showing repos from github.com/[username]"`.
- Search: `12px radius / 40px / Search 14px prefix`, placeholder `"Filter repositories..."`.
- Repo list: scrollable `max-height 320px`, `GlassRow` per repo `14px radius / 12x16 padding`:
  - Left: `Book 16px / #5C6078` + repo name Inter `14/500` + `"private"` pill (`rgba(245,158,11,0.1)` fill, `#F59E0B` text) if private.
  - Right: custom glass checkbox `20x20 / 6px radius`. Unchecked: `0.04` fill, `0.094` border. Checked: `#3B82F6` fill, `Check 12px` white.
  - Already-imported: dimmed, `"Already added"` Inter `12/400 / #5C6078` right, no toggle.
- Below: `ButtonPrimary` `"Import 2 projects"` (count updates live), disabled if 0 selected. On submit: repos created, toast `"2 projects added"`, redirect to `/dashboard/projects`.
- GitHub not connected: list replaced by `CTABanner` `"Connect GitHub to import"` + `ButtonPrimary "Connect"`.

**Block 4 — Manual Create Form** (when manual selected)
Same `GlassCard`. Fields stacked, gap 16px:

- **Title** input `12px / 40px`, label `"Project name"`, placeholder `"What are you building?"`.
- **Description** textarea `96px`, label `"What does it do?"`, placeholder `"One or two sentences. Be direct."`.
- **Repo URL** input, label `"Repo URL"` + optional tag, placeholder `"github.com/you/project"`. On blur: inline `StatusDot` validation.
- **Live URL** input, label + optional tag, placeholder `"yourproject.com"`.
- **Tags** typeahead, max 5, `Tag` pill renders inline, `×` removes.

Live preview pane: not in this spec — short form, preview would split attention. Revisit later.

CTA: `ButtonPrimary` full-width 40px `"Create project"`. Disabled until title filled.

**States:**

1. Default — GitHub tab if connected, else manual.
2. Loading repos — skeleton rows.
3. Not connected — CTA banner.
4. Submit loading — button spinner, label `"Creating..."`.
5. Error — destructive Toast `"Couldn't create project. Try again."`, button re-enables.

**Mobile 375px:** Path picker stacks. Form single col. Repo list scrolls native.

---

#### Project Detail — `/dashboard/projects/[projectId]`

**Shell:** AppShell
**Focus:** Edit a project, log milestones against it, see its activity.
**Above-the-fold goal:** Title, status, milestone timeline visible without scrolling on desktop.

**Two-column** — left `calc(100% - 320px - 24px)` / right `320px`, gap 24px.

**Left:**

Block 1 — Project meta `GlassCard / 24px`:

- Title inline editable Geist `22/600 / #EAEDF3`. Click → text input, `border-bottom 1px rgba(59,130,246,0.3)`, pencil icon on hover. Save on blur via debounced PATCH.
- Description Inter `14/400 / #8B8FA5`, same inline-edit. Click → textarea.
- URL row pair: Repo + Live as two `GlassRow` pills stacked, each Lucide icon + editable text + copy icon right.
- Tags: `Tag` pill row, `+` ghost to add, click to remove.

No edit drawer. Edit-in-place IS the UX. Drawer rejected: hides content being edited.

Block 2 — Milestone Timeline `GlassCard / 24px`:
`SectionHeader` `"Milestones"` + count badge + ghost `"View on project page"` right.

**"Add milestone" composer pinned at top** (current moment first):
`GlassCardAccent / 14px radius / 16px padding`, three textareas:

- `"Shipped"` Inter `13/400`, placeholder `"What did you ship this week?"` (Builder) / `"What did you complete or move forward?"` (Impact Builder).
- `"Learned"` placeholder `"What changed your thinking?"` (both).
- `"Next"` placeholder `"What are you doing next week?"` (Builder) / `"What's the next concrete step?"` (Impact Builder).

Track detection via `builderMode`.

Below textareas — Evidence chip row: `"Add evidence"` ghost + `Paperclip 14px`. Click → popover URL input `32px` + `"Add"` button. Each chip: favicon 12px + truncated domain + `×`. Max 5.

Submit: `ButtonPrimary` `"Save milestone"` right. Hint Geist `12/400 / #5C6078` `"Cmd+Enter"` left.

Past milestones: `GlassRow / 14px / 16px padding`, left border accent `3px solid rgba(59,130,246,0.3)`. Date Geist `12/600 / #5C6078` overline. Shipped/Learned/Next labeled paragraphs (label Geist `13/600 / #8B8FA5`, body Inter `13/400 / #EAEDF3`). Evidence chips bottom. `Edit` ghost top-right — click converts row to inline composer pre-filled, save on submit, revert on Escape.

**Right (sticky `top: 32px`):**

Block 1 — Status Panel `GlassCardAccent / 24px`:

- `StatusDot` + Geist `15/600` `"Live"` / `"Down"` / `"No deploy data"` color-coded.
- `"Last commit"` row: `GitCommit 14px` + Inter `13/400 / #8B8FA5` + timestamp.
- `"Last deploy"` row: `Rocket 14px` + same.
- `"Project page"` row: `ExternalLink 14px` + `"View your page"` link `#3B82F6`.

Block 2 — Mini Heatmap `GlassCard / 16px`:
`Heatmap` 12-week, 7×12 grid, 10px cells, gap 3px. Caption Inter `12/400 / #5C6078` — `"47 entries · 12 weeks"`.

Block 3 — Linked Vouches `GlassCard / 16px`:
`SectionHeader` `"Vouches"` + ghost `"Send link"` right. `AvatarStack` 24px / -8px overlap + Inter `13/400 / #8B8FA5` `"3 vouches"`. If 0: `"No vouches yet"` + ghost `"Send your first"`.

**States:**

1. Default
2. Loading — left two skeleton cards, right tall skeleton.
3. Empty (brand new) — meta card pre-filled. Timeline shows only composer + `EmptyState` `"Log your first milestone to start building your story."` (composer is the CTA).
4. Error — destructive card, retry.

**Mobile 375px:** Single column. Right pane below left. Sticky removed.

---

#### Work Log — `/dashboard/log`

**Shell:** AppShell
**Focus:** Capture today's shipped/learned/next in under 2 minutes.
**Audience:** End-of-session or end-of-week recurring use.
**Above-the-fold goal:** Compose card front and center. No friction.

**Ambient glow:** Blue 500px opacity 0.4 behind compose.

**Block 1 — Title Row**

- Title `"Work log"` Geist `28/700 / #EAEDF3`.
- Subtitle day-relative `"Today, Monday April 28"` Inter `13/400 / #5C6078`.
- Right: project selector — `GlassRow` `<select>`, `12px / 40px`, `FolderOpen 14px` prefix. Options: `"All projects"` (default) + each project. Selecting → compose gains project tag chip below title.

**Block 2 — Compose Card** (sticky `top: 32px` on scroll — daily-driver, stays accessible while history scrolls)
`GlassCardAccent / 20px radius / 24px padding`, full-width.

Composer header: Geist `16/600` `"Log your work"` left + autosave indicator right: `Cloud 14px / #5C6078` + Inter `12/400 / #5C6078` `"Saved"` / `"Saving..."` / `"Unsaved changes"`. Crossfade `150ms`.

Three textareas, gap 16px:

1. **Shipped** label Geist `13/600 / #8B8FA5` above. `12px radius / 72px min / vertical resize`.
   - Builder placeholder `"What did you build, launch, or complete?"`.
   - Impact placeholder `"What did you finish, deliver, or move forward?"`.
   - Focus: border `rgba(59,130,246,0.2)`, shadow `0 0 0 2px rgba(59,130,246,0.08)`.

2. **Learned**. Both tracks: `"What changed your thinking or surprised you?"`.

3. **Next**.
   - Builder: `"What are you building next?"`.
   - Impact: `"What's the next concrete action?"`.

Track detection via `user.builderMode`. Default Builder.

Textarea: `rgba(255,255,255,0.03)` fill, `0.063` border, `12px` radius, Inter `14/400 / #EAEDF3`, placeholder `#5C6078`.

**Auto-save:** `localStorage` draft keyed `userId+date`. Saves on every keystroke 800ms debounce. Revisit same day: silent restore, indicator shows `"Draft restored"` 2s then `"Saved"`.

Evidence chip row: `"Add evidence"` ghost + `Paperclip 14px`. Click → inline URL input expands (no popover). Each: favicon 12px + domain chip + `×`. Max 5.

Footer: Left Geist `12/400 / #5C6078` `"Cmd+Enter to submit"`. Right `ButtonPrimary` `"Log work"` 40px. Disabled until at least one textarea has content.

Submit: success → compose clears, textareas animate out (`height 0 / opacity 0 / 300ms`), `Toast` bottom-center `"Work logged."` 4s. Past entries optimistic insert at top.

**Block 3 — Past Entries**
Grouped by week with `SectionHeader` Geist `13/500 / #8B8FA5` `"This week"` / `"Last week"` / `"Apr 14–20"`. Gap 8px within week, 24px between.

Each entry: `GlassRow / 14px / 16px padding`. Left: date chip Geist `12/600 / #5C6078` `"Mon Apr 28"`, stacked Shipped/Learned/Next labeled blocks (label Geist `13/500 / #8B8FA5`, body Inter `13/400 / #EAEDF3`). Evidence chips bottom. Right: `Pencil 16px` ghost — click → inline edit composer pre-filled. Save via `"Update"` button or Cmd+Enter. Cancel via Escape or `"Cancel"` ghost.

Empty fields show `"—"` Inter `13px / #5C6078`.

No delete here. Destructive belongs in project detail.

**States:**

1. Default
2. First time (0 entries) — compose only, below: `EmptyState GlassCard` `BookOpen 24px / #5C6078`, `"Start logging your work. It builds your story over time."` no CTA.
3. Loading past — skeleton rows. Compose does not skeleton.
4. Submit error — compose not cleared, `Toast --destructive` `"Couldn't save. Try again."`, button re-enables.

**Mobile 375px:** Sticky compose `top: 0` (bottom-bar nav at 60px makes top sticky correct). Textareas `min-height 56px`. Evidence row horizontal scroll. Past entries single col.

**Accessibility:** Textareas `aria-label` matching labels. Autosave `aria-live="polite"`. Submit `aria-disabled` (not `disabled`) when empty. Cmd+Enter additive — button always present.

---

### 3.6 Authenticated — Dashboard Secondary

#### Integrations — `/dashboard/integrations`

**Shell:** AppShell
**Focus:** Connect and configure data sources that make the project page self-updating.
**Above-the-fold goal:** See what's connected, what's not, take one action to close the gap.

**Title row:** `"Integrations"` Geist `28/700` + subtitle Inter `14/400 / --foreground-secondary` — `"Your project page updates itself — these are the connections that make it happen"`.

Below: one `GlassCard / 20px / 24px padding / gap 12px` containing all integration rows. Each row `GlassRow / 14px / 12px padding`, hover `0.04` fill.

**Row anatomy** (flex, align-center, gap 16px):

- Left: 40x40 glass tile `glass-elevated / 12px radius` with logo or Lucide icon 20px tinted `--foreground-secondary`.
- Center-left: name Geist `14/600` + status Inter `12/400 / --foreground-secondary` (`"Last synced 4 minutes ago"` / `"Not connected"`).
- Center: `StatusDot 8px` — success connected, warning stale (>24h), muted disconnected.
- Right: 40px button. Disconnected → `ButtonPrimary "Connect"`. Connected → `ButtonGhost "Manage"`.

**GitHub Manage drawer** (right-side `glass-strong / 480px / full-height / 24px padding / shadow -16px 0 48px rgba(0,0,0,0.3)`):

- Header: `"GitHub"` `18/600` + `StatusDot` + `"github.com/[username]"` `13/400 --foreground-secondary`. Top-right: ghost `"Disconnect"` `--destructive`.
- **Repo Sync** `GlassCard`: checkbox list (up to 10). Each: name `13/500`, language tag, last commit timestamp. Per-repo toggle. Ghost `"Sync all"`.
- **Webhook Health** `GlassCard`: last 5 webhooks. Row: event type `Tag`, timestamp, status dot. Ghost `"Re-deliver"` on failed. Empty: `EmptyState Webhook` icon `"No webhook activity. Push a commit to verify."`.
- **Auto-logging** toggle row: `"Auto-log commits as work entries"` `Switch` on default. Sub `12/400 --foreground-secondary` `"Commits sync as entries in your work log."`.

**GitHub disconnected:** Status `"Connect to auto-populate your project page."`. No webhook section.

**URL Monitor:** Drawer shows current URL, last check (success/destructive), check frequency dropdown (1h / 6h / 24h, default 6h), 7d uptime `StatTile 24/700`. Ghost destructive `"Remove URL"`. Disconnected: inline URL input + `ButtonPrimary "Start monitoring"`.

**Resend / Email:** No OAuth. Toggles: `"Weekly digest emails"` `Switch` + sub `"Sent every Sunday. Includes your work summary and new opportunities."` Then `"Notification emails"` `Switch` (vouch received, page viewed).

**Badge embed:** Always-available, no connect state. Manage drawer has two `code` blocks (`glass-elevated / --radius-sm`): "Buffalo Builder" + "Built with Buffalo" badges. Each with `ButtonGhost "Copy"` + `Clipboard` icon. Click → `Toast "Copied to clipboard"`.

**New integration slot:** Last row, dashed `0.04` border, `Plus` muted, `"More integrations coming. Tell us what you need →"` `13/400`. Ghost `"Request"` opens external typeform.

**States:**

- Empty (nothing connected): `EmptyState` above list. `Link` icon, `"Nothing is connected yet. Start with GitHub — it only takes 30 seconds."` `ButtonPrimary "Connect GitHub"`.
- Loading: skeleton rows, shimmer.
- Error per row: warning dot, `"Sync failed"`, ghost `"Retry"`.

**Microcopy:** Connect / Manage / Disconnect / Re-deliver / Start monitoring / Copy. No jargon.

**Mobile:** Drawer = full-width bottom sheet. Buttons stack below status. Truncate at 200px.

**Accessibility:** Card `role="list"`, rows `role="listitem"`. Drawer `role="dialog"`, focus trap, Escape closes. Status dots `aria-label`.

---

#### Opportunities (Authed) — `/dashboard/opportunities`

**Shell:** AppShell
**Focus:** Surface opportunities most likely to match your skills + track saved.
**Audience:** Authenticated builder browsing.
**Above-the-fold goal:** Top matches exist, are relevant, one click away.

**Title row:** `"Opportunities"` Geist `28/700` + `"Matched to your skills. Updated daily."` Inter `14/400 / --foreground-secondary`.

**Matched for you panel** — `GlassCardAccent` full-width / 24px. Overline `"Matched for you"` Geist `11/700 / --primary / uppercase / 1px tracking`. Three horizontal `GlassRow` mini-cards inside: type `Tag`, title Geist `14/600`, org Inter `13/400`, match score pill `8px radius / --primary 0.1 fill / --primary text` `"94% match"`. Ghost `"View all matches"` right. If no skills tagged: `CTABanner` `"Add skills to your profile to unlock matching."`.

**Filter row** — same as public + `"Saved"` chip. Active: `glass-elevated` fill, `--primary` border, `--foreground` text. Inactive: `glass-row`.

**Grid** — same as public, two-col / one-col. Bookmarked cards show filled `Bookmark / --primary`. Tap → optimistic fill + `Toast "Saved. View in Saved tab."`.

**Saved tab state:** chip active. Grid shows only saved. Empty saved: `EmptyState Bookmark` `"Bookmark opportunities to find them fast."` (filter chips ARE the CTA).

**States:** Loading skeleton grid. Error destructive card, Retry + Report. Empty filter `"No matches for that filter. Try removing one."` + reset ghost.

**Mobile:** Matched panel collapses to single scrolling row of pills. Filter chips horizontal scroll.

---

#### Cohort — `/dashboard/cohort`

**Shell:** AppShell
**Focus:** Cohort home — tools, pod, sessions, resources.
**Audience:** Cohort members only. Non-members see `CohortGate` `GlassCardAccent` CTA: `"Solo builders get a project page. Cohort builders get a career."` + `ButtonPrimary "Apply to cohort"`.
**Above-the-fold goal:** Pick the tab, see what's active, get to work.

**Tab bar** — `GlassCard / 20px / 8px padding / gap 4px`, full width below title. Tabs: Tools / People / Events / Content. Active: `glass-elevated` fill, `--foreground / 14/600`. Inactive: transparent, `--foreground-secondary / 14/500`. `role="tablist"`.

**Tools tab** — 2x2 `GlassCard` grid, gap 24px. Each: icon 24px `--primary`, title Geist `16/600`, description Inter `13/400`, `ButtonGhost "Open"` bottom-right. Open pushes a full route (not drawer — these editors need room).

- **Business Model Canvas** — `Layout` icon. `"Map your business model"`. → `/dashboard/cohort/workspace/canvas`. Canvas: 9-block grid, each `GlassCard` block labeled (Key Partners / Activities / Resources / Value Prop / Customer Relationships / Channels / Customer Segments / Cost / Revenue). Each block: label overline Geist `14/500 / --foreground-secondary`, editable textarea body, autosave indicator `12/400 / --muted-foreground` `"Saved just now"` bottom-left.
- **Document Manager** — `FileText` icon. `"Your links, files, and context — organized."` → `/dashboard/cohort/workspace/docs`. `GlassRow` list of docs/links. Top: `"Add document"` ghost. Each row: title + URL + type tag + trash ghost.
- **Weekly Updates** — `RefreshCw` icon. `"Structured weekly reflections."` → `/dashboard/cohort/workspace/updates`. Mirrors `/dashboard/log` compose pattern — Shipped/Learned/Next textareas in `GlassCardAccent`, past entries timeline below.
- **Project Journey** — `GitBranch` icon. `"See how far you've come."` → `/dashboard/cohort/workspace/journey`. Vertical timeline of milestones with dates, sub-blocks, evidence chips.

Empty per card: `EmptyState` inside with prompt. E.g. BMC: `"What problem are you solving and for who? Fill in your first block."`.

**People tab** — two sections.

**Pod section** — `GlassCardAccent / 24px`. Header `"Your Pod"` Geist `16/600` + count `13/400` `"(5 members)"`. Member grid: 4–6 `GlassRow` cards `grid-cols-2`. Each: 40px avatar, name `14/600`, track `Tag`, handle link `12/400 --primary`. Click avatar → `/b/[handle]` new tab.

**Pod Comments** — `GlassCard` below. Header `"Pod thread"` `16/600` + `"Only your pod sees this"` `13/400 --muted-foreground`. Stacked comment rows (`GlassRow`): 32px avatar left, name `13/600` + timestamp `12/400 --muted-foreground`, body `14/400 --foreground`. Replies indented 32px, left border `2px rgba(255,255,255,0.063)`. Composer pinned bottom: 40px avatar left, textarea `glass-row` `placeholder="Say something to your pod..."`, `ButtonPrimary "Post"` right. Max 4 rows. Submit on Enter (Shift+Enter newline).

Empty: `EmptyState MessageSquare` `"Start the conversation. Your pod is here."`.

**Events tab** — three sections.

**Next session card** — `GlassCardAccent / 24px`. Left: `"UPCOMING"` overline Geist `11/700 / --primary / uppercase`. Title `18/600`, date/time Inter `14/400`, facilitator avatar + name `13/400`. Right: countdown `StatTile` (`36/700` value, `13/500` `"days until session"`). Below: `ButtonPrimary "RSVP"` + `ButtonGhost "Add to calendar"`. RSVP'd: `ButtonSecondary "RSVP'd"` + `StatusDot --success` inline (no checkmark — text only).

**Demo Day countdown** — if active (within 14 days): full-width `GlassCardAccent` with blue glow, `"Demo Day"` overline, large `StatTile` (`48/700` days/min/sec live), ghost `"Invite your network"`.

**Past sessions** — `SectionHeader "Past sessions"` + ghost `"View recordings"`. `GlassRow` list: title `14/600`, date `12/400 --muted-foreground`, ghost `"Watch recording"` right. No recording: row `"Recording not available"` muted.

Empty: `EmptyState Calendar` `"Sessions will appear here once your cohort kicks off."`.

**Content tab** — two sections stacked.

**AI Tool Training** — `GlassCard`, `SectionHeader "AI tools"` + count muted right. `GlassRow` list of videos: 48x48 thumbnail `12px radius glass-elevated`, title `14/600`, category `Tag`, duration `12/400 --muted-foreground`. Click → `Dialog glass-strong` modal: 16:9 embed + title + description. Categories: Prompting / Building / Research / Pitching.

**Buffalo Resources** — `GlassCard`, `SectionHeader "Resources"`. `GlassRow` list: typed Lucide icon (`MapPin` orgs, `DollarSign` grants, `Users` networks), title `14/600`, description `13/400 --foreground-secondary`, category `Tag`, ghost `"Visit"` right.

Empty: `EmptyState BookOpen` `"Resources are being added. Check back after your first session."`.

**Mobile:** Tab bar horizontal scroll. 2x2 → single col. Pod grid → single col. Composer sticks bottom of viewport.

**Accessibility:** `role="tablist" / role="tab" / aria-selected`. Panels `role="tabpanel" / aria-labelledby`. Composer `aria-label="Post a comment to your pod"`.

---

#### Messages — `/dashboard/messages`

**Shell:** AppShell
**Focus:** Async 1:1 and pod communication.
**Audience:** Cohort pods + 1:1 DMs between any two builders.
**Above-the-fold goal:** Conversations, unread, open the right one.

**Two-column** fixed height (viewport minus AppShell header).

**Left rail** — 320px fixed, `glass` panel, full height, `border-right 1px rgba(255,255,255,0.063)`, 16px padding. `"Messages"` Geist `18/600` header + ghost `Edit` icon (new DM). Below: `GlassRow` search input `placeholder="Search conversations..."`. Conversation list: each `GlassRow / 14px / 12px padding`: 40px avatar, name `14/600`, last message preview `13/400 --foreground-secondary` truncated, timestamp `12/400 --muted-foreground` top-right.

Unread: blue left border `2px --primary`, name in `--foreground`, preview in `--foreground-secondary` (not further dimmed), unread count dot `9999px / --primary fill / 10/700 white` top-right of avatar. Active: `glass-elevated` fill. Hover: `0.04` fill.

Pod conversations labeled with `Tag "Pod"` right of name.

**Right pane** — flex column. Top bar: avatar + name `16/600` + `StatusDot` (online presence omitted — keep simple). No read receipts. No typing indicator — async is the design intent.

Thread — scrollable, 16px horizontal / 24px top. Messages grouped by day with date dividers: `13/400 --muted-foreground` centered text on `1px rgba(255,255,255,0.032)` lines. Sent: right-aligned `glass-elevated` bubble `12px radius / --foreground / 12x8 padding`. Received: left-aligned `glass` bubble. Timestamps `11/400 --muted-foreground` below bubble, show on hover.

Composer — pinned bottom, `border-top 1px rgba(255,255,255,0.063)`, 16px padding. Flex: ghost `Paperclip` (attachment, not yet wired — `cursor: not-allowed / 0.5 opacity / aria-disabled="true"`), `glass-row` textarea flex-1 `placeholder="Message [Name]..."` max 6 rows, `Send` icon `ButtonPrimary` 40px square. Send on Enter, newline on Shift+Enter.

**States:**

- No conversations: `EmptyState` centered right pane. `MessageSquare` icon, `"Your pod thread will appear here once you're added to a pod."` Ghost `"Back to cohort"`.
- Loading: skeleton left rail rows + right bubbles.
- Send error: bubble border `--destructive`, `"Failed to send. Retry"` `11/400` below.

**Mobile:** Left rail hidden, list full-screen. Tap → slide to thread. Back button top-left.

**Accessibility:** Thread `role="main"`. Composer `aria-label="Message composer"`. Thread `aria-live="polite"` for new messages.

---

#### Notifications — `/dashboard/notifications`

**Shell:** AppShell
**Focus:** What needs your attention.
**Audience:** Any authenticated builder.
**Above-the-fold goal:** Unread count, types of activity, most recent first.

Single column, max-width 720px centered.

Title row: `"Notifications"` Geist `28/700` + unread count `--primary` pill if nonzero (`"12 unread"` `12/600`). Right: `ButtonGhost "Mark all read"` + `CheckCheck` icon.

**Tab bar** — `GlassCard / 20px / 8px padding`. Tabs: All / Unread / Mentions. Same active/inactive treatment.

**Notification list** — vertical `GlassRow`s, gap 12px. Grouped: `SectionHeader "Today" / "Yesterday" / "Earlier this week"` `13/500 --muted-foreground`, no action link.

Each row:

- Left: 40x40 `glass-elevated / 12px radius` icon tile, typed Lucide:
  - Vouch received: `Award` `--primary`
  - Page viewed: `Eye` `--foreground-secondary`
  - Cohort session reminder: `Calendar` `--warning`
  - Pod comment: `MessageSquare` `--foreground-secondary`
  - Opportunity match: `Zap` `--primary`
  - System: `Info` `--muted-foreground`
- Center: text `14/500 --foreground` (bolded subject) + `14/400 --foreground-secondary` context. E.g. **"Sarah Chen"** vouched for your work on **"Buffalo Projects"**. Below: timestamp `12/400 --muted-foreground`.
- Right: unread dot `8px --primary` if unread. Hover-reveal ghost `"Mark read"` `12/400 --primary`.

Unread: left border `2px --primary`, bg `rgba(59,130,246,0.024)`. Read: standard.

Below list: `13/400 --foreground-secondary` `"Control which notifications you receive in"` + `--primary` link `"Settings → Notifications"`.

**States:**

- All read (Unread tab): `EmptyState Bell` `"You're all caught up."`. No CTA.
- New user: `EmptyState Bell` `"Activity on your project page will show up here. Share your page to get started."` Ghost `"Share your page"`.
- Loading: skeleton rows.

**Mobile:** Full width. Mark all read → floating `ButtonSecondary` bottom-center.

**Accessibility:** `role="feed"`, items `aria-label` summarize. Unread `aria-live`.

---

#### Settings — `/dashboard/settings`

**Shell:** AppShell
**Focus:** Account, profile, privacy, notifications, integrations, danger zone.
**Above-the-fold goal:** See all categories, find one, trust layout is complete.

**Two-column.** Left: sticky sidenav 220px. Right: max-width 680px content pane, gap 24px.

**Sidenav** — `glass / 20px / 16px padding / sticky top: 32px`. Items: Account / Profile / Privacy / Notifications / Integrations / Danger zone. Each `GlassRow / 14px / 12px padding`. Active: `glass-elevated` fill, `--primary` left border 2px, `14/600 --foreground`. Inactive: transparent, `14/500 --foreground-secondary`. Hover: `0.032` fill. Click smooth-scrolls right pane to section anchor.

**Account section** — `GlassCard`. `SectionHeader "Account"`:

- Email row: label `13/500 --foreground-secondary` `"Email"`, value `14/400 --foreground`, ghost `"Change"` right → expands inline form (new email + confirm).
- Password row: ghost `"Update password"` → inline form (current + new + confirm).
- Handle row: label `"Handle"`, value `buffaloprojects.com/b/[handle]` `14/400 --primary` link-style, ghost `"Change"` → inline form with live availability `StatusDot`.
- LinkedIn row: label + status dot. Ghost `"Reconnect"` / `"Disconnect"`.
- `ButtonSecondary "Save account changes"` bottom, disabled until dirty.

**Profile section** — `GlassCard`. `SectionHeader "Profile"`:

- Name, one-liner, track (Builder / Impact Builder) — `GlassRow` radio group. Skills tags pill editor (type to add, `×` removes). Avatar upload. Inputs `glass-row / --radius-input`.
- `ButtonSecondary "Save profile"` bottom.

**Privacy section** — `GlassCard`. `SectionHeader "Privacy"`. Three control rows:

- **Project page visibility** three-way radio: `"Private (only you)"` / `"Link-only (anyone with the link)"` / `"Public (discoverable)"`. Each option `GlassRow` with radio + label `14/600` + description `13/400 --foreground-secondary`.
  - Private: `"Your page is hidden from all visitors."`
  - Link-only: `"Anyone with your direct URL can view it. Not indexed."`
  - Public: `"Your page appears in search and in the Buffalo directory."`
- **Show in builders directory** `Switch`. `"Appear in the public builders directory at buffaloprojects.com/builders."`.
- **Work log visibility** `Switch`. `"Show your work entries on your project page."`.
- Changes apply immediately (no save). `Toast "Privacy updated"` per toggle.

**Notifications section** — `GlassCard`. `SectionHeader "Notifications"`. Toggle list, each row label `14/500` left + `Switch` right + sub `12/400 --muted-foreground` below label:

- Vouch received (default on)
- Project page viewed (on)
- Cohort session reminder (on)
- New opportunity match (on)
- Pod comment (on)
- Weekly digest email (on) — sub `"Sent every Sunday with your weekly summary."`
- Marketing emails (off default)

Saves immediately. `Toast "Notification preference updated."`.

**Integrations section** — `GlassCard`. `SectionHeader "Integrations"` + ghost `"Manage in full"` → `/dashboard/integrations`. Compact: `GlassRow` list, status dot + name + `"Connected"` / `"Not connected"` `13/400`. No deep config — that's the dedicated page.

**Danger zone section** — `GlassCard` with `--destructive` left border accent `2px rgba(232,93,93,0.15)`. `SectionHeader "Danger zone"` `16/600 --destructive`:

- **Export your data** — `Download` icon, `"Export all your data as a ZIP (milestones, vouches, settings)"` `13/400`. Ghost `"Export"` right → triggers download, `Toast "Export started. Check your email."`.
- **Delete account** — `Trash2 / --destructive`, `"Permanently delete your account and all data. This cannot be undone."`. Ghost styled as Danger `"Delete account"` right.

Click delete → `Dialog glass-strong / 440px / scrim rgba(10,13,20,0.6) + 8px blur`:

- Title `"Delete your account"` `20/700 --destructive`.
- Body `14/400 --foreground-secondary` — `"This permanently deletes your project page, all work entries, vouches, and settings. There is no undo."`.
- `GlassRow` input `placeholder="Type your handle to confirm"`. Border `--destructive` while incorrect, `--success` when matches.
- Footer: `ButtonGhost "Cancel"` left + `ButtonDanger "Delete my account"` right — disabled until match. Cursor `not-allowed` while disabled.
- Cancel + Escape dismiss.

**States:**

- Loading: skeleton sidenav + skeleton card inputs.
- Save error: `Toast --destructive "Couldn't save. Try again."` + inline retry.
- Handle conflict: inline `StatusDot --destructive` + `"That handle is taken."`.

**Mobile:** Sidenav becomes full-width dropdown select at top. Right full-width. Dialog = bottom sheet.

**Accessibility:** Sections have `id` matching sidenav. Sidenav links `aria-current="true"` active. Dialog `role="alertdialog"`, focus trap, focus returns. Danger button `aria-describedby` warning. `Switch` `role="switch" + aria-checked`.

---

### 3.7 Admin

#### Admin — `/admin`

**Shell:** AppShell (admin-only dock icon active, `Shield` Lucide).
**Focus:** Operate the platform from a single surface — no external tools needed for day-to-day.
**Audience:** Founder only.
**Above-the-fold goal:** Tab orientation + immediate data density. You know where you are in 1 second.

**Page Frame:** Title `"Admin"` Geist `28/700 / #EAEDF3`. No subtitle. Right: `StatusDot --success` + Geist `13/500 / #8B8FA5` `"Platform operational"`. 32px top, 96px left.

**Tab strip** below title, gap 12px. Six pill tabs in `glass-row` container `8px radius / 12x16 padding` each. Active: `glass-accent` fill + `#3B82F6` border + `#EAEDF3` text. Inactive: `#8B8FA5`. Tabs: Users / Cohorts / Opportunities / Vouches / Logs / Crons.

Tab content in `GlassCard / 20px / 24px padding` below.

**Users tab:**
Sticky header row inside card (`glass-elevated` to float above scroll). Columns: `[ ]` 32 · Handle 120 · Name 140 · Email 200 · Cohort 100 · Vouches 72 · Last Active 120 · Status 90 · Actions 120. Labels Geist `11/700 / #5C6078 / uppercase / 1px tracking`.

Rows `GlassRow / 14px / 12px padding (dense)`:

- Handle Geist `13/500 / #3B82F6` (links to `/b/[handle]` new tab).
- Name + Email Geist `13/400 / #EAEDF3` / Inter `13/400 / #8B8FA5`.
- Cohort: `Tag` pill or `—` tertiary.
- Vouches Geist `13/500 / #EAEDF3` integer.
- Last Active Inter `12/400 / #5C6078` relative.
- Status: `StatusDot` + `12/500` label — success active / warning suspended / muted inactive.
- Actions: three ghost icons (`UserCheck` impersonate, `Ban` suspend, `Trash2` delete). Each 32px touch, `#8B8FA5` default → `#EAEDF3` hover. Destructive (`Ban`, `Trash2`) hover `#E85D5D`. **All open `Dialog` confirm** — never inline-execute destructive ops.

**Bulk select:** Any row check reveals `glass-elevated` action bar above table (not sticky header). `"N selected"` `13/500` left + ghost `"Suspend all"` + ghost danger `"Delete all"` right. Deselect all hides bar.

Empty: `Users 32px / #5C6078`, `"No users yet."` `14/500 / #8B8FA5`. Ghost `"Invite someone"`.

**Cohorts tab:**
Split view: left 320px (cohort list) + right pane, separated by `1px glass border`.

Left: `GlassRow` per cohort. Name `13/600 / #EAEDF3` + season `Tag` + member count `12/400 / #5C6078`. Active cohort `glass-accent` border. Bottom: ghost `"+ New cohort"` + `Plus` icon.

Right detail:

- Header: name `18/600` + season pill + edit ghost.
- Three `StatTile`s: Members, Sessions completed, Active this week.
- Members list `GlassRow`s: avatar + handle + join date + remove ghost. Bottom: ghost `"Add member"`.
- Sessions: `SectionHeader "Sessions"` + ghost `"Add session"` right. Rows: date, title, attendance count.

Empty pane: `Users` icon + `"Select a cohort"` `14/500 / #8B8FA5`.

**Opportunities tab:**
Sub-tabs in card: `Pending` (count badge) / `Approved` / `Rejected`. Pill style, smaller — `12/600 / 8x12 padding`.

Each opportunity `GlassRow / 16px padding`:

- Left: title Geist `14/600 / #EAEDF3` + org Inter `13/400 / #8B8FA5` + type `Tag` + posted timestamp Inter `12/400 / #5C6078`.
- Right: `ButtonSecondary "Approve"` (success tint hover) + ghost danger `"Reject"` + `PencilLine` ghost (inline edit).

Inline edit: click `PencilLine` expands row downward into edit form (title, description, tags, deadline). `ButtonPrimary "Save"` + ghost `"Cancel"` bottom.

Rejected tab: rejection timestamp tertiary. `"Restore"` ghost replaces approve/reject pair.

**Vouches tab:**
All vouches reverse-chron `GlassRow`. Voucher name + role Geist `13/500 / #EAEDF3` / Inter `#8B8FA5` left · `"for [handle]"` `Tag` link · vouch excerpt Inter `13/400 / #8B8FA5` truncated · Inter `12/400 / #5C6078` timestamp right. Far right: `Eye / EyeOff` toggle ghost. Toggle fires immediate state change + `Toast` confirmation.

Filter chips above: All / Visible / Hidden, `glass-row` style.

Hidden vouches: 40% opacity + `EyeOff` visible — de-emphasized, not removed.

**Logs tab:**
Filter row: four `Tag` chips Auth / Cron / Webhook / Error multi-select + `13/400` text input `"Filter by keyword"` right. Below: scrollable list `max-height 600px`, styled scrollbar `2px / rgba(255,255,255,0.08)`.

Each log `GlassRow / 10px padding (extra dense)`:

- Level chip `8px radius / 10/700 uppercase`: success `"INFO"` / warning `"WARN"` / destructive `"ERROR"` / `#3B82F6` dim `"DEBUG"`.
- Category `Tag` `11/500`: Auth / Cron / Webhook / System.
- Message Inter `13/400 / #EAEDF3` flex-fill.
- Timestamp Inter `11/400 / #5C6078` right, ISO on hover, relative default.

Error rows: left edge `2px solid #E85D5D`. Warn: `2px solid #F59E0B`. None for info/debug.

Empty: `ScrollText` icon + `"No log entries match your filters."` ghost `"Clear filters"`.

**Crons tab:**
`GlassRow / 16px padding` per job:

- Job name Geist `14/600 / #EAEDF3` + schedule `Tag` (Geist `12/500 / #8B8FA5`, e.g. `"0 * * * *"`).
- Last run: Inter `12/400 / #5C6078` timestamp + `StatusDot`.
- Next run: Inter `12/400 / #8B8FA5` absolute.
- Right: ghost `"Run now"` + `Play` icon — triggers immediately, button `Loader2` spinner state, resolves to `Toast "Job queued"` or `Toast "Error: [reason]"`.

Failed last-run: cell `#E85D5D` text + `AlertCircle 12px` icon.

---

### 3.8 Role-Facing (Scope-Flagged)

#### Employer — `/employer`

**Shell:** PublicShell
**Focus:** Collect employer access requests until 5+ orgs ask — then build the portal.
**Audience:** Hiring managers, recruiting leads, startup founders evaluating candidates.
**Above-the-fold goal:** Understand what Buffalo gives them in 5 seconds. Hit the form.

**Layout:**

1. **Hero** — `GlassCard` full-width / 48px top margin. Left: overline Geist `11/700 / #5C6078 / uppercase / 1px tracking` `"FOR EMPLOYERS"`. Headline Geist `28/700 / #EAEDF3` — `"Your next hire built something. Here's the proof."`. Body Inter `14/400 / #8B8FA5 / max-width 520px` — `"Buffalo Projects tracks what student builders actually ship — commits, deployed projects, structured milestones, and endorsements from people who watched them work. No self-reported skills. No performance. Output."`. `ButtonPrimary "Request access"` (anchor to form, 40px). Blue ambient glow 500px opacity 0.35 behind card.

2. **Three-up value cards** — `GlassCard` row, gap 24px, equal-width.
   - `Search` icon. `"Find builders by what they shipped, not what they claimed."` `16/600` / `13/400`.
   - `ShieldCheck` icon. `"Every project has a commit trail, live URL, and at least one vouch."`
   - `Bell` icon. `"Post an opportunity. Matched builders see it on their project page automatically."`

3. **Request access form** — `GlassCard / max-width 560px` centered. Header `18/600` `"Get early access."` Sub `13/400 / #8B8FA5` `"We'll reach out when we open employer tools. You'll be first."`. Fields: Org name / Contact name / Work email / Use case textarea (`placeholder="What are you hiring for? What would useful look like?"`, rows 4). Inputs `glass-row / 12px / 40px` (textarea exception). `ButtonPrimary "Send request"` full-width. Below: `12/400 / #5C6078` `"No pitch. We'll only email when it's ready."`.

4. **Success state** — replaces form. `CheckCircle 32px / #5CB85C`. Geist `18/600` `"We got it."`. Inter `14/400 / #8B8FA5` — `"You're on the list. We'll reach out when employer tools are ready — probably before you've forgotten about this."`. Ghost `"Back to home"`.

**Mobile:** Single col. Hero before value cards. Form full-width 20px side padding.

---

#### University — `/university`

**Shell:** PublicShell
**Focus:** Same gate logic — collect interest from program directors until the portal is worth building.
**Audience:** Career services directors, entrepreneurship program leads, department heads.
**Above-the-fold goal:** "This tracks your students' real output — and it costs you nothing."

**Layout:** Mirrors `/employer` exactly with different copy.

1. **Hero** overline `"FOR UNIVERSITIES"`. Headline `"Your students are building. Now there's a record."`. Body — `"Buffalo Projects gives every student in your program a project page that builds itself — work logs, GitHub activity, deployed projects, and peer verification. You get a cohort dashboard. They get something real to show for it."`. CTA `"Request access"`.

2. **Three-up value cards:**
   - `GraduationCap`. `"Your cohort, tracked. See who's shipping, who needs a nudge, and who's ready to demo."`
   - `Link`. `"Connects to your existing program — we don't replace anything, we make it visible."`
   - `Award`. `"Students leave with a verified project page. Not a certificate. A record."`

3. **Form** — same structure. Use-case placeholder `"What does your program look like? How do students currently show their work?"`. Button `"Send request"`. Fine print `"No commitments. No per-seat pricing. We'll follow up when the partner tools are built."`.

4. **Success** — `CheckCircle 32px / #5CB85C`. `"We'll be in touch."` `14/400` — `"Your program sounds like exactly what we're building for. We'll reach out before we open the partner dashboard."`.

---

### 3.9 System

#### Offline — `/offline`

**Shell:** FocusShell (440px / 32px padding / centered void / blue ambient glow).
**Focus:** Communicate offline + offer one recovery path.
**Audience:** Service worker catch on failed nav.

Card:

- `WifiOff 32px / #5C6078` centered.
- Heading `18/600 / #EAEDF3` — three options (pick one per build):
  - `"You're offline."` (default — plainest)
  - `"No connection right now."`
  - `"Looks like you've lost the signal."`
- Body `14/400 / #8B8FA5` — three variants:
  - `"Buffalo Projects needs a connection. We'll pick up where you left off."`
  - `"Check your connection and try again. Your work is saved locally."`
  - `"You're not connected. Any drafts you have are safe."`
- `ButtonSecondary "Try again"` triggers `window.location.reload()`. Full-width 40px.
- Below card `12/400 / #5C6078` `"Buffalo Projects"`.

**States:** Only one. Button shows `Loader2` spinner on click.

**Mobile:** Card `calc(100vw - 40px)`.

**Accessibility:** `role="main"`, h1 heading, icon `aria-hidden`, button explicit label.

---

#### 404 Not Found — `app/not-found.tsx`

**Shell:** FocusShell
**Focus:** Acknowledge the miss and route somewhere useful.

Card:

- `MapPin 24px / #5C6078` above.
- `"404"` Geist `36/700 / #5C6078` — a label, not a headline.
- Heading `18/600 / #EAEDF3` — three variants:
  - `"That page doesn't exist."` (default)
  - `"We couldn't find that."`
  - `"Nothing here — maybe the link changed."`
- Body `14/400 / #8B8FA5` — three variants:
  - `"It may have moved, or the link might be wrong."`
  - `"The URL might be off, or this page was removed."`
  - `"Double-check the URL, or head back to somewhere real."`
- Two buttons stacked, gap 12px: `ButtonPrimary "Go home"` (`/`) · `ButtonGhost "Browse project pages"` (`/opportunities`).
- Below card `12/400 / #5C6078` `"Buffalo Projects"`.

---

#### Global Error Boundary — `app/error.tsx`

**Shell:** FocusShell
**Focus:** Acknowledge failure, offer retry, allow report without friction.

Card:

- `AlertCircle 24px / #E85D5D` centered.
- Heading `18/600 / #EAEDF3` — three variants:
  - `"Something broke."` (default — direct)
  - `"We hit an unexpected error."`
  - `"That didn't work."`
- Body `13/400 / #8B8FA5` — three variants:
  - `"This wasn't supposed to happen. You can try again or report it if it keeps breaking."`
  - `"An error occurred on our side. Retry usually fixes it."`
  - `"Something went wrong. Your work is saved — retry when you're ready."`
- Two buttons: `ButtonSecondary "Retry"` (calls `reset()`) + `ButtonGhost "Report this"` (`mailto:rhinehart514@gmail.com?subject=Error+Report`).
- Below card `12/400 / #5C6078` `"Buffalo Projects"`.

**Never show:** stack trace, error code, or "something went wrong" with no path forward.

**Accessibility:** `role="alert"`, `aria-live="assertive"`, icon `aria-hidden`.

---

## 4. Page Inventory Matrix

| Route                      | Shell  | Auth         | Public-indexable | Priority |
| -------------------------- | ------ | ------------ | ---------------- | -------- |
| `/`                        | Public | No           | Yes              | P0       |
| `/home`                    | Public | No           | No               | P2       |
| `/b/[handle]`              | Public | No           | Yes              | **P0**   |
| `/b/[handle]/edit`         | App    | Yes          | No               | P0       |
| `/opportunities`           | Public | No           | Yes              | P1       |
| `/opportunities/[id]`      | Public | No           | Yes              | P1       |
| `/vouch/[token]`           | Focus  | No           | No               | **P0**   |
| `/invite/[token]`          | Focus  | No           | No               | P1       |
| `/legal/*`                 | Public | No           | Yes              | P3       |
| `/signin`                  | Focus  | No           | No               | P0       |
| `/signup`                  | Focus  | No           | No               | P0       |
| `/join`                    | Focus  | Mixed        | No               | P1       |
| `/linkedin-complete`       | Focus  | Yes          | No               | P2       |
| `/dashboard`               | App    | Yes          | No               | P0       |
| `/dashboard/projects`      | App    | Yes          | No               | P0       |
| `/dashboard/projects/new`  | App    | Yes          | No               | P0       |
| `/dashboard/projects/[id]` | App    | Yes          | No               | P0       |
| `/dashboard/log`           | App    | Yes          | No               | P0       |
| `/dashboard/integrations`  | App    | Yes          | No               | P1       |
| `/dashboard/opportunities` | App    | Yes          | No               | P1       |
| `/dashboard/cohort`        | App    | Yes (cohort) | No               | P1       |
| `/dashboard/messages`      | App    | Yes          | No               | P2       |
| `/dashboard/notifications` | App    | Yes          | No               | P2       |
| `/dashboard/settings`      | App    | Yes          | No               | P1       |
| `/admin`                   | App    | Yes (admin)  | No               | P2       |
| `/employer`                | Public | Mixed        | No               | P3       |
| `/university`              | Public | Mixed        | No               | P3       |
| `/offline`                 | Focus  | No           | No               | P3       |
| `/not-found`               | Focus  | No           | No               | P3       |
| `/error`                   | Focus  | No           | No               | P3       |

**P0 = product can't ship without it. Design these first.**
The two P0 leverage points: `/b/[handle]` (the hero surface) and `/vouch/[token]` (the only viral mechanic).

---

## 5. Design Handoff Checklist (per page)

A page is "done" when:

- [ ] Default state matches the layout above with realistic content.
- [ ] Empty / loading / error states all designed (see §2).
- [ ] Mobile breakpoints at 375px and 768px both designed.
- [ ] All glass treatments use `DESIGN.md` tokens — no custom RGBAs.
- [ ] All text uses primary / secondary / tertiary hierarchy.
- [ ] All icons are Lucide 1.5px, no decorative SVGs.
- [ ] One ambient glow placed (blue or indigo, opacity ≤ 0.5).
- [ ] No large blue filled surfaces.
- [ ] Primary button is inverted, not blue.
- [ ] Touch targets ≥ 44px.
- [ ] WCAG AA contrast verified on all text.
- [ ] Page respects shell padding (96px left for AppShell, 32px for PublicShell).
- [ ] All interactive elements have hover, active, and focus-visible states.
- [ ] Microcopy matches PRODUCT_DIRECTION.md Language Guide (no banned terms).
- [ ] Page hands off as a Pencil (.pen) frame inside the existing kit, named `[route]/default`, `[route]/empty`, etc.
