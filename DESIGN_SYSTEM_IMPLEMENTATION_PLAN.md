# Design System Implementation Plan

**Status**: 🚀 Ready to Execute
**Timeline**: 4 weeks
**Priority**: Critical for launch

---

## Quick Start Checklist

### Week 1: Foundation & Critical Fixes ⚡

#### Day 1-2: Token Setup
- [ ] Update `src/styles/globals.css` with missing variables
- [ ] Update `tailwind.config.ts` with extended theme
- [ ] Create `src/config/design-tokens/colors.ts`
- [ ] Test: Verify all CSS variables are accessible

#### Day 3-4: Critical Component Fixes
- [ ] Fix `src/components/ui/card.tsx` line 121 (1-line change)
- [ ] Fix `src/components/ui/input.tsx` (convert to CVA)
- [ ] Fix `src/components/ui/sheet.tsx` (3 background replacements)
- [ ] Fix `src/components/ui/dropdown-menu.tsx` (background token)
- [ ] Fix `src/components/ui/select.tsx` (background token)

#### Day 5: High-Impact Component
- [ ] Refactor `src/components/common/AppFooter.tsx` (remove ALL hardcoded colors)
- [ ] Test: Visual comparison before/after

### Week 2: Feature Components

- [ ] Workspace components (CanvasField, DocumentManager, WorkspaceTabs)
- [ ] Mentor components (MentorProjectCard, FilterPanel)
- [ ] Navigation components (PlatformNav, UserMenu)
- [ ] Test: Component showcase page

### Week 3: Polish & Documentation

- [ ] Remaining components from audit
- [ ] Create Storybook stories
- [ ] Document usage guidelines
- [ ] Internal team training

### Week 4: Validation & Rollout

- [ ] Visual regression test suite
- [ ] Performance benchmarks
- [ ] Deploy to staging
- [ ] Production rollout

---

## Detailed Tasks

### Phase 1: Foundation (Days 1-2)

#### Task 1.1: Update globals.css

**File**: `src/styles/globals.css`

**Changes**:
```css
:root {
  /* ... existing variables ... */

  /* ADD THESE NEW VARIABLES: */

  /* ─── ELEVATIONS (fixes hardcoded #0b0d0f, etc.) ───────── */
  --elevation-1: 0 0% 4%;              /* #0A0A0A */
  --elevation-2: 0 0% 5%;              /* #0B0D0F */
  --elevation-3: 0 0% 8%;              /* #111622 */

  /* ─── SEMANTIC RADIUS (clarifies component usage) ──────── */
  --radius-button: var(--radius-full);    /* 9999px */
  --radius-card: var(--radius-2xl);       /* 32px */
  --radius-input: var(--radius-xl);       /* 24px */
  --radius-badge: var(--radius-full);     /* 9999px */
  --radius-dialog: var(--radius-2xl);     /* 32px */
  --radius-sheet: var(--radius-2xl);      /* 32px */
}
```

**Verification**:
```bash
# Run dev server and check browser DevTools
npm run dev
# Open http://localhost:3000
# Console: getComputedStyle(document.documentElement).getPropertyValue('--elevation-2')
# Should return: " 0 0% 5%"
```

#### Task 1.2: Update tailwind.config.ts

**File**: `tailwind.config.ts`

**Changes**:
```typescript
extend: {
  colors: {
    // ... existing colors ...

    // ADD THESE:
    'elevation-1': 'hsl(var(--elevation-1))',
    'elevation-2': 'hsl(var(--elevation-2))',
    'elevation-3': 'hsl(var(--elevation-3))',
  },

  borderRadius: {
    // ... existing radius ...

    // ADD THESE:
    'button': 'var(--radius-button)',
    'card': 'var(--radius-card)',
    'input': 'var(--radius-input)',
    'badge': 'var(--radius-badge)',
    'dialog': 'var(--radius-dialog)',
    'sheet': 'var(--radius-sheet)',
  },
}
```

**Verification**:
```bash
# Should compile without errors
npm run build
```

#### Task 1.3: Create colors.ts

**File**: `src/config/design-tokens/colors.ts` (NEW)

**Content**:
```typescript
/**
 * Color Design Tokens
 * Typed references to CSS variables for autocomplete support
 */

export const colors = {
  background: {
    primary: 'hsl(var(--background))',
    secondary: 'hsl(var(--elevation-1))',
    tertiary: 'hsl(var(--elevation-2))',
    elevated: 'hsl(var(--elevation-3))',
    card: 'hsl(var(--card))',
    popover: 'hsl(var(--popover))',
    muted: 'hsl(var(--muted))',
  },

  foreground: {
    primary: 'hsl(var(--foreground))',
    secondary: 'hsl(var(--muted-foreground))',
    muted: 'hsl(var(--muted-foreground))',
    card: 'hsl(var(--card-foreground))',
    popover: 'hsl(var(--popover-foreground))',
  },

  border: {
    default: 'hsl(var(--border))',
    input: 'hsl(var(--input))',
    ring: 'hsl(var(--ring))',
  },

  accent: {
    primary: 'hsl(var(--primary))',
    primaryForeground: 'hsl(var(--primary-foreground))',
    secondary: 'hsl(var(--accent))',
    secondaryForeground: 'hsl(var(--accent-foreground))',
    success: 'hsl(var(--success))',
    successForeground: 'hsl(var(--success-foreground))',
    warning: 'hsl(var(--warning))',
    warningForeground: 'hsl(var(--warning-foreground))',
    destructive: 'hsl(var(--destructive))',
    destructiveForeground: 'hsl(var(--destructive-foreground))',
  },
} as const;

export type ColorToken = typeof colors;
```

---

### Phase 2: Critical Component Fixes (Days 3-5)

#### Fix 2.1: Card Component (QUICKEST WIN)

**File**: `src/components/ui/card.tsx`
**Line**: 121
**Time**: 2 minutes

**Before**:
```typescript
className="rounded-2xl border border-white/10 bg-[#0b0d0f] p-6"
```

**After**:
```typescript
className="rounded-2xl border border-white/10 bg-elevation-2 p-6"
```

**Test**:
```bash
# Visit any page with cards (Projects, Resources)
npm run dev
# Verify cards still look the same
```

#### Fix 2.2: Input Component (HIGH IMPACT)

**File**: `src/components/ui/input.tsx`
**Time**: 30 minutes

**Current Issues**:
- Hardcoded `bg-white/[0.03]`
- No CVA variants
- Inline styles instead of design system

**Refactor** (see complete example in DESIGN_SYSTEM_COMPLETE.md):
```typescript
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const inputVariants = cva(
  'w-full rounded-input border border-input bg-elevation-2 px-4 text-base text-foreground placeholder:text-muted-foreground/50 transition-all focus:bg-elevation-3 focus:border-primary/50 focus:ring-4 focus:ring-primary/10 focus:outline-none disabled:opacity-50',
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

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement>,
    VariantProps<typeof inputVariants> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, size, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(inputVariants({ size }), className)}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input };
```

**Test**:
```bash
# Visit /signin or /local (pages with forms)
# Verify inputs look the same and work correctly
```

#### Fix 2.3-2.5: Sheet, Dropdown, Select

**Similar pattern for each**:

1. Find all instances of `bg-[#0b0d0f]` or `bg-[#0a0a0a]`
2. Replace with `bg-elevation-2` or `bg-elevation-1`
3. Test the component in isolation

**Files**:
- `src/components/ui/sheet.tsx` (3 replacements)
- `src/components/ui/dropdown-menu.tsx` (1 replacement)
- `src/components/ui/select.tsx` (1 replacement)

#### Fix 2.6: AppFooter (MOST VISIBLE)

**File**: `src/components/common/AppFooter.tsx`
**Time**: 20 minutes

**Replace**:
```typescript
// ❌ Before
text-gray-400 → text-muted-foreground
text-gray-500 → text-muted-foreground/80
text-white → text-foreground
bg-blue-600 → bg-primary
bg-green-500 → bg-success
bg-blue-500 → bg-primary/80
```

**Test**:
```bash
# Footer is on every page - check:
# - Homepage
# - Projects
# - Resources
```

---

## Success Criteria

### Phase 1 Complete When:
- ✅ All new CSS variables defined
- ✅ Tailwind config extended
- ✅ No TypeScript errors
- ✅ Dev server runs without warnings

### Phase 2 Complete When:
- ✅ No more `bg-[#0b0d0f]` in any UI component
- ✅ No more `text-gray-400` in AppFooter
- ✅ All critical components use CVA pattern
- ✅ Visual regression tests pass

---

## Rollback Plan

If anything breaks:

1. **Revert token changes**:
   ```bash
   git checkout main -- src/styles/globals.css tailwind.config.ts
   ```

2. **Revert component changes**:
   ```bash
   git checkout main -- src/components/ui/
   ```

3. **Verify dev server**:
   ```bash
   npm run dev
   ```

---

## Questions & Support

- **Design System Issues**: See `DESIGN_SYSTEM_COMPLETE.md`
- **Component Examples**: See `src/components/layout/Container.tsx` (best practices)
- **Motion Examples**: See `src/components/motion/SlideIn.tsx`

---

**Last Updated**: November 5, 2025
**Next Review**: After Phase 2 completion
