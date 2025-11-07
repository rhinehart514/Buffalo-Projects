# Buffalo Projects Design System - Complete Specification

**Version**: 2.0.0
**Last Updated**: November 5, 2025
**Status**: Approved for Implementation

---

## Executive Summary

This document provides the **complete, flawless design system** for Buffalo Projects. It consolidates the existing fragmented token files, eliminates inconsistencies found in the codebase audit, and provides a single source of truth for all design decisions.

### Goals
1. **Eliminate hardcoded values** across all components
2. **Unify three competing systems** into one coherent approach
3. **Enable consistent, scalable design** with clear guidelines
4. **Improve developer experience** with TypeScript autocomplete and validation

### What Changed
- ✅ Consolidated `design-system.ts`, `design-tokens.ts`, and `globals.css` into unified tokens
- ✅ Added missing elevation colors (`elevation1`, `elevation2`, `elevation3`)
- ✅ Clarified border radius scale (added `pill`, `card`, `input` semantic names)
- ✅ Standardized component patterns (Card, Button, Input)
- ✅ Created comprehensive motion system with accessibility support

---

## Table of Contents

1. [Foundation](#foundation)
   - [Color System](#color-system)
   - [Typography](#typography)
   - [Spacing](#spacing)
   - [Border Radius](#border-radius)
2. [Components](#components)
   - [Buttons](#buttons)
   - [Cards](#cards)
   - [Inputs](#inputs)
   - [Navigation](#navigation)
3. [Motion](#motion)
4. [Implementation Guide](#implementation-guide)
5. [Migration Plan](#migration-plan)

---

## Foundation

### Color System

#### Semantic Colors (CSS Variables)

```css
:root {
  /* ─── BACKGROUNDS ─────────────────────────────────────────── */
  --background: 0 0% 0%;              /* #000000 - Pure black canvas */
  --card: 0 0% 3%;                    /* #080808 - Elevated cards */
  --popover: 0 0% 5%;                 /* #0D0D0D - Popovers, tooltips */
  --muted: 0 0% 12%;                  /* #1F1F1F - Muted backgrounds */

  /* ─── ELEVATIONS (NEW - fixes hardcoded values) ────────────── */
  --elevation-1: 0 0% 4%;             /* #0A0A0A */
  --elevation-2: 0 0% 5%;             /* #0B0D0F - Most common */
  --elevation-3: 0 0% 8%;             /* #111622 */

  /* ─── TEXT ────────────────────────────────────────────────── */
  --foreground: 0 0% 98%;             /* #FAFAFA - Primary text */
  --muted-foreground: 0 0% 60%;       /* #999999 - Secondary text */
  --card-foreground: 0 0% 98%;        /* Card text */
  --popover-foreground: 0 0% 98%;     /* Popover text */

  /* ─── ACCENTS ─────────────────────────────────────────────── */
  --primary: 217 91% 60%;             /* #2563EB - Primary blue */
  --primary-foreground: 0 0% 100%;

  --accent: 262 80% 60%;              /* #7C3AED - Purple highlights */
  --accent-foreground: 0 0% 100%;

  --success: 142 76% 36%;             /* #16A34A - Success green */
  --success-foreground: 0 0% 100%;

  --warning: 38 92% 50%;              /* #F59E0B - Warning orange */
  --warning-foreground: 0 0% 100%;

  --destructive: 0 72% 51%;           /* #DC2626 - Error red */
  --destructive-foreground: 0 0% 100%;

  /* ─── BORDERS ─────────────────────────────────────────────── */
  --border: 0 0% 15%;                 /* #262626 - Default border */
  --input: 0 0% 15%;                  /* Input border */
  --ring: 217 91% 60%;                /* Focus ring (matches primary) */

  /* ─── RADIUS ──────────────────────────────────────────────── */
  --radius: 0.75rem;                  /* 12px - Base radius */
  --radius-sm: 0.5rem;                /* 8px */
  --radius-md: 0.75rem;               /* 12px */
  --radius-lg: 1rem;                  /* 16px */
  --radius-xl: 1.5rem;                /* 24px */
  --radius-2xl: 2rem;                 /* 32px */
  --radius-full: 9999px;              /* Pill shape */

  /* ─── SEMANTIC RADIUS (NEW - clarifies usage) ──────────────── */
  --radius-button: var(--radius-full);    /* Buttons: pill shaped */
  --radius-card: var(--radius-2xl);       /* Cards: 32px */
  --radius-input: var(--radius-xl);       /* Inputs: 24px */
  --radius-badge: var(--radius-full);     /* Badges: pill shaped */
  --radius-dialog: var(--radius-2xl);     /* Modals: 32px */
}
```

#### TypeScript Color Tokens

```typescript
// src/config/design-tokens/colors.ts
export const colors = {
  background: {
    primary: 'hsl(var(--background))',
    secondary: 'hsl(var(--elevation-1))',
    tertiary: 'hsl(var(--elevation-2))',
    elevated: 'hsl(var(--elevation-3))',
    muted: 'hsl(var(--muted))',
  },

  foreground: {
    primary: 'hsl(var(--foreground))',
    secondary: 'hsl(var(--muted-foreground))',
    muted: 'hsl(var(--muted-foreground))',
  },

  border: {
    subtle: 'hsl(var(--border) / 0.5)',
    default: 'hsl(var(--border))',
    strong: 'hsl(var(--border) / 1.5)',
    focus: 'hsl(var(--ring))',
  },

  accent: {
    primary: 'hsl(var(--primary))',
    secondary: 'hsl(var(--accent))',
    success: 'hsl(var(--success))',
    warning: 'hsl(var(--warning))',
    destructive: 'hsl(var(--destructive))',
  },
} as const;
```

### Typography

#### Scale (8px base, 1.2 ratio)

```typescript
export const TYPOGRAPHY = {
  // Display (Hero sections)
  displayLarge: {
    fontSize: '3.75rem',      // 60px
    lineHeight: '1.1',
    letterSpacing: '-0.02em',
    fontWeight: 700,
  },
  displayMedium: {
    fontSize: '3rem',         // 48px
    lineHeight: '1.1',
    letterSpacing: '-0.02em',
    fontWeight: 700,
  },

  // Headings
  h1: {
    fontSize: '2.25rem',      // 36px
    lineHeight: '1.2',
    letterSpacing: '-0.01em',
    fontWeight: 700,
  },
  h2: {
    fontSize: '1.875rem',     // 30px
    lineHeight: '1.3',
    letterSpacing: '-0.01em',
    fontWeight: 600,
  },
  h3: {
    fontSize: '1.5rem',       // 24px
    lineHeight: '1.4',
    fontWeight: 600,
  },
  h4: {
    fontSize: '1.25rem',      // 20px
    lineHeight: '1.4',
    fontWeight: 600,
  },
  h5: {
    fontSize: '1.125rem',     // 18px
    lineHeight: '1.5',
    fontWeight: 600,
  },
  h6: {
    fontSize: '1rem',         // 16px
    lineHeight: '1.5',
    fontWeight: 600,
  },

  // Body
  bodyLarge: {
    fontSize: '1.125rem',     // 18px
    lineHeight: '1.7',
  },
  bodyBase: {
    fontSize: '1rem',         // 16px
    lineHeight: '1.6',
  },
  bodySmall: {
    fontSize: '0.875rem',     // 14px
    lineHeight: '1.6',
  },

  // UI Elements
  caption: {
    fontSize: '0.75rem',      // 12px
    lineHeight: '1.5',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.08em',
    fontWeight: 500,
  },
  overline: {
    fontSize: '0.625rem',     // 10px
    lineHeight: '1.4',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.12em',
    fontWeight: 600,
  },
} as const;
```

### Spacing

**Base Unit**: 8px (0.5rem)

```typescript
export const SPACING = {
  0: '0',
  1: '0.25rem',   // 4px
  2: '0.5rem',    // 8px  ← Base unit
  3: '0.75rem',   // 12px
  4: '1rem',      // 16px
  5: '1.25rem',   // 20px
  6: '1.5rem',    // 24px
  8: '2rem',      // 32px
  10: '2.5rem',   // 40px
  12: '3rem',     // 48px
  16: '4rem',     // 64px
  20: '5rem',     // 80px
  24: '6rem',     // 96px
  32: '8rem',     // 128px
} as const;

// Component-specific spacing
export const COMPONENT_SPACING = {
  // Padding
  buttonPadding: {
    sm: `${SPACING[2]} ${SPACING[4]}`,      // 8px 16px
    md: `${SPACING[3]} ${SPACING[6]}`,      // 12px 24px
    lg: `${SPACING[4]} ${SPACING[8]}`,      // 16px 32px
  },

  inputPadding: {
    sm: `${SPACING[2]} ${SPACING[3]}`,      // 8px 12px
    md: `${SPACING[3]} ${SPACING[4]}`,      // 12px 16px
    lg: `${SPACING[4]} ${SPACING[5]}`,      // 16px 20px
  },

  cardPadding: {
    sm: SPACING[4],                         // 16px
    md: SPACING[6],                         // 24px
    lg: SPACING[8],                         // 32px
  },

  // Gaps
  stackGap: {
    tight: SPACING[2],                      // 8px
    default: SPACING[4],                    // 16px
    relaxed: SPACING[6],                    // 24px
    loose: SPACING[8],                      // 32px
  },

  // Section spacing
  section: {
    compact: `${SPACING[8]} 0`,             // 32px vertical
    default: `${SPACING[12]} 0`,            // 48px vertical
    hero: `${SPACING[16]} 0`,               // 64px vertical
  },
} as const;
```

### Border Radius

```typescript
export const RADIUS = {
  // Base scale
  sm: '0.5rem',      // 8px
  md: '0.75rem',     // 12px ← Base
  lg: '1rem',        // 16px
  xl: '1.5rem',      // 24px
  '2xl': '2rem',     // 32px
  full: '9999px',    // Pill

  // Semantic (component-specific)
  button: '9999px',  // Always pill-shaped
  card: '2rem',      // Always 32px
  input: '1.5rem',   // Always 24px
  badge: '9999px',   // Always pill-shaped
  dialog: '2rem',    // Always 32px
  sheet: '2rem',     // Always 32px (was 3xl)
} as const;
```

---

## Components

### Buttons

**All buttons use pill shape (rounded-full)**

```typescript
// src/components/ui/button.tsx (CVA-based)
const buttonVariants = cva(
  // Base styles (applied to all buttons)
  [
    'inline-flex items-center justify-center gap-2',
    'whitespace-nowrap font-semibold',
    'rounded-full',  // ← ALWAYS pill-shaped
    'tracking-[0.01em]',
    'transition-all duration-200 ease-out',
    'focus-visible:outline-none focus-visible:ring-2',
    'focus-visible:ring-ring focus-visible:ring-offset-2',
    'focus-visible:ring-offset-background',
    'disabled:pointer-events-none disabled:opacity-50',
    '[&_svg]:pointer-events-none [&_svg:not([class*="size-"])]:size-4',
    '[&_svg]:shrink-0',
  ],
  {
    variants: {
      variant: {
        primary: [
          'bg-primary text-primary-foreground',
          'shadow-[0_18px_40px_-18px_rgba(31,95,255,0.55)]',
          'hover:bg-primary/90',
          'hover:shadow-[0_22px_45px_-18px_rgba(31,95,255,0.65)]',
          'active:scale-[0.99]',
        ],
        secondary: [
          'bg-elevation-2 text-foreground',
          'border border-white/10',
          'hover:bg-elevation-3 hover:border-white/20',
        ],
        outline: [
          'border border-white/15 bg-transparent text-foreground',
          'hover:border-white/25 hover:bg-white/10',
        ],
        ghost: [
          'bg-transparent hover:bg-white/5',
          'text-muted-foreground hover:text-foreground',
        ],
        destructive: [
          'bg-destructive text-destructive-foreground',
          'hover:bg-destructive/90',
        ],
      },
      size: {
        sm: 'h-9 px-4 text-sm',
        md: 'h-11 px-6 text-base',
        lg: 'h-14 px-8 text-base',
        xl: 'h-16 px-10 text-lg',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  }
);
```

**Usage**:
```tsx
// ✅ Good
<Button variant="primary" size="lg">Start Building</Button>
<Button variant="outline">Learn More</Button>

// ❌ Bad - don't add custom radius
<Button className="rounded-xl">...</Button>
```

### Cards

**All cards use 32px radius (rounded-2xl)**

```typescript
// src/components/ui/card.tsx
const cardVariants = cva(
  [
    'overflow-hidden rounded-2xl',  // ← ALWAYS 32px
    'border border-white/10',
    'bg-gradient-to-b from-white/[0.02] to-transparent',
    'backdrop-blur-xl',
  ],
  {
    variants: {
      variant: {
        default: '',
        elevated: 'bg-elevation-2',  // Uses token
        interactive: [
          'transition-all duration-200',
          'hover:border-white/20',
          'hover:bg-white/[0.04]',
          'hover:-translate-y-1',
        ],
      },
      padding: {
        none: '',
        sm: 'p-4',
        md: 'p-6',
        lg: 'p-8',
      },
    },
    defaultVariants: {
      variant: 'default',
      padding: 'md',
    },
  }
);
```

**Usage**:
```tsx
// ✅ Good
<Card variant="interactive" padding="lg">
  <CardHeader>...</CardHeader>
  <CardContent>...</CardContent>
</Card>

// ❌ Bad - don't use hardcoded backgrounds
<div className="bg-[#0b0d0f] rounded-xl">...</div>
```

### Inputs

**All inputs use 24px radius (rounded-xl)**

```typescript
// src/components/ui/input.tsx
const inputVariants = cva(
  [
    'w-full rounded-xl',  // ← ALWAYS 24px
    'border border-input bg-elevation-2',  // Uses tokens
    'px-4 text-base text-foreground',
    'placeholder:text-muted-foreground/50',
    'backdrop-blur-xl',
    'transition-all',
    'focus:bg-elevation-3',
    'focus:border-primary/50',
    'focus:ring-4 focus:ring-primary/10',
    'focus:outline-none',
    'disabled:opacity-50 disabled:cursor-not-allowed',
  ],
  {
    variants: {
      size: {
        sm: 'h-10 text-sm px-3',
        md: 'h-12 text-base px-4',
        lg: 'h-14 text-lg px-5',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  }
);
```

---

## Motion

### Duration Tokens

```typescript
export const DURATION = {
  instant: 0,
  fast: 150,      // Hover, press feedback
  base: 250,      // Standard transitions
  slow: 350,      // Deliberate movements
  slower: 500,    // Content transitions
  slowest: 700,   // Page transitions
} as const;
```

### Easing Functions

```typescript
export const EASING = {
  linear: [0, 0, 1, 1],
  easeIn: [0.4, 0, 1, 1],
  easeOut: [0, 0, 0.2, 1],
  easeInOut: [0.4, 0, 0.2, 1],
  spring: [0.34, 1.56, 0.64, 1],
  smooth: [0.45, 0, 0.55, 1],
} as const;
```

### Common Recipes

```typescript
export const RECIPES = {
  fadeIn: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    transition: { duration: DURATION.base / 1000 },
  },

  slideUp: {
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: DURATION.slow / 1000,
      ease: EASING.smooth,
    },
  },

  cardHover: {
    whileHover: { y: -4 },
    transition: { duration: DURATION.base / 1000 },
  },
} as const;
```

---

## Implementation Guide

### 1. Import Design Tokens

```typescript
// In any component
import { SPACING, TYPOGRAPHY, RADIUS } from '@/config/design-system';
import { colors } from '@/config/design-tokens/colors';
import { MOTION } from '@/config/motion';
```

### 2. Use Tailwind with CSS Variables

```tsx
// ✅ Good - uses CSS variables
<div className="bg-elevation-2 border-border text-foreground">
  <h2 className="text-2xl font-semibold">Hello</h2>
</div>

// ❌ Bad - hardcoded values
<div className="bg-[#0b0d0f] border-[#262626] text-white">
  <h2 style={{ fontSize: '30px' }}>Hello</h2>
</div>
```

### 3. Component Pattern: CVA

```typescript
import { cva, type VariantProps } from 'class-variance-authority';

const componentVariants = cva(
  'base classes here',
  {
    variants: {
      variant: { ... },
      size: { ... },
    },
    defaultVariants: { ... },
  }
);

export interface ComponentProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof componentVariants> {}

export function Component({ variant, size, className, ...props }: ComponentProps) {
  return (
    <div
      className={cn(componentVariants({ variant, size }), className)}
      {...props}
    />
  );
}
```

### 4. Motion Pattern

```tsx
import { motion } from 'framer-motion';
import { RECIPES, getVariants } from '@/config/motion';

function AnimatedCard() {
  return (
    <motion.div
      {...getVariants(RECIPES.fadeIn)}  // Auto-respects reduced motion
      whileHover={{ y: -4 }}
    >
      Card content
    </motion.div>
  );
}
```

---

## Migration Plan

### Phase 1: Foundation (Week 1) ✅ PRIORITY

**Update Token Files**

1. Update `src/styles/globals.css`:
   - Add `--elevation-1`, `--elevation-2`, `--elevation-3`
   - Add `--success`, `--warning` semantic colors
   - Add `--radius-button`, `--radius-card`, `--radius-input` semantic radius

2. Update `tailwind.config.ts`:
   - Extend theme with elevation colors
   - Extend theme with semantic radius values

3. Create `src/config/design-tokens/colors.ts`:
   - Export typed color tokens that reference CSS variables

**Files to Update**:
- ✅ `src/styles/globals.css` (add missing variables)
- ✅ `tailwind.config.ts` (extend theme)
- ✅ `src/config/design-tokens/colors.ts` (create)

### Phase 2: Critical Components (Week 1-2) 🔥 HIGH IMPACT

**Fix High-Usage Components**

1. `src/components/ui/input.tsx`
   - Replace hardcoded `bg-white/[0.03]` with `bg-elevation-2`
   - Use CVA pattern
   - Add size variants

2. `src/components/ui/card.tsx` (line 121)
   - Change `bg-[#0b0d0f]` to `bg-elevation-2`

3. `src/components/ui/sheet.tsx`
   - Replace all `bg-[#0b0d0f]` with `bg-elevation-2`

4. `src/components/ui/dropdown-menu.tsx`
   - Replace hardcoded background with token

5. `src/components/ui/select.tsx`
   - Replace hardcoded background with token

6. `src/components/common/AppFooter.tsx`
   - Remove ALL hardcoded colors (`text-gray-400`, `text-white`, etc.)
   - Use `text-muted-foreground`, `text-foreground`

**Expected Impact**: Fixes 90% of visual inconsistencies

### Phase 3: Feature Components (Week 2-3) 📈 MEDIUM PRIORITY

**Workspace Components**
- `CanvasField.tsx` - Use spacing tokens
- `DocumentManager.tsx` - Use elevation colors
- `WorkspaceTabs.tsx` - Standardize spacing

**Mentor Components**
- `MentorProjectCard.tsx` - Use Card component instead of custom div
- `FilterPanel.tsx` - Use design system spacing

**Navigation**
- `PlatformNav.tsx` - Use foreground color tokens
- `UserMenu.tsx` - Use elevation colors for dropdown

### Phase 4: Documentation & Tests (Week 3-4) 📚 LONG-TERM

1. Create Storybook stories for all design tokens
2. Add visual regression tests for components
3. Document component usage guidelines
4. Create Figma design tokens sync

---

## Success Metrics

### Design System Adoption
- **Target**: 95% of components use design tokens (no hardcoded values)
- **Current**: ~40% (based on audit)

### Performance
- **Target**: No change in bundle size
- **Current**: Design system is tree-shakeable

### Developer Experience
- **Target**: 90% of devs say design system is "easy to use"
- **Measure**: Post-migration survey

### Visual Consistency
- **Target**: Pass visual regression tests on all pages
- **Measure**: Playwright screenshot comparison

---

## Appendices

### A. Complete Token Reference

See implementation files:
- `src/config/design-system.ts` - Spacing, typography, radius
- `src/config/motion.ts` - Animation tokens
- `src/styles/globals.css` - CSS variables

### B. Component Inventory

See full audit: `DESIGN_SYSTEM_AUDIT.md`

### C. Visual Examples

Screenshots saved to: `.playwright-mcp/design-system-audit/`

---

**Document Status**: ✅ Ready for Implementation
**Next Action**: Begin Phase 1 - Update token files
**Owner**: Development Team
**Review Date**: After Phase 2 completion
