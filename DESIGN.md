# Buffalo Projects — DESIGN.md

> The Studio. Warm dark-mode native. Daily-use tool for builders.
> Lovable's warmth inverted. Linear's density. Strava's identity. A sketchbook's ritual.

## Philosophy

The Studio is a room you walk into to build. Not a dashboard you check. Not a portfolio you maintain. A workbench where your projects live, your work accumulates, and your page builds itself.

**Six design mandates:**

1. Open to action, not status — first thing visible is doable in 60 seconds
2. Every session leaves a residue — something persists that wasn't there before
3. Loss and absence are recoverable — streaks resume, never restart
4. One dominant focus point — not a grid of equal cards
5. Filtered social, not global — peer visibility motivates, global ranking demoralizes
6. Extrinsic bootstraps, intrinsic sustains — streaks get you started, your own data keeps you

## Color System

Opacity-driven depth from a warm charcoal base (`#1c1c1c`). All surface colors derive from warm off-white at varying opacity on dark backgrounds — never arbitrary hex values. One accent color.

Inspired by Lovable's opacity model inverted: where Lovable derives grays from `#1c1c1c` opacity on cream, Buffalo derives surfaces from `#f0ede6` opacity on warm near-black.

### Dark Mode (primary)

| Token                    | Value                    | Use                                                    |
| ------------------------ | ------------------------ | ------------------------------------------------------ |
| `--background`           | `#0d0c0b`                | Page background — warm near-black, not pure black      |
| `--surface`              | `#151413`                | Cards, sidebar — one step up                           |
| `--surface-elevated`     | `#1e1d1b`                | Hover, active states, inputs                           |
| `--surface-overlay`      | `#262523`                | Modals, dropdowns, quick capture                       |
| `--foreground`           | `#f0ede6`                | Primary text — warm off-white (Lovable cream inverted) |
| `--foreground-secondary` | `#a8a49c`                | Secondary text — warm gray                             |
| `--muted-foreground`     | `#6b6862`                | Tertiary text, metadata                                |
| `--ghost`                | `#4a4844`                | AI-generated content, placeholders                     |
| `--border`               | `rgba(240,237,230,0.08)` | Card borders, dividers                                 |
| `--border-hover`         | `rgba(240,237,230,0.14)` | Hover borders                                          |
| `--border-active`        | `rgba(240,237,230,0.22)` | Active/selected borders                                |
| `--primary`              | `#6366f1`                | Accent — indigo (one color only)                       |
| `--primary-muted`        | `rgba(99,102,241,0.10)`  | Primary tint backgrounds                               |
| `--primary-hover`        | `rgba(99,102,241,0.15)`  | Primary hover                                          |

### Semantic Colors

| Token           | Value     | Use                        |
| --------------- | --------- | -------------------------- |
| `--success`     | `#22c55e` | Completed, live, connected |
| `--warning`     | `#eab308` | Expiring, urgent           |
| `--destructive` | `#ef4444` | Error, disconnected        |

### Streak Scale (emerald, quartile-based)

| Level | Value                  | Meaning        |
| ----- | ---------------------- | -------------- |
| Empty | `var(--surface)`       | No activity    |
| L1    | `rgba(34,197,94,0.20)` | Light activity |
| L2    | `rgba(34,197,94,0.40)` | Moderate       |
| L3    | `rgba(34,197,94,0.60)` | Active         |
| L4    | `rgba(34,197,94,0.85)` | Peak           |

Quartile-scaled to the builder's own max — even low-activity builders see a range.

## Typography

System font stack. No custom fonts. Fast load, native feel.

```css
--font-sans:
  ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI",
  Roboto, sans-serif;
--font-mono:
  ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, monospace;
```

### Hierarchy

| Role       | Size | Weight | Line Height | Letter Spacing | Use                        |
| ---------- | ---- | ------ | ----------- | -------------- | -------------------------- |
| Display    | 32px | 600    | 1.10        | -0.03em        | Page titles                |
| Heading    | 20px | 600    | 1.25        | -0.02em        | Section headers            |
| Subheading | 16px | 500    | 1.4         | -0.01em        | Card titles, project names |
| Body       | 14px | 400    | 1.5         | normal         | Content, descriptions      |
| Small      | 12px | 400    | 1.5         | normal         | Metadata, timestamps       |
| Tiny       | 11px | 500    | 1.4         | 0.03em         | Badges, labels, uppercase  |
| Mono       | 12px | 400    | 1.5         | normal         | Stats, counts, streaks     |

**Two weights for content:** 400 (body) and 600 (headings).
**One UI weight:** 500 for interactive elements (buttons, nav items).
No weight 700 anywhere.

**Negative letter-spacing at display sizes** — the signature of editorial typography. Gets tighter as size increases.

## Spacing

8px base. Editorial generosity at section boundaries, tight inside cards.

| Token        | Value | Use                       |
| ------------ | ----- | ------------------------- |
| `--space-1`  | 4px   | Inline gaps, icon padding |
| `--space-2`  | 8px   | Tight element spacing     |
| `--space-3`  | 12px  | Card internal gaps        |
| `--space-4`  | 16px  | Standard card padding     |
| `--space-5`  | 20px  | Comfortable padding       |
| `--space-6`  | 24px  | Component gaps            |
| `--space-8`  | 32px  | Section spacing           |
| `--space-10` | 40px  | Major section gaps        |
| `--space-12` | 48px  | Page-level breathing      |
| `--space-16` | 64px  | Hero spacing              |

**The Lovable rhythm:** tight inside (12-16px card padding), lavish outside (32-64px between sections). This contrast creates editorial breathing room without wasting screen real estate inside components.

## Border Radius

| Token           | Value  | Use                         |
| --------------- | ------ | --------------------------- |
| `--radius-sm`   | 4px    | Badges, inline elements     |
| `--radius-md`   | 6px    | Buttons, inputs             |
| `--radius-lg`   | 8px    | Small cards, tags           |
| `--radius-xl`   | 12px   | Project cards, panels       |
| `--radius-2xl`  | 16px   | Modals, featured containers |
| `--radius-full` | 9999px | Pills, avatars, toggles     |

## Elevation

Warm luminance stepping. Four levels. No box shadows on cards — borders define boundaries (Lovable pattern).

| Level        | Background | Border                   | Use                   |
| ------------ | ---------- | ------------------------ | --------------------- |
| 0 — Base     | `#0d0c0b`  | none                     | Page background       |
| 1 — Surface  | `#151413`  | `rgba(240,237,230,0.08)` | Cards, sidebar        |
| 2 — Elevated | `#1e1d1b`  | `rgba(240,237,230,0.12)` | Hover, active, inputs |
| 3 — Overlay  | `#262523`  | `rgba(240,237,230,0.14)` | Modals, dropdowns     |

No drop shadows on cards. Depth comes from warm luminance difference + subtle warm-tinted borders.

Exception: overlays (modals, quick capture) get one atmospheric shadow:

```css
box-shadow:
  0 16px 48px rgba(0, 0, 0, 0.5),
  0 4px 12px rgba(0, 0, 0, 0.3);
```

## Components

### Buttons

**Primary Dark (Lovable inset shadow technique, inverted):**

```css
background: var(--foreground); /* #f0ede6 — warm off-white */
color: var(--background); /* #0d0c0b */
padding: 8px 16px;
border-radius: 6px;
font-weight: 500;
font-size: 14px;
box-shadow:
  rgba(255, 255, 255, 0.2) 0px 0.5px 0px 0px inset,
  rgba(0, 0, 0, 0.3) 0px 0px 0px 0.5px inset;
```

Active: `opacity: 0.85`

**Ghost Button:**

```css
background: transparent;
border: 1px solid var(--border-hover);
color: var(--foreground);
border-radius: 6px;
```

**Accent Button (for primary actions like "Log it"):**

```css
background: var(--primary);
color: #ffffff;
border-radius: 6px;
box-shadow:
  rgba(255, 255, 255, 0.15) 0px 0.5px 0px 0px inset,
  rgba(0, 0, 0, 0.3) 0px 0px 0px 0.5px inset;
```

### Project Card

```
┌────────────────────────────────┐
│  Project Name            ● 3d  │
│  ░░▓▓▓░▓▓  8 entries          │
│  tag · tag · tag               │
└────────────────────────────────┘
```

- Background: `var(--surface)`
- Border: `1px solid var(--border)` — warm-tinted, barely visible
- Border on hover: `var(--border-hover)` — gentle reveal
- Radius: `var(--radius-xl)` (12px)
- Padding: 16px
- Mini streak: 7 cells, 8×8px, 2px gap, emerald quartile
- Transition: border-color 150ms ease
- No transform on hover. No shadow. Just border warmth increasing.

### Check-in Field

```
┌────────────────────────────────────────────┐
│  What did you ship today?                  │
│                                            │
│  + Link  📎 Attach            [Log it]     │
└────────────────────────────────────────────┘
```

- Background: `var(--surface-elevated)`
- Border: `1px solid var(--border)`
- Border on focus: `1px solid var(--primary)`
- Radius: 8px
- Min height: 48px
- Placeholder: `var(--ghost)`
- Submit: optimistic — entry appears immediately

### AI Suggestion Strip

```
┌────────────────────────────────────────────┐
│ ● 43North posted a fellowship matching     │
│   your tags.          [View]  [Dismiss]    │
└────────────────────────────────────────────┘
```

- Background: `var(--primary-muted)` (indigo 10%)
- Left border: 3px solid `var(--primary)`
- Radius: 8px
- Text: `var(--foreground-secondary)`
- Actions: `var(--primary)` color
- Max 2-3 suggestions. Dismissable. Never auto-opens.
- Appears at top of main area, gently pushes content.

### Build Streak

```
  ░░▓▓▓░▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░
  🔥 12-day streak
```

- Cell: 11×11px, 2px gap, `border-radius: 2px`
- 12 weeks desktop, 4 weeks mobile
- Emerald quartile scale
- Counter: mono font, `var(--foreground)`
- "Start your streak" at 0 (never show 0)
- "Resume your streak" after gap (never "Streak broken")

### Sidebar

- Width expanded: 240px
- Width collapsed: 56px
- Background: `#111010` — slightly darker than surface, sidebar recedes
- Active item: 3px left border `var(--primary)` + `var(--primary-muted)` fill
- Item height: 36px
- Section labels: 11px, uppercase, `var(--ghost)`, 0.03em tracking
- Transition: width 200ms ease-in-out
- Bottom: settings icon + avatar

### Quick Capture Modal (Cmd+K)

- Width: 480px, centered
- Background: `var(--surface-overlay)`
- Border: `1px solid var(--border-hover)`
- Radius: 16px
- Backdrop: `rgba(0,0,0,0.6)` + `backdrop-filter: blur(8px)`
- Shadow: `0 16px 48px rgba(0,0,0,0.5)`
- Input auto-focused, placeholder in `var(--ghost)`
- Enter submits + closes. Escape dismisses.
- Animation: 200ms spring `cubic-bezier(0.34, 1.56, 0.64, 1)`

### Work Entry Row

```
  Today
  ● Shipped auth redesign → Buffalo App
    🔗 figma.com/file/abc...                    2:34 PM
```

- Row height: 40px (dense, scannable)
- Dot indicator: `var(--success)` for today, `var(--muted-foreground)` for past
- Title: `var(--foreground)`, weight 400
- Project tag: `var(--primary)`, weight 500
- Link: `var(--foreground-secondary)`, underline on hover
- Timestamp: `var(--muted-foreground)`, mono font, right-aligned
- Source icon (GitHub, manual, etc): 14px, `var(--muted-foreground)`

## Motion

Three speeds. Purposeful, warm, never decorative.

| Speed  | Duration | Easing                            | Use                                     |
| ------ | -------- | --------------------------------- | --------------------------------------- |
| Fast   | 100ms    | ease-out                          | Hover states, button press              |
| Normal | 150ms    | ease-in-out                       | Page transitions, sidebar, list reorder |
| Spring | 200ms    | cubic-bezier(0.34, 1.56, 0.64, 1) | Modal open, milestone completion        |

### Milestone / Entry Completion

Spring physics with slight overshoot — the Amie pattern. The completion moment is the primary emotional beat.

```css
@keyframes complete {
  0% {
    transform: scale(0.85);
    opacity: 0;
  }
  60% {
    transform: scale(1.08);
    opacity: 1;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}
```

Duration: 200ms. Slight overshoot communicates "it landed."

### Optimistic UI

All write actions (log entry, save, vouch) appear immediately. 3-second undo toast for destructive actions. No loading spinners — pulse animation on surface-colored placeholders.

## Layout

### Desktop (>1024px)

```
┌──────┬────────────────────────────────────────┐
│      │                                         │
│ Side │  Main content                           │
│ bar  │                                         │
│      │  Max content width: 720px               │
│ 240px│  Centered in remaining space            │
│      │                                         │
│      │  Editorial column — readable, focused   │
└──────┴────────────────────────────────────────┘
```

Main content column is 720px (Craft's readable width). Not stretched to fill. The empty space on either side is intentional — dark mode breathing room.

### Tablet (768-1024px)

Sidebar collapses to 56px icons. Content fills width with 24px padding.

### Mobile (<768px)

Sidebar → bottom tab bar (56px). 4 tabs: Projects, Log, Opportunities, Profile. Full-width content with 16px padding.

## Responsive Behavior

| Element           | Desktop        | Tablet     | Mobile           |
| ----------------- | -------------- | ---------- | ---------------- |
| Sidebar           | 240px expanded | 56px icons | Bottom tabs 56px |
| Content max-width | 720px          | Fluid      | Fluid            |
| Project cards     | 2-column grid  | 2-column   | Single column    |
| Build streak      | 12 weeks       | 8 weeks    | 4 weeks          |
| Section spacing   | 32-48px        | 24-32px    | 16-24px          |
| Card padding      | 16px           | 16px       | 12px             |

## Do

- Use warm tones throughout — `#0d0c0b` not `#000000`, `#f0ede6` not `#ffffff`
- Derive all surfaces from warm base colors at opacity, never arbitrary hex
- Use the Lovable inset shadow technique on primary/accent buttons
- Keep AI content visually subordinate (`--ghost` color)
- Show streaks resuming, never broken
- Design the completion moment as a spring animation
- Make check-in take <60 seconds
- Use editorial spacing rhythm (tight inside, lavish outside)
- Use 720px content column for readability
- Use optimistic UI for all write actions

## Don't

- Don't use pure black (`#000`) or pure white (`#fff`) — always warm
- Don't add box shadows to cards — borders define boundaries
- Don't show global leaderboards
- Don't punish absence in the UI
- Don't show more than 3 AI suggestions
- Don't use font weight 700
- Don't use more than one accent color
- Don't use heavy shadows (>0.1 opacity) on non-overlay elements
- Don't animate sidebar content during collapse
- Don't show streak counter of 0

## Agent Quick Reference

```
Page background:     #0d0c0b (warm near-black)
Card background:     #151413
Hover background:    #1e1d1b
Overlay background:  #262523
Primary text:        #f0ede6 (warm off-white)
Secondary text:      #a8a49c
Muted text:          #6b6862
Ghost/AI text:       #4a4844
Border default:      rgba(240,237,230,0.08)
Border hover:        rgba(240,237,230,0.14)
Accent:              #6366f1 (indigo)
Success:             #22c55e
Card radius:         12px
Button radius:       6px
Content max-width:   720px
Sidebar width:       240px / 56px collapsed
Button shadow:       rgba(255,255,255,0.2) 0px 0.5px 0px 0px inset,
                     rgba(0,0,0,0.3) 0px 0px 0px 0.5px inset
```
