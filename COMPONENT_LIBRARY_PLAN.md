# Buffalo Projects - Component Library & Design System

**Created**: November 6, 2025
**Status**: Design Phase
**Goal**: Build a distinctive component library that doesn't feel generic

---

## Current Problem

Our components are **functionally correct but visually generic**:
- Radix UI primitives with minimal styling
- Could be from any Tailwind template
- No unique visual language or component patterns
- Missing the "designed" feel of Linear, Vercel, Stripe

---

## Inspiration & Direction

### What We Should Learn From:

1. **Linear** - Clean, purposeful, excellent hierarchy
2. **Vercel** - Refined details, subtle interactions
3. **Stripe** - Professional, trustworthy, polished
4. **Resend** - Simple but distinctive, great typography
5. **shadcn/ui** - Good foundation but needs customization

### What Makes Components Feel "Designed":

- **Intentional spacing systems** (not random padding)
- **Consistent sizing scale** (not arbitrary heights)
- **Thoughtful hover states** (not just opacity changes)
- **Purposeful shadows** (not generic drop-shadows)
- **Typography rhythm** (line-height, letter-spacing harmony)
- **Cohesive color usage** (not random accent colors)

---

## Component Library Architecture

### Current Structure (src/components/)

```
src/components/
├── ui/               # Radix primitives (minimally styled)
├── unified/          # Barrel exports (confusing)
├── workspace/        # Feature components
├── navigation/       # Nav components
├── motion/           # Animation wrappers
└── common/           # Misc shared components
```

### Problems:
1. `unified/` is just re-exports, not actual unification
2. No clear component hierarchy (atoms → molecules → organisms)
3. Styling is scattered between files
4. No documentation or usage examples
5. Inconsistent prop APIs

### Proposed Structure

```
src/design-system/
├── foundations/
│   ├── colors.ts           # Semantic color tokens
│   ├── spacing.ts          # Spacing scale (4px base)
│   ├── typography.ts       # Type scale & styles
│   ├── shadows.ts          # Shadow tokens
│   ├── radius.ts           # Border radius tokens
│   └── transitions.ts      # Animation tokens
│
├── primitives/             # Atomic components
│   ├── Button/
│   │   ├── Button.tsx
│   │   ├── Button.stories.tsx
│   │   └── variants.ts
│   ├── Input/
│   ├── Label/
│   ├── Badge/
│   └── ...
│
├── components/             # Composed components
│   ├── Card/
│   ├── Dialog/
│   ├── DropdownMenu/
│   └── ...
│
├── patterns/               # Complex patterns
│   ├── ProjectCard/
│   ├── StatCard/
│   ├── EmptyState/
│   └── ...
│
├── layouts/                # Layout components
│   ├── PageHeader/
│   ├── PageSection/
│   ├── Container/
│   └── ...
│
└── index.ts                # Single source of truth
```

---

## Foundation System

### 1. Spacing Scale (8px base, not 4px)

```typescript
// src/design-system/foundations/spacing.ts

export const spacing = {
  px: '1px',
  0: '0',
  0.5: '0.125rem',  // 2px
  1: '0.25rem',      // 4px
  2: '0.5rem',       // 8px  ← BASE UNIT
  3: '0.75rem',      // 12px
  4: '1rem',         // 16px
  5: '1.25rem',      // 20px
  6: '1.5rem',       // 24px
  8: '2rem',         // 32px
  10: '2.5rem',      // 40px
  12: '3rem',        // 48px
  16: '4rem',        // 64px
  20: '5rem',        // 80px
  24: '6rem',        // 96px
} as const;

// Usage guidelines:
// - Padding: Use 4, 6, 8 for components
// - Gaps: Use 2, 4, 6 for internal spacing
// - Margins: Use 8, 12, 16 for section spacing
```

### 2. Typography Scale

```typescript
// src/design-system/foundations/typography.ts

export const typography = {
  // Display (Headings)
  display: {
    '2xl': {
      fontSize: '4.5rem',      // 72px
      lineHeight: '1',
      letterSpacing: '-0.02em',
      fontWeight: '700',
    },
    xl: {
      fontSize: '3.75rem',     // 60px
      lineHeight: '1',
      letterSpacing: '-0.02em',
      fontWeight: '700',
    },
    lg: {
      fontSize: '3rem',        // 48px
      lineHeight: '1.05',
      letterSpacing: '-0.015em',
      fontWeight: '700',
    },
    md: {
      fontSize: '2.25rem',     // 36px
      lineHeight: '1.1',
      letterSpacing: '-0.01em',
      fontWeight: '600',
    },
    sm: {
      fontSize: '1.875rem',    // 30px
      lineHeight: '1.2',
      letterSpacing: '-0.005em',
      fontWeight: '600',
    },
  },

  // Body text
  body: {
    lg: {
      fontSize: '1.125rem',    // 18px
      lineHeight: '1.6',
      letterSpacing: '0',
      fontWeight: '400',
    },
    md: {
      fontSize: '1rem',        // 16px (BASE)
      lineHeight: '1.5',
      letterSpacing: '0',
      fontWeight: '400',
    },
    sm: {
      fontSize: '0.875rem',    // 14px
      lineHeight: '1.5',
      letterSpacing: '0',
      fontWeight: '400',
    },
    xs: {
      fontSize: '0.75rem',     // 12px
      lineHeight: '1.4',
      letterSpacing: '0.01em',
      fontWeight: '500',
    },
  },

  // Labels (all caps, tracked)
  label: {
    lg: {
      fontSize: '0.875rem',    // 14px
      lineHeight: '1.2',
      letterSpacing: '0.1em',
      fontWeight: '600',
      textTransform: 'uppercase',
    },
    md: {
      fontSize: '0.75rem',     // 12px
      lineHeight: '1.2',
      letterSpacing: '0.12em',
      fontWeight: '600',
      textTransform: 'uppercase',
    },
    sm: {
      fontSize: '0.625rem',    // 10px
      lineHeight: '1.2',
      letterSpacing: '0.15em',
      fontWeight: '600',
      textTransform: 'uppercase',
    },
  },
} as const;
```

### 3. Color System (Semantic Tokens)

```typescript
// src/design-system/foundations/colors.ts

export const colors = {
  // Surfaces
  background: {
    base: '#000000',           // Pure black
    elevated: '#0A0A0A',       // Slightly lifted
    overlay: '#141414',        // Modals, dropdowns
  },

  // Borders
  border: {
    subtle: 'rgba(255, 255, 255, 0.05)',   // Dividers
    default: 'rgba(255, 255, 255, 0.1)',   // Cards, inputs
    strong: 'rgba(255, 255, 255, 0.2)',    // Focus, hover
  },

  // Text
  text: {
    primary: '#FFFFFF',                     // Main content
    secondary: 'rgba(255, 255, 255, 0.7)', // Supporting text
    tertiary: 'rgba(255, 255, 255, 0.5)',  // Placeholder, disabled
    inverse: '#000000',                     // On colored backgrounds
  },

  // Brand
  brand: {
    primary: '#3B82F6',        // Keep or update to Buffalo colors
    hover: '#2563EB',
    active: '#1D4ED8',
  },

  // Semantic
  semantic: {
    success: '#10B981',
    successSubtle: 'rgba(16, 185, 129, 0.1)',
    warning: '#F59E0B',
    warningSubtle: 'rgba(245, 158, 11, 0.1)',
    error: '#EF4444',
    errorSubtle: 'rgba(239, 68, 68, 0.1)',
    info: '#3B82F6',
    infoSubtle: 'rgba(59, 130, 246, 0.1)',
  },
} as const;
```

### 4. Shadow System

```typescript
// src/design-system/foundations/shadows.ts

export const shadows = {
  // Subtle depth
  sm: '0 1px 2px rgba(0, 0, 0, 0.3)',

  // Cards, dropdowns
  md: '0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -1px rgba(0, 0, 0, 0.3)',

  // Modals
  lg: '0 10px 15px -3px rgba(0, 0, 0, 0.5), 0 4px 6px -2px rgba(0, 0, 0, 0.3)',

  // Popovers
  xl: '0 20px 25px -5px rgba(0, 0, 0, 0.6), 0 10px 10px -5px rgba(0, 0, 0, 0.4)',

  // Focus rings
  focus: '0 0 0 3px rgba(59, 130, 246, 0.5)',

  // Glow effects
  glow: '0 0 20px rgba(59, 130, 246, 0.3)',
} as const;
```

---

## Core Component Patterns

### Button Component

**Current State**: Generic rounded button, basic variants
**Needs**: Size scale, better variants, loading states, icon support

```typescript
// src/design-system/primitives/Button/Button.tsx

import { forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';

const buttonVariants = cva(
  // Base styles
  `
    inline-flex items-center justify-center
    font-medium transition-all duration-200
    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2
    disabled:pointer-events-none disabled:opacity-50
  `,
  {
    variants: {
      variant: {
        primary: `
          bg-blue-600 text-white
          hover:bg-blue-700 active:bg-blue-800
          shadow-sm hover:shadow
        `,
        secondary: `
          bg-white/10 text-white border border-white/20
          hover:bg-white/15 hover:border-white/30
          active:bg-white/20
        `,
        ghost: `
          text-white/70 hover:text-white
          hover:bg-white/5 active:bg-white/10
        `,
        danger: `
          bg-red-600 text-white
          hover:bg-red-700 active:bg-red-800
          shadow-sm hover:shadow
        `,
      },
      size: {
        xs: 'h-7 px-3 text-xs gap-1.5',
        sm: 'h-9 px-4 text-sm gap-2',
        md: 'h-10 px-6 text-sm gap-2',
        lg: 'h-12 px-8 text-base gap-3',
        xl: 'h-14 px-10 text-base gap-3',
      },
      rounded: {
        none: 'rounded-none',
        sm: 'rounded-md',
        md: 'rounded-lg',
        lg: 'rounded-xl',
        full: 'rounded-full',
      },
      width: {
        auto: 'w-auto',
        full: 'w-full',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
      rounded: 'lg',
      width: 'auto',
    },
  }
);

interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant,
      size,
      rounded,
      width,
      loading,
      leftIcon,
      rightIcon,
      children,
      disabled,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        className={buttonVariants({ variant, size, rounded, width, className })}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          leftIcon
        )}
        {children}
        {!loading && rightIcon}
      </button>
    );
  }
);

Button.displayName = 'Button';
```

**Usage Examples**:
```tsx
// Primary action
<Button variant="primary" size="lg">Start building</Button>

// Secondary action
<Button variant="secondary" size="md">Learn more</Button>

// With icons
<Button leftIcon={<Plus />}>New project</Button>

// Loading state
<Button loading>Creating project...</Button>

// Full width
<Button width="full">Continue</Button>
```

### Card Component

**Current State**: Minimal border, no elevation system
**Needs**: Proper variants, interactive states, header/footer patterns

```typescript
// src/design-system/components/Card/Card.tsx

import { forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

const cardVariants = cva(
  'rounded-xl border bg-background transition-all',
  {
    variants: {
      variant: {
        default: `
          border-white/10 bg-white/[0.02]
        `,
        elevated: `
          border-white/10 bg-white/[0.03]
          shadow-md
        `,
        interactive: `
          border-white/10 bg-white/[0.02]
          hover:border-white/20 hover:bg-white/[0.04]
          cursor-pointer
        `,
        ghost: `
          border-transparent bg-transparent
        `,
      },
      padding: {
        none: 'p-0',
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

interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, padding, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cardVariants({ variant, padding, className })}
        {...props}
      />
    );
  }
);

// Subcomponents
export const CardHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={`space-y-1.5 ${className}`} {...props} />
  )
);

export const CardTitle = forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={`text-lg font-semibold leading-none tracking-tight ${className}`}
      {...props}
    />
  )
);

export const CardDescription = forwardRef<HTMLParagraphElement, React.HTMLAttributes<HTMLParagraphElement>>(
  ({ className, ...props }, ref) => (
    <p
      ref={ref}
      className={`text-sm text-muted-foreground ${className}`}
      {...props}
    />
  )
);

export const CardContent = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={className} {...props} />
  )
);

export const CardFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div
      ref={ref}
      className={`flex items-center ${className}`}
      {...props}
    />
  )
);
```

### Input Component

**Current State**: Basic input, no real states
**Needs**: Prefix/suffix support, error states, sizes

```typescript
// src/design-system/primitives/Input/Input.tsx

import { forwardRef } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';

const inputVariants = cva(
  `
    w-full border bg-transparent transition-colors
    placeholder:text-white/40
    focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500
    disabled:cursor-not-allowed disabled:opacity-50
  `,
  {
    variants: {
      variant: {
        default: `
          border-white/10 text-white
          hover:border-white/20
          focus:border-blue-500
        `,
        error: `
          border-red-500/50 text-white
          focus:border-red-500
          focus:ring-red-500
        `,
      },
      size: {
        sm: 'h-9 px-3 text-sm rounded-lg',
        md: 'h-10 px-4 text-sm rounded-lg',
        lg: 'h-12 px-6 text-base rounded-xl',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
);

interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    VariantProps<typeof inputVariants> {
  error?: string;
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      variant,
      size,
      error,
      prefix,
      suffix,
      ...props
    },
    ref
  ) => {
    const hasError = !!error;
    const finalVariant = hasError ? 'error' : variant;

    if (prefix || suffix) {
      return (
        <div className="relative">
          {prefix && (
            <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-white/50">
              {prefix}
            </div>
          )}
          <input
            ref={ref}
            className={inputVariants({
              variant: finalVariant,
              size,
              className: `${prefix ? 'pl-10' : ''} ${suffix ? 'pr-10' : ''} ${className}`,
            })}
            {...props}
          />
          {suffix && (
            <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white/50">
              {suffix}
            </div>
          )}
          {hasError && (
            <p className="mt-1.5 text-xs text-red-400">{error}</p>
          )}
        </div>
      );
    }

    return (
      <div>
        <input
          ref={ref}
          className={inputVariants({ variant: finalVariant, size, className })}
          {...props}
        />
        {hasError && (
          <p className="mt-1.5 text-xs text-red-400">{error}</p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
```

---

## Pattern Components (Higher-Level)

### StatCard Pattern

```typescript
// src/design-system/patterns/StatCard/StatCard.tsx

interface StatCardProps {
  label: string;
  value: string | number;
  change?: {
    value: number;
    trend: 'up' | 'down';
  };
  icon?: React.ReactNode;
}

export function StatCard({ label, value, change, icon }: StatCardProps) {
  return (
    <Card variant="elevated" padding="lg">
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/50">
            {label}
          </p>
          <p className="text-4xl font-bold text-white">{value}</p>
          {change && (
            <div className="flex items-center gap-1 text-sm">
              <span
                className={
                  change.trend === 'up'
                    ? 'text-green-400'
                    : 'text-red-400'
                }
              >
                {change.trend === 'up' ? '↑' : '↓'} {Math.abs(change.value)}%
              </span>
              <span className="text-white/50">vs last month</span>
            </div>
          )}
        </div>
        {icon && (
          <div className="rounded-lg bg-blue-500/10 p-3 text-blue-400">
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
}
```

### EmptyState Pattern

```typescript
// src/design-system/patterns/EmptyState/EmptyState.tsx

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: {
    label: string;
    onClick: () => void;
  };
  secondaryAction?: {
    label: string;
    onClick: () => void;
  };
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
        <div className="mb-6 text-white/30">
          {icon}
        </div>
      )}
      <h3 className="mb-2 text-2xl font-semibold text-white">{title}</h3>
      <p className="mb-8 max-w-md text-base text-white/60">{description}</p>
      {(action || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {action && (
            <Button variant="primary" size="lg" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button variant="ghost" size="lg" onClick={secondaryAction.onClick}>
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
```

---

## Implementation Plan

### Phase 1: Foundation Setup (3-4 days)

- [ ] Create `src/design-system/foundations/` directory
- [ ] Define spacing, typography, colors, shadows tokens
- [ ] Update `tailwind.config.ts` to use tokens
- [ ] Document token usage in Storybook or similar

### Phase 2: Core Primitives (1 week)

- [ ] Rebuild Button with full variant system
- [ ] Rebuild Input with prefix/suffix/error
- [ ] Rebuild Label with proper sizes
- [ ] Rebuild Badge with semantic variants
- [ ] Add proper TypeScript types for all

### Phase 3: Composed Components (1 week)

- [ ] Rebuild Card with proper composition
- [ ] Rebuild Dialog/Modal
- [ ] Rebuild Dropdown Menu
- [ ] Rebuild Select
- [ ] Rebuild Tabs

### Phase 4: Pattern Library (1 week)

- [ ] Create StatCard pattern
- [ ] Create EmptyState pattern
- [ ] Create ProjectCard pattern
- [ ] Create FormField pattern (label + input + error)
- [ ] Create PageHeader pattern

### Phase 5: Documentation (3-4 days)

- [ ] Set up Storybook or similar
- [ ] Document all components with examples
- [ ] Create usage guidelines
- [ ] Add accessibility notes

---

## Tools & Dependencies

```json
{
  "dependencies": {
    "class-variance-authority": "^0.7.0",  // Variant management
    "clsx": "^2.0.0",                      // Class merging
    "tailwind-merge": "^2.0.0"             // Tailwind class deduplication
  },
  "devDependencies": {
    "@storybook/react": "^7.5.0",          // Component docs
    "@storybook/addon-a11y": "^7.5.0"      // Accessibility testing
  }
}
```

---

## Success Criteria

**We'll know the component library is successful when**:

1. **Consistency**: Every page feels cohesive without thinking about it
2. **Speed**: Building new pages is faster because components are ready
3. **Quality**: New features automatically look polished
4. **Maintenance**: Updating one component updates the whole system
5. **Documentation**: New team members can use components without asking

---

## Next Steps

1. Review this plan and get buy-in
2. Start with Phase 1 (foundations)
3. Build one complete component (Button) as proof of concept
4. Get feedback and iterate
5. Roll out systematically

The goal: **Make Buffalo Projects look and feel like a designed product, not a Tailwind template.**
