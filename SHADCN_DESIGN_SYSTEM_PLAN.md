# Buffalo Projects - shadcn-Based Design System

**Created**: November 6, 2025
**Strategy**: Use shadcn/ui patterns with Buffalo Projects customization
**Goal**: Professional component library that feels unique, not generic

---

## Why shadcn/ui Approach?

✅ **Already have the dependencies**:
- All Radix UI primitives installed
- CVA for variants
- tailwind-merge for class management
- Proper TypeScript setup

✅ **Benefits**:
- Own the code (not node_modules)
- Full customization control
- Great accessibility baked in
- Proven patterns

✅ **Our additions**:
- Custom variants for Buffalo brand
- Unique styling patterns
- Buffalo-specific components

---

## Current Component Inventory

### What We Have (src/components/ui/)
```
├── alert.tsx
├── badge.tsx
├── button.tsx
├── card.tsx
├── dropdown-menu.tsx
├── input.tsx
├── label.tsx
├── progress.tsx
├── scroll-area.tsx
├── select.tsx
├── separator.tsx
├── sheet.tsx
└── switch.tsx
```

### Problems with Current Setup:
1. **Minimal variants** - Most components have basic styling only
2. **No consistency** - Each component styled differently
3. **Missing components** - No dialog, toast, skeleton, etc.
4. **Poor composition** - Components don't work well together
5. **No documentation** - Hard to know how to use them

---

## Design System Architecture

### Directory Structure

```
src/
├── components/
│   ├── ui/                    # shadcn primitives (own & customize)
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   ├── input.tsx
│   │   └── ...
│   │
│   ├── buffalo/               # Buffalo-specific components
│   │   ├── project-card.tsx
│   │   ├── stat-card.tsx
│   │   ├── empty-state.tsx
│   │   └── page-header.tsx
│   │
│   └── unified.tsx            # Single export point
│
├── lib/
│   ├── utils.ts               # cn() utility
│   └── design-tokens.ts       # Design system tokens
│
└── styles/
    ├── globals.css            # Global styles
    └── themes.css             # Theme variables
```

---

## Step 1: Design Tokens Foundation

### Create src/lib/design-tokens.ts

```typescript
/**
 * Buffalo Projects Design Tokens
 * Single source of truth for design system values
 */

export const tokens = {
  // Spacing scale (8px base)
  spacing: {
    px: '1px',
    0: '0',
    0.5: '0.125rem',   // 2px
    1: '0.25rem',      // 4px
    1.5: '0.375rem',   // 6px
    2: '0.5rem',       // 8px - BASE
    2.5: '0.625rem',   // 10px
    3: '0.75rem',      // 12px
    3.5: '0.875rem',   // 14px
    4: '1rem',         // 16px
    5: '1.25rem',      // 20px
    6: '1.5rem',       // 24px
    7: '1.75rem',      // 28px
    8: '2rem',         // 32px
    9: '2.25rem',      // 36px
    10: '2.5rem',      // 40px
    12: '3rem',        // 48px
    14: '3.5rem',      // 56px
    16: '4rem',        // 64px
    20: '5rem',        // 80px
    24: '6rem',        // 96px
  },

  // Border radius
  radius: {
    none: '0',
    sm: '0.375rem',    // 6px
    md: '0.5rem',      // 8px
    lg: '0.75rem',     // 12px
    xl: '1rem',        // 16px
    '2xl': '1.5rem',   // 24px
    '3xl': '2rem',     // 32px
    full: '9999px',
  },

  // Font sizes
  fontSize: {
    xs: ['0.75rem', { lineHeight: '1rem' }],      // 12px
    sm: ['0.875rem', { lineHeight: '1.25rem' }],  // 14px
    base: ['1rem', { lineHeight: '1.5rem' }],     // 16px
    lg: ['1.125rem', { lineHeight: '1.75rem' }],  // 18px
    xl: ['1.25rem', { lineHeight: '1.75rem' }],   // 20px
    '2xl': ['1.5rem', { lineHeight: '2rem' }],    // 24px
    '3xl': ['1.875rem', { lineHeight: '2.25rem' }], // 30px
    '4xl': ['2.25rem', { lineHeight: '2.5rem' }], // 36px
    '5xl': ['3rem', { lineHeight: '1' }],         // 48px
    '6xl': ['3.75rem', { lineHeight: '1' }],      // 60px
  },

  // Font weights
  fontWeight: {
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: '800',
    black: '900',
  },

  // Letter spacing
  letterSpacing: {
    tighter: '-0.05em',
    tight: '-0.025em',
    normal: '0em',
    wide: '0.025em',
    wider: '0.05em',
    widest: '0.1em',
  },

  // Shadows
  boxShadow: {
    sm: '0 1px 2px 0 rgb(0 0 0 / 0.3)',
    DEFAULT: '0 1px 3px 0 rgb(0 0 0 / 0.4), 0 1px 2px -1px rgb(0 0 0 / 0.4)',
    md: '0 4px 6px -1px rgb(0 0 0 / 0.4), 0 2px 4px -2px rgb(0 0 0 / 0.4)',
    lg: '0 10px 15px -3px rgb(0 0 0 / 0.5), 0 4px 6px -4px rgb(0 0 0 / 0.4)',
    xl: '0 20px 25px -5px rgb(0 0 0 / 0.6), 0 8px 10px -6px rgb(0 0 0 / 0.5)',
    '2xl': '0 25px 50px -12px rgb(0 0 0 / 0.7)',
    inner: 'inset 0 2px 4px 0 rgb(0 0 0 / 0.3)',
    none: 'none',
  },

  // Transitions
  transitionDuration: {
    fast: '150ms',
    base: '200ms',
    slow: '300ms',
    slower: '500ms',
  },

  transitionTimingFunction: {
    default: 'cubic-bezier(0.4, 0, 0.2, 1)',
    in: 'cubic-bezier(0.4, 0, 1, 1)',
    out: 'cubic-bezier(0, 0, 0.2, 1)',
    inOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
  },
} as const;

// Export for Tailwind config
export default tokens;
```

### Update tailwind.config.ts

```typescript
import type { Config } from 'tailwindcss';
import tokens from './src/lib/design-tokens';

const config: Config = {
  darkMode: ['class'],
  content: [
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      spacing: tokens.spacing,
      borderRadius: tokens.radius,
      fontSize: tokens.fontSize,
      fontWeight: tokens.fontWeight,
      letterSpacing: tokens.letterSpacing,
      boxShadow: tokens.boxShadow,
      transitionDuration: tokens.transitionDuration,
      transitionTimingFunction: tokens.transitionTimingFunction,

      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
```

### Update src/styles/globals.css

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  :root {
    --background: 0 0% 0%;              /* Pure black */
    --foreground: 0 0% 100%;            /* Pure white */

    --card: 0 0% 2%;                    /* Slightly lifted black */
    --card-foreground: 0 0% 100%;

    --popover: 0 0% 5%;
    --popover-foreground: 0 0% 100%;

    --primary: 217 91% 60%;             /* Blue #3B82F6 */
    --primary-foreground: 0 0% 100%;

    --secondary: 0 0% 10%;
    --secondary-foreground: 0 0% 100%;

    --muted: 0 0% 10%;
    --muted-foreground: 0 0% 64%;       /* rgba(255,255,255,0.64) */

    --accent: 0 0% 10%;
    --accent-foreground: 0 0% 100%;

    --destructive: 0 84% 60%;           /* Red #EF4444 */
    --destructive-foreground: 0 0% 100%;

    --border: 0 0% 10%;                 /* rgba(255,255,255,0.1) */
    --input: 0 0% 10%;
    --ring: 217 91% 60%;                /* Blue focus ring */

    --radius: 0.75rem;                  /* 12px default */
  }

  * {
    @apply border-border;
  }

  body {
    @apply bg-background text-foreground;
    font-feature-settings: "rlig" 1, "calt" 1;
  }
}
```

---

## Step 2: Enhanced Core Components

### Button Component (src/components/ui/button.tsx)

```typescript
import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2 } from "lucide-react"

import { cn } from "@/lib/utils"

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow hover:bg-primary/90",
        destructive:
          "bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/90",
        outline:
          "border border-input bg-background shadow-sm hover:bg-accent hover:text-accent-foreground",
        secondary:
          "bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80",
        ghost: "hover:bg-accent hover:text-accent-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-9 rounded-md px-3 text-xs",
        lg: "h-12 rounded-lg px-8",
        xl: "h-14 rounded-xl px-10 text-base",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean
  loading?: boolean
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : "button"
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {children}
      </Comp>
    )
  }
)
Button.displayName = "Button"

export { Button, buttonVariants }
```

### Card Component (src/components/ui/card.tsx)

```typescript
import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const cardVariants = cva(
  "rounded-xl border bg-card text-card-foreground",
  {
    variants: {
      variant: {
        default: "shadow-sm",
        elevated: "shadow-md",
        interactive: "cursor-pointer transition-all hover:border-border/50 hover:shadow-md",
        ghost: "border-transparent shadow-none",
      },
      padding: {
        none: "p-0",
        sm: "p-4",
        md: "p-6",
        lg: "p-8",
      },
    },
    defaultVariants: {
      variant: "default",
      padding: "md",
    },
  }
)

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, padding, ...props }, ref) => (
    <div
      ref={ref}
      className={cn(cardVariants({ variant, padding }), className)}
      {...props}
    />
  )
)
Card.displayName = "Card"

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5", className)}
    {...props}
  />
))
CardHeader.displayName = "CardHeader"

const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn("font-semibold leading-none tracking-tight", className)}
    {...props}
  />
))
CardTitle.displayName = "CardTitle"

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
))
CardDescription.displayName = "CardDescription"

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("pt-0", className)} {...props} />
))
CardContent.displayName = "CardContent"

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center pt-0", className)}
    {...props}
  />
))
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent, cardVariants }
```

---

## Step 3: Buffalo-Specific Components

### StatCard (src/components/buffalo/stat-card.tsx)

```typescript
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

interface StatCardProps {
  label: string
  value: string | number
  change?: {
    value: number
    trend: "up" | "down" | "neutral"
  }
  icon?: React.ReactNode
  className?: string
}

export function StatCard({ label, value, change, icon, className }: StatCardProps) {
  return (
    <Card variant="elevated" className={cn("p-6", className)}>
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="text-4xl font-bold tracking-tight">{value}</p>
          {change && (
            <div className="flex items-center gap-1.5 text-sm">
              <span
                className={cn(
                  "font-medium",
                  change.trend === "up" && "text-green-500",
                  change.trend === "down" && "text-red-500",
                  change.trend === "neutral" && "text-muted-foreground"
                )}
              >
                {change.trend === "up" && "↑"}
                {change.trend === "down" && "↓"}
                {change.trend === "neutral" && "→"} {Math.abs(change.value)}%
              </span>
              <span className="text-muted-foreground">vs last month</span>
            </div>
          )}
        </div>
        {icon && (
          <div className="rounded-lg bg-primary/10 p-3 text-primary">
            {icon}
          </div>
        )}
      </div>
    </Card>
  )
}
```

### EmptyState (src/components/buffalo/empty-state.tsx)

```typescript
import { Button } from "@/components/ui/button"

interface EmptyStateProps {
  icon?: React.ReactNode
  title: string
  description: string
  action?: {
    label: string
    onClick: () => void
  }
  secondaryAction?: {
    label: string
    onClick: () => void
  }
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondaryAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      {icon && (
        <div className="mb-6 text-muted-foreground [&_svg]:h-12 [&_svg]:w-12">
          {icon}
        </div>
      )}
      <h3 className="mb-2 text-2xl font-semibold tracking-tight">{title}</h3>
      <p className="mb-8 max-w-md text-muted-foreground">{description}</p>
      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {action && (
            <Button size="lg" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              variant="ghost"
              size="lg"
              onClick={secondaryAction.onClick}
            >
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}
```

---

## Step 4: Unified Export

### src/components/unified.tsx

```typescript
// UI Primitives
export { Button, buttonVariants, type ButtonProps } from './ui/button'
export { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter, cardVariants } from './ui/card'
export { Input, type InputProps } from './ui/input'
export { Label } from './ui/label'
export { Badge, badgeVariants, type BadgeProps } from './ui/badge'
export { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from './ui/select'
export { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from './ui/dropdown-menu'
export { Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogDescription } from './ui/dialog'
export { Sheet, SheetTrigger, SheetContent, SheetHeader, SheetTitle, SheetDescription } from './ui/sheet'

// Buffalo Components
export { StatCard } from './buffalo/stat-card'
export { EmptyState } from './buffalo/empty-state'

// Motion Components
export { RevealText, ScrollReveal, ScrollRevealList, ScrollRevealItem } from './motion'
export { HeroGradients } from './motion/HeroGradients'
export { FloatingCard } from './motion/FloatingCard'
```

---

## Implementation Roadmap

### Phase 1: Foundation (1 day)
- [x] Create design tokens file
- [ ] Update Tailwind config
- [ ] Update global CSS with HSL colors
- [ ] Test token usage

### Phase 2: Core Components (2-3 days)
- [ ] Enhance Button with variants
- [ ] Enhance Card with variants
- [ ] Enhance Input with states
- [ ] Add Dialog component
- [ ] Add Skeleton component
- [ ] Add Toast (using sonner)

### Phase 3: Buffalo Components (2 days)
- [ ] Create StatCard
- [ ] Create EmptyState
- [ ] Create ProjectCard
- [ ] Create PageHeader
- [ ] Create Section layout component

### Phase 4: Integration (2 days)
- [ ] Refactor all pages to use new components
- [ ] Update unified exports
- [ ] Remove old inconsistent styling
- [ ] Test all pages

### Phase 5: Documentation (1 day)
- [ ] Create component usage guide
- [ ] Document all variants
- [ ] Add TypeScript examples
- [ ] Create quick reference

---

## Next Steps

1. **Review this plan** - Does this approach make sense?
2. **Start with tokens** - Set up the foundation first
3. **Rebuild Button** - Prove the concept with one complete component
4. **Show before/after** - Demonstrate the improvement
5. **Roll out systematically** - Update components one by one

The goal: **Professional, cohesive component library that doesn't feel like every other Tailwind template.**
