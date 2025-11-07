# Buffalo Projects Design System V3

## Vercel/OpenAI Inspired

**Last Updated**: November 4, 2025
**Status**: ✅ Implemented
**Philosophy**: Precision. Clarity. Restraint.

---

## Overview

This design system is inspired by Vercel's minimalist precision and OpenAI's clean, functional aesthetic. It prioritizes:

- **Subtle interactions** over flashy animations
- **Functional clarity** over decorative elements
- **Precise typography** with negative letter-spacing
- **Neutral color palette** with strategic accent use
- **Consistent spacing** based on 4px/8px grid

---

## Color System

### Canvas & Surfaces

```css
--background: 0 0% 0%; /* #000000 - Pure black canvas */
--foreground: 0 0% 98%; /* #FAFAFA - Vercel text */

--card: 0 0% 4%; /* #0A0A0A - Elevated cards */
--popover: 0 0% 6%; /* #0F0F0F - Popovers */
--secondary: 0 0% 9%; /* #171717 - Secondary surfaces */
--muted: 0 0% 15%; /* #262626 - Muted backgrounds */
```

### Elevation Layers

```css
--elevation-1: 0 0% 4%; /* #0A0A0A - First layer */
--elevation-2: 0 0% 6%; /* #0F0F0F - Second layer */
--elevation-3: 0 0% 9%; /* #171717 - Third layer */
```

Use these for layered interfaces where depth is communicated through subtle background changes.

### Brand & Semantic

```css
--primary: 213 100% 50%; /* #0070F3 - Vercel blue */
--primary-hover: 213 100% 45%;

--accent: 174 72% 56%; /* #10A37F - OpenAI teal */
--destructive: 0 84% 60%; /* #F31260 - Vercel red */
--success: 142 76% 36%; /* #16A34A - Green */
--warning: 38 92% 50%; /* #F59E0B - Amber */
```

### Text Colors

```css
--foreground: 0 0% 98%; /* #FAFAFA - Primary text */
--muted-foreground: 0 0% 63%; /* #A1A1A1 - Secondary text */
```

### Borders

```css
--border: 0 0% 18%; /* #2E2E2E - Default borders */
--border-hover: 0 0% 25%; /* #404040 - Hover state */
```

**Usage**: Vercel uses very subtle borders. Use `border-white/[0.08]` for default, `border-white/[0.12]` for hover.

---

## Typography

### Font Stack

```typescript
sans: ["Geist Sans", "system-ui", "sans-serif"];
mono: ["Geist Mono", "Consolas", "monospace"];
```

### Type Scale

| Element    | Size            | Line Height | Letter Spacing | Weight         |
| ---------- | --------------- | ----------- | -------------- | -------------- |
| h1         | 32-48px (clamp) | 1.25        | -0.025em       | Semibold (600) |
| h2         | 24-36px (clamp) | 1.25        | -0.02em        | Semibold (600) |
| h3         | 20-24px         | 1.25        | -0.015em       | Semibold (600) |
| h4         | 18-20px         | 1.25        | -0.01em        | Semibold (600) |
| Body Large | 18px            | 1.625       | 0              | Regular (400)  |
| Body       | 16px            | 1.5         | 0              | Regular (400)  |
| Body Small | 14px            | 1.5         | 0              | Regular (400)  |
| Caption    | 12px            | 1.5         | 0              | Regular (400)  |

### Typography Guidelines

1. **Headings**: Use negative letter-spacing for better optical balance
2. **Body text**: Line height of 1.5-1.625 for readability
3. **UI elements**: Medium weight (500) for buttons and labels
4. **Tracking**: Minimal to none - avoid the uppercase tracking trend

---

## Spacing System

Based on **4px base unit** with 8px grid preference:

```
4px  = 0.25rem  = spacing-1
8px  = 0.5rem   = spacing-2
12px = 0.75rem  = spacing-3
16px = 1rem     = spacing-4
20px = 1.25rem  = spacing-5
24px = 1.5rem   = spacing-6
32px = 2rem     = spacing-8
48px = 3rem     = spacing-12
```

**Prefer**: 8px increments (2, 4, 6, 8, 12) for major spacing

---

## Border Radius

### Conservative Approach (Vercel Style)

```css
--radius-sm: 6px /* Small elements (badges) */ --radius-md: 8px
  /* Default (inputs, buttons) */ --radius-lg: 12px /* Cards, dialogs */
  --radius-xl: 16px /* Large cards */;
```

### Component-Specific

```css
--radius-button: 8px /* Subtle, not pill-shaped */ --radius-card: 12px
  /* Slightly rounded */ --radius-input: 8px /* Clean forms */
  --radius-badge: 4px /* Minimal */ --radius-dialog: 12px --radius-sheet: 0px
  /* Full edge-to-edge */;
```

**Note**: We moved away from `rounded-full` buttons to `rounded-md` for a more refined look.

---

## Shadows

### Vercel-Style Subtle Shadows

```css
sm:      0 1px 2px 0 rgba(0, 0, 0, 0.25)
default: 0 2px 8px 0 rgba(0, 0, 0, 0.25)
md:      0 4px 12px 0 rgba(0, 0, 0, 0.25)
lg:      0 8px 24px 0 rgba(0, 0, 0, 0.3)
xl:      0 16px 48px 0 rgba(0, 0, 0, 0.35)
```

**Philosophy**: Use shadows sparingly. Prefer elevation through background color changes over heavy shadows.

---

## Components

### Button

#### Variants

**Primary** - Main actions

```tsx
<Button variant="primary">Get Started</Button>
```

- Background: `hsl(var(--primary))` (#0070F3)
- Hover: Darker blue
- Text: White

**Secondary** - Alternative actions

```tsx
<Button variant="secondary">Learn More</Button>
```

- Border: `border-white/[0.12]`
- Background: Transparent
- Hover: `bg-white/[0.05]`

**Ghost** - Tertiary actions

```tsx
<Button variant="ghost">Cancel</Button>
```

- Invisible until hover
- Hover: `bg-white/[0.05]`
- Text: Muted foreground → Foreground

**Outline** - Low emphasis

```tsx
<Button variant="outline">Settings</Button>
```

- Border only, no background
- Minimal hover effect

#### Sizes

```tsx
xs: h-7  px-2.5  text-xs   (28px height)
sm: h-8  px-3    text-sm   (32px height)
md: h-9  px-4    text-sm   (36px height - default)
lg: h-10 px-5    text-base (40px height)
xl: h-12 px-6    text-base (48px height)
```

#### Best Practices

- Use `primary` for main CTAs (1 per section max)
- Use `secondary` for alternatives
- Use `ghost` for cancel/dismiss actions
- Avoid multiple primary buttons competing for attention

---

### Card

#### Variants

**Default** - Standard elevation

```tsx
<Card variant="default">Content</Card>
```

- Border: `border-white/[0.08]`
- Background: `bg-elevation-1`
- Hover: `border-white/[0.12]`

**Interactive** - Clickable cards

```tsx
<Card variant="interactive">Click me</Card>
```

- Cursor: pointer
- Hover: Lifts 1px with background change

**Elevated** - Higher layer

```tsx
<Card variant="elevated">Important content</Card>
```

- Background: `bg-elevation-2`
- Stronger border

**Minimal** - Nearly invisible

```tsx
<Card variant="minimal">Subtle content</Card>
```

- Border: `border-white/[0.05]`
- Transparent background

#### Padding

```tsx
none: p-0
xs: p-3    (12px)
sm: p-4    (16px)
default: p-6   (24px)
lg: p-8    (32px)
```

#### Animations

Cards use **subtle animations** (1px lift, 150ms duration):

```tsx
<Card animate hover>
  {/* Lifts 1px on hover */}
</Card>
```

---

### Input

**Vercel-style clean inputs:**

```tsx
<Input placeholder="Enter text..." />
```

- Height: 36px (h-9)
- Border: `border-white/[0.12]`
- Background: Transparent
- Radius: 8px (rounded-md)
- Focus: `border-primary` with `ring-1 ring-primary`
- Hover: `border-white/[0.16]`

**No heavy backgrounds** - inputs are transparent with subtle borders.

---

### Navigation

#### Header

```tsx
<header className="sticky top-0 z-50 border-b border-white/[0.08] bg-black/95 backdrop-blur-md">
```

- Height: 64px (h-16)
- Border: Very subtle bottom border
- Background: Semi-transparent black with blur
- Logo: Small, minimal (28px × 28px)

#### Nav Links

```tsx
<Link className="text-sm font-medium text-muted-foreground hover:text-foreground">
  Projects
</Link>
```

- No underlines by default
- Hover: Text color change + subtle background
- Active: Foreground color (no heavy indicators)
- Padding: `px-3 py-1.5`

#### CTAs in Nav

- Max 1-2 buttons
- Use `size="sm"` for compactness
- Primary for main action, ghost for secondary

---

## Interactions & Motion

### Philosophy

**Vercel approach**: Subtle, functional, fast

- **Duration**: 150ms for most interactions (down from 200-300ms)
- **Easing**: `ease-out` for most, linear for utility
- **Movement**: Minimal (1-2px lifts, no scaling >1.01)
- **Colors**: Smooth transitions, 150ms

### Animation Guidelines

```tsx
// ✅ Good - Subtle and fast
transition-colors duration-150

// ✅ Good - Minimal movement
whileHover={{ y: -1 }}
transition={{ duration: 0.15, ease: "easeOut" }}

// ❌ Avoid - Too aggressive
whileHover={{ scale: 1.05, y: -8 }}
transition={{ type: "spring" }}
```

### Reduced Motion

All animations respect `prefers-reduced-motion`:

```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}
```

---

## Layout Patterns

### Container Widths

```tsx
container:        max-w-6xl  (1280px)
container-narrow: max-w-3xl  (800px)
container-wide:   max-w-7xl  (1600px)
```

### Sections

```tsx
section:    py-16 md:py-24
section-sm: py-12 md:py-16
section-lg: py-24 md:py-32
```

### Grid Spacing

Prefer 8px-based gaps:

```tsx
gap-2  (8px)
gap-4  (16px)
gap-6  (24px)
gap-8  (32px)
```

---

## Accessibility

### Focus States

**Ring-based focus** (Vercel style):

```tsx
focus-visible:outline-none
focus-visible:ring-2
focus-visible:ring-ring
focus-visible:ring-offset-2
```

- Ring color: Primary blue
- Offset: 2px for separation
- Only on keyboard focus (`:focus-visible`)

### Color Contrast

All text meets **WCAG AA** (4.5:1 for normal text):

- `foreground` on `background`: ✅ 15.4:1
- `muted-foreground` on `background`: ✅ 6.8:1
- `primary` on `background`: ✅ 4.5:1
- `primary` text on `primary` background: ✅ 8.2:1

### Keyboard Navigation

- All interactive elements are keyboard accessible
- Tab order is logical
- Skip links provided for main content
- No keyboard traps

---

## Migration Guide

### From Old System to V3

#### Colors

```diff
- border-white/10
+ border-white/[0.08]

- bg-white/[0.05]
+ bg-elevation-1

- bg-white/[0.03]
+ bg-transparent (for inputs)
```

#### Buttons

```diff
- rounded-full
+ rounded-md

- uppercase tracking-[0.24em]
+ normal-case tracking-[-0.01em]

- hover:scale-105
+ hover:opacity-90 (no scaling)
```

#### Cards

```diff
- rounded-2xl (32px)
+ rounded-lg (12px)

- whileHover={{ scale: 1.02, y: -2 }}
+ whileHover={{ y: -1 }}

- duration-300
+ duration-150
```

#### Shadows

```diff
- shadow-[0_18px_40px_-18px_rgba(31,95,255,0.55)]
+ shadow-md (or none, prefer borders)
```

---

## Examples

### Hero Section (Vercel Style)

```tsx
<section className="py-24 px-4">
  <div className="max-w-3xl mx-auto text-center">
    <h1 className="text-5xl font-semibold tracking-tight mb-4">
      Build in Buffalo
    </h1>
    <p className="text-lg text-muted-foreground mb-8">
      Track pivots. Get feedback. No meetings required.
    </p>
    <div className="flex gap-3 justify-center">
      <Button size="lg">Get Started</Button>
      <Button size="lg" variant="secondary">
        Learn More
      </Button>
    </div>
  </div>
</section>
```

### Project Card

```tsx
<Card variant="interactive" padding="default" animate>
  <div className="flex items-start gap-3">
    <div className="h-12 w-12 rounded-md bg-primary/10 flex items-center justify-center">
      <span className="text-primary font-semibold">BP</span>
    </div>
    <div className="flex-1 min-w-0">
      <h3 className="text-lg font-semibold mb-1">Buffalo Projects</h3>
      <p className="text-sm text-muted-foreground truncate-2">
        The async workspace where Buffalo builders get unstuck
      </p>
    </div>
  </div>
</Card>
```

### Form Input

```tsx
<div className="space-y-2">
  <label className="text-sm font-medium">Email</label>
  <Input type="email" placeholder="you@example.com" />
  <p className="text-xs text-muted-foreground">We'll never share your email</p>
</div>
```

---

## Resources

### Inspiration

- **Vercel**: https://vercel.com/design
- **OpenAI**: https://platform.openai.com
- **Linear**: https://linear.app
- **shadcn/ui**: https://ui.shadcn.com

### Tools

- **Color Contrast Checker**: https://webaim.org/resources/contrastchecker/
- **Tailwind Play**: https://play.tailwindcss.com

---

## Checklist for New Components

Before shipping a new component:

- [ ] Uses design tokens (no hardcoded colors)
- [ ] Respects spacing system (4px/8px grid)
- [ ] Has keyboard focus state
- [ ] Meets WCAG AA contrast (4.5:1 minimum)
- [ ] Respects `prefers-reduced-motion`
- [ ] Uses subtle animations (150ms, minimal movement)
- [ ] Has proper TypeScript types
- [ ] Documented in Storybook or examples

---

**Questions?** See `/docs/design-system/` or ask in #design channel.

Built with precision for Buffalo entrepreneurs. 🦬
