# Buffalo Projects — Design System

Dark glassmorphism. Futuristic. Blue is subtle.

## Aesthetic

Every surface is a frosted glass panel floating over a dark void. Translucent fills, backdrop blur, and faint white top-edge highlights create depth without opacity. Blue is ambient — it glows behind things, tints borders on featured content, and appears in active states at low opacity. It never fills a large surface at full saturation.

## Colors

| Token                    | Value     | Usage                                     |
| ------------------------ | --------- | ----------------------------------------- |
| `--background`           | `#0A0D14` | App background, deepest layer             |
| `--surface`              | `#0E1119` | Base surface                              |
| `--foreground`           | `#EAEDF3` | Headlines, primary text                   |
| `--foreground-secondary` | `#8B8FA5` | Supporting text, labels                   |
| `--muted-foreground`     | `#5C6078` | De-emphasized, timestamps, metadata       |
| `--primary`              | `#3B82F6` | Blue accent — links, active states, icons |
| `--success`              | `#5CB85C` | Success states                            |
| `--warning`              | `#F59E0B` | Warning states                            |
| `--destructive`          | `#E85D5D` | Error/destructive states                  |

### Text Hierarchy

- **Primary** `#EAEDF3` — headings, stat values, names
- **Secondary** `#8B8FA5` — descriptions, body text, labels
- **Tertiary** `#5C6078` — timestamps, metadata, inactive nav icons
- **Blue accent** `#3B82F6` at reduced opacity — links, active labels, "View all"

## Glass Surfaces

Every card, panel, and container uses glass treatment. No opaque card backgrounds.

### Default Glass Card

```css
background: rgba(255, 255, 255, 0.024); /* .glass */
border: 1px solid rgba(255, 255, 255, 0.063);
backdrop-filter: blur(56px);
box-shadow:
  0 8px 40px rgba(0, 0, 0, 0.1),
  inset 0 1px 0 rgba(255, 255, 255, 0.03);
border-radius: 20px;
```

### Elevated Glass (stat cards, modals)

```css
background: rgba(255, 255, 255, 0.05); /* .glass-strong */
border: 1px solid rgba(255, 255, 255, 0.094);
```

### Accent Glass (featured content, session cards)

```css
background: rgba(255, 255, 255, 0.04); /* .glass-accent */
border: 1px solid rgba(59, 130, 246, 0.094);
box-shadow:
  0 8px 40px rgba(59, 130, 246, 0.05),
  inset 0 1px 0 rgba(59, 130, 246, 0.06);
```

### Glass Row Items (list items, opportunity rows)

```css
background: rgba(255, 255, 255, 0.02);
border: 1px solid rgba(255, 255, 255, 0.032);
border-radius: 14px;
```

### CSS Utility Classes

| Class             | Fill    | Border       | Usage                        |
| ----------------- | ------- | ------------ | ---------------------------- |
| `.glass`          | `0.024` | `0.063`      | Default cards, panels        |
| `.glass-elevated` | `0.04`  | `0.075`      | Prominent elements           |
| `.glass-strong`   | `0.05`  | `0.094`      | Stat cards, modals           |
| `.glass-accent`   | `0.04`  | blue `0.094` | Featured/highlighted content |

## Corner Radii

| Radius   | CSS Variable                         | Usage                                 |
| -------- | ------------------------------------ | ------------------------------------- |
| `8px`    | `--radius-sm`                        | Small inputs, tags                    |
| `12px`   | `--radius-button` / `--radius-input` | Buttons, form inputs                  |
| `14px`   | —                                    | Row items, list items                 |
| `20px`   | `--radius-card`                      | Cards, panels, modals                 |
| `28px`   | —                                    | Dock, large containers                |
| `9999px` | `--radius-full`                      | Badges, pills, progress bars, avatars |

## Spacing

8px grid. Base unit 4px.

Common values: `4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 60`

| Context                       | Value    |
| ----------------------------- | -------- |
| Card padding                  | `24px`   |
| Section gap                   | `24px`   |
| Row gap within cards          | `8-12px` |
| Content padding from edges    | `32px`   |
| Dock clearance (left padding) | `96px`   |

## Typography

Two font families. Geist for UI, Inter for body.

| Style         | Font  | Size                 | Weight  | Usage                                  |
| ------------- | ----- | -------------------- | ------- | -------------------------------------- |
| Page title    | Geist | 28px                 | 700     | "Welcome back, Laney"                  |
| Card heading  | Geist | 16-18px              | 600     | Section headers                        |
| Stat value    | Geist | 36px                 | 700     | "2,847", "14 days"                     |
| Body text     | Inter | 13-14px              | 400     | Descriptions, list content             |
| Label         | Geist | 13px                 | 500     | Form labels, metadata                  |
| Section label | Geist | 13px, 1.2px tracking | 600     | Design kit section headers (uppercase) |
| Timestamp     | Inter | 12px                 | 400-500 | "1h ago", "Tue, Apr 22"                |
| Overline      | Geist | 11px, 1px tracking   | 700     | "UPCOMING" labels                      |

## Navigation — Floating Glass Dock

macOS-style vertical glass dock, floating over content.

```
Position: absolute, left 16px, vertically centered
Width: 56px pill, corner-radius 28px
Background: rgba(255,255,255,0.078) + rgba(14,20,36,0.82)
Border: 1px solid rgba(255,255,255,0.125)
Backdrop blur: 64px
Shadow: 0 48px spread:4 rgba(0,0,0,0.3)
```

- Icon-only navigation (20px Lucide icons, 1.5px stroke)
- Active state: subtle blue bg `rgba(59,130,246,0.094)` + blue border + blue icon
- Inactive icons: `#8B8FA5` at ~75% opacity
- Layout: logo top → nav icons center → avatar bottom, with 1px glass dividers
- Content area uses `96px` left padding to clear the dock

## Buttons

| Variant   | Fill                  | Text      | Border                   | Radius |
| --------- | --------------------- | --------- | ------------------------ | ------ |
| Primary   | `#EAEDF3` (inverted)  | `#0A0D14` | none                     | 12px   |
| Secondary | glass fill            | `#EAEDF3` | glass border strong      | 12px   |
| Ghost     | transparent           | `#8B8FA5` | `rgba(255,255,255,0.04)` | 12px   |
| Danger    | `rgba(232,93,93,0.1)` | `#E85D5D` | `rgba(248,113,113,0.15)` | 12px   |

All buttons: 40px height default. Primary gets subtle blue shadow `0 2px 12px rgba(59,130,246,0.08)`.

## Ambient Background Glows

Background depth comes from radial gradient ellipses behind content:

```
Blue glow:   rgba(59,130,246,0.09)  radial, 500-600px wide, opacity 0.35-0.5
Indigo glow: rgba(99,102,241,0.06)  radial, 600-700px wide, opacity 0.3-0.4
```

Positioned absolutely within clipped parent. Barely perceptible — adding depth without calling attention.

## Token Architecture

```
src/tokens/
├── primitives/
│   ├── colors.ts      ← raw scales, glass RGBA values
│   ├── effects.ts     ← radius, shadow, blur, z-index
│   ├── spacing.ts     ← 8px grid, rem scale
│   ├── typography.ts  ← Geist + Inter, sizes, weights
│   └── motion.ts      ← duration, easing, keyframes
├── semantic/
│   ├── colors.ts      ← BACKGROUND, TEXT, BORDER, ICON, OVERLAY
│   ├── components.ts  ← BUTTON, CARD, INPUT, BADGE, DIALOG, WORKSPACE
│   └── motion.ts      ← component animation patterns
├── brand.ts           ← BUFFALO_BRAND quick-access + guidelines
└── index.ts           ← barrel export
```

**Rule: never use primitives directly.** Always go through semantic tokens or `BUFFALO_BRAND`.

## CSS Custom Properties (Dark Mode)

```css
--background: 222 31% 6%; /* #0A0D14 */
--foreground: 225 22% 93%; /* #EAEDF3 */
--primary: 217 91% 60%; /* #3B82F6 */
--glass-fill: 0 0% 100% / 0.024;
--glass-border: 0 0% 100% / 0.063;
--glass-accent-border: 217 91% 60% / 0.094;
--blur: 56px;
--radius-card: 1.25rem; /* 20px */
--radius-button: 0.75rem; /* 12px */
```

## Design Kit (.pen)

The design kit lives at `Desktop/untitled.pen`:

1. **Foundations** — color swatches, glass card specs, spacing scale, corner radii reference
2. **Components** — 186 reusable components across 21 categories
3. **Screens** — Dashboard, Public Profile, Edit Profile, Landing Page, Messages

When building new screens, reference the Dashboard (`kZHQ1`) as the canonical glassmorphism example.

## Rules

1. No opaque card backgrounds. Everything is glass.
2. Blue is ambient. If you can see a big blue rectangle, it's wrong.
3. Backdrop blur is 56px minimum. Never lower than 32px.
4. Inner top-edge highlight on every glass card: `inset 0 1px 0 rgba(255,255,255,0.03)`.
5. Text always has hierarchy — primary/secondary/tertiary, never one level.
6. Icons use Lucide, 1.5px stroke weight.
7. Geist for UI text, Inter for body copy.
8. Minimum touch target 44px.
9. WCAG AA contrast minimum on all text.
10. Primary button is inverted (light fill, dark text) — not blue.

## Agent Quick Reference

```
Background:          #0A0D14
Card fill:           rgba(255,255,255,0.024)
Card border:         rgba(255,255,255,0.063)
Accent border:       rgba(59,130,246,0.094)
Backdrop blur:       56px
Primary text:        #EAEDF3
Secondary text:      #8B8FA5
Tertiary text:       #5C6078
Accent:              #3B82F6 (blue, used subtly)
Success:             #5CB85C
Warning:             #F59E0B
Danger:              #E85D5D
Card radius:         20px
Button radius:       12px
Row radius:          14px
Dock width:          56px pill
Content left pad:    96px (dock clearance)
Glass inner shadow:  inset 0 1px 0 rgba(255,255,255,0.03)
```
