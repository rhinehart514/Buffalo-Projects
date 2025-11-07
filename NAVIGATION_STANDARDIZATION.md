# Navigation Component Standardization Guide

**Date**: November 6, 2025
**Status**: Documentation Complete
**Purpose**: Clarify navigation component usage across Buffalo Projects

---

## Executive Summary

Buffalo Projects has **3 navigation components** with distinct purposes:

1. **MinimalNav** (`MinimalNav.tsx`) - ✅ **ACTIVE** (Root layout)
2. **PlatformNavNext** (`PlatformNavNext.tsx`) - ✅ **NEXT.JS VERSION** (Recommended for new features)
3. **PlatformNav** (`PlatformNav.tsx`) - ⚠️ **LEGACY** (React Router, deprecated)

**Recommendation**: Use `MinimalNav` in root layout, `PlatformNavNext` for feature-rich navigation.

---

## Component Breakdown

### 1. MinimalNav - Minimal Header (ACTIVE)

**File**: `src/components/navigation/MinimalNav.tsx`
**Framework**: Next.js (Link, usePathname, useRouter)
**Usage**: Root layout (`app/layout.tsx`)

**Features**:

- Minimal logo + sign in
- Clean, lightweight
- Perfect for landing pages
- No user menu
- No mobile sheet

**UI**:

```
┌─────────────────────────────────────────────┐
│ [B Logo]              [Sign In]             │
└─────────────────────────────────────────────┘
```

**When to Use**:

- Public landing pages
- Marketing pages
- Minimal chrome requirements
- Focus on content

**Props**: None (self-contained)

**Styling**:

- Sticky header: `position: sticky; top: 0`
- Glass effect: `bg-black/95 backdrop-blur-md`
- Height: ~64px
- z-index: 50

---

### 2. PlatformNavNext - Full Platform Navigation (RECOMMENDED)

**File**: `src/components/navigation/PlatformNavNext.tsx`
**Framework**: Next.js (Link, usePathname, useRouter)
**Usage**: Feature-rich pages requiring full navigation

**Features**:

- ✅ Full nav links (Gallery, Resources, About, Studio, Groups)
- ✅ User menu with avatar
- ✅ Notification dropdown
- ✅ Mobile sheet drawer
- ✅ New workspace CTA
- ✅ Twenty-six countdown badge
- ✅ Active link highlighting
- ✅ Framer Motion animations
- ✅ Reduced-motion support

**UI (Desktop)**:

```
┌─────────────────────────────────────────────────────────────────┐
│ [B] Gallery Resources About Studio Groups    [🔔] [👤] [+ New] │
└─────────────────────────────────────────────────────────────────┘
```

**UI (Mobile)**:

```
┌─────────────────────────────┐
│ [B]              [≡ Menu]   │
└─────────────────────────────┘

Sheet Drawer (from right):
┌───────────────────┐
│ Buffalo Projects  │
│ ─────────────────│
│ Gallery           │
│ Resources         │
│ About             │
│ Studio            │
│ Groups            │
│ ─────────────────│
│ [Sign in]         │
│ [New workspace]   │
└───────────────────┘
```

**Navigation Items**:

```typescript
const navItems: NavItem[] = [
  { label: "Gallery", href: "/projects" },
  { label: "Resources", href: "/resources" },
  { label: "About", href: "/about" },
  { label: "Studio", href: "/studio", requiresAuth: true },
  { label: "Groups", href: "/groups", requiresAuth: true },
  { label: "'26", href: "/26", locked: !TWENTY_SIX_UNLOCKED },
];
```

**Active State**:

- Text: `text-foreground` (bright)
- Background: `bg-muted`
- Exact match or path prefix

**Motion**:

- Stagger children: 0.08s delay
- Item animation: opacity + y-transform
- Duration: 280ms
- Easing: `easeOut`

**When to Use**:

- Authenticated user pages
- Feature-rich sections
- Need user menu
- Need notifications
- Full platform experience

**Props**: None (self-contained)

---

### 3. PlatformNav - React Router Version (DEPRECATED)

**File**: `src/components/navigation/PlatformNav.tsx`
**Framework**: ❌ **React Router** (NavLink, useNavigate)
**Usage**: ⚠️ **DEPRECATED** - Only in archived files

**Status**: **DO NOT USE**

**Why Deprecated**:

- Buffalo Projects uses Next.js, not React Router
- Incompatible with Next.js App Router
- Replaced by `PlatformNavNext`
- Only referenced in `.archive-*.tsx` files

**Migration Path**:

```typescript
// ❌ Old (React Router)
import { PlatformNav } from "@/components/navigation/PlatformNav";
import { NavLink } from "react-router-dom";

// ✅ New (Next.js)
import { PlatformNavNext } from "@/components/navigation/PlatformNavNext";
import Link from "next/link";
```

**Recommendation**: **Delete** after confirming no active usage

---

## Decision Tree: Which Nav to Use?

```
┌─────────────────────────────────────┐
│ Do you need full navigation?        │
│ (Gallery, Resources, Studio, etc.)  │
└──────────┬────────────┬─────────────┘
           │            │
         YES           NO
           │            │
           ▼            ▼
  ┌────────────────┐  ┌────────────────┐
  │ PlatformNavNext│  │  MinimalNav    │
  │                │  │                │
  │ • Full nav     │  │ • Logo only    │
  │ • User menu    │  │ • Sign in CTA  │
  │ • Notifications│  │ • Lightweight  │
  │ • Mobile menu  │  │ • Fast load    │
  └────────────────┘  └────────────────┘
```

**Examples**:

| Page Type             | Component         | Reason                        |
| --------------------- | ----------------- | ----------------------------- |
| Landing page (/)      | `MinimalNav`      | Focus on hero, minimal chrome |
| Marketing pages       | `MinimalNav`      | Clean, distraction-free       |
| Public project detail | `PlatformNavNext` | Need full navigation          |
| Studio/Workspace      | `PlatformNavNext` | Authenticated features        |
| Resources directory   | `PlatformNavNext` | Platform navigation           |
| About page            | `PlatformNavNext` | Standard platform page        |

---

## Current Usage Audit

### ✅ Active Usage

**Root Layout** (`app/layout.tsx`):

```typescript
import { MinimalNav } from "@/components/navigation/MinimalNav";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <MinimalNav />
      <main id="main-content">{children}</main>
    </Providers>
  );
}
```

**Status**: ✅ Correct usage for minimal layout

### ⚠️ Missing Usage

**Opportunity**: Use `PlatformNavNext` in nested layouts

**Example** (not yet implemented):

```typescript
// app/(studio)/layout.tsx
import { PlatformNavNext } from "@/components/navigation/PlatformNavNext";

export default function StudioLayout({ children }) {
  return (
    <>
      <PlatformNavNext />
      <main>{children}</main>
    </>
  );
}
```

**Benefit**: Full navigation only loads for authenticated sections

### ❌ Deprecated Usage

**Files referencing old `PlatformNav`**:

- `.archive-workspace.tsx` (archived)
- `.archive-landing.tsx` (archived)
- `src/components/navigation/PlatformNav.test.tsx` (test file)

**Action Required**: Delete after verification

---

## Component Comparison Matrix

| Feature              | MinimalNav | PlatformNavNext | PlatformNav     |
| -------------------- | ---------- | --------------- | --------------- |
| **Framework**        | Next.js ✅ | Next.js ✅      | React Router ❌ |
| **Navigation Links** | ❌         | ✅ (6 links)    | ✅ (6 links)    |
| **User Menu**        | ❌         | ✅              | ✅              |
| **Notifications**    | ❌         | ✅              | ❌              |
| **Mobile Sheet**     | ❌         | ✅              | ✅              |
| **Animations**       | ❌         | ✅              | ✅              |
| **Sign In CTA**      | ✅         | ✅              | ✅              |
| **New Workspace**    | ❌         | ✅              | ✅              |
| **Status**           | ✅ Active  | ✅ Ready        | ❌ Deprecated   |
| **File Size**        | Small      | Large           | Large           |
| **Load Time**        | Fast       | Medium          | Medium          |

---

## Styling Standards

### Glass Effect (All Nav Components)

```css
/* Sticky header with blur */
position: sticky;
top: 0;
z-index: 50;
background: rgba(0, 0, 0, 0.95); /* bg-black/95 */
backdrop-filter: blur(12px); /* backdrop-blur-md */
border-bottom: 1px solid rgba(255, 255, 255, 0.08);
```

### Height Standards

```css
/* Desktop */
height: 64px; /* h-16 */
padding: 0 1.5rem; /* px-6 */

/* Mobile */
height: 56px; /* h-14 */
padding: 0 1rem; /* px-4 */
```

### Active Link Styling

**PlatformNavNext** (recommended):

```css
/* Active */
color: hsl(var(--foreground)); /* text-foreground */
background: hsl(var(--muted)); /* bg-muted */

/* Inactive */
color: hsl(var(--muted-foreground)); /* text-muted-foreground */

/* Hover */
color: hsl(var(--foreground));
background: hsl(var(--muted));
```

**PlatformNav** (deprecated):

```css
/* Active */
color: hsl(var(--foreground));
border-bottom: 1px solid hsl(var(--primary)); /* Underline */

/* Inactive */
color: hsl(var(--muted-foreground));

/* Hover */
color: hsl(var(--foreground));
```

---

## Migration Plan

### Phase 1: Documentation (COMPLETE)

- ✅ Document all 3 navigation components
- ✅ Create decision tree
- ✅ Audit current usage

### Phase 2: Deprecation Warnings (PENDING)

- [ ] Add `@deprecated` JSDoc to `PlatformNav.tsx`
- [ ] Add console warning in development mode
- [ ] Update test file to warn about deprecation

### Phase 3: Gradual Migration (PENDING)

- [ ] Identify any non-archived usage of `PlatformNav`
- [ ] Replace with `PlatformNavNext`
- [ ] Test navigation flows

### Phase 4: Cleanup (PENDING)

- [ ] Delete `PlatformNav.tsx` after 30 days of no usage
- [ ] Delete `PlatformNav.test.tsx`
- [ ] Update COMPONENT_TAXONOMY.md

---

## Recommendations

### Immediate Actions

**1. Add Deprecation Warning to PlatformNav**

```typescript
/**
 * @deprecated Use PlatformNavNext instead. This component uses React Router which is incompatible with Next.js.
 * Will be removed in v2.0.0
 */
export function PlatformNav() {
  if (process.env.NODE_ENV === "development") {
    console.warn("PlatformNav is deprecated. Use PlatformNavNext instead.");
  }
  // ... rest of component
}
```

**2. Consider Nested Layouts**

```typescript
// app/(studio)/layout.tsx - Use PlatformNavNext
// app/(public)/layout.tsx - Keep MinimalNav or use PlatformNavNext
// app/(auth)/layout.tsx - Use MinimalNav
```

**3. Extract Shared Nav Logic**
Consider creating a `useNavigation` hook:

```typescript
// hooks/useNavigation.ts
export function useNavigation() {
  const { user } = useAuthStore();
  const pathname = usePathname();

  const navItems = useMemo(
    () => [
      { label: "Gallery", href: "/projects" },
      // ... filtered by auth status
    ],
    [user],
  );

  const isActive = (href: string) => {
    // ... active link logic
  };

  return { navItems, isActive };
}
```

### Long-term Improvements

**1. Extract NavItems Configuration**

```typescript
// config/navigation.ts
export const NAV_ITEMS = [
  {
    label: "Gallery",
    href: "/projects",
    icon: Grid,
    description: "Explore public projects",
  },
  // ...
];
```

**2. Create Navigation Primitives**

```typescript
// components/navigation/primitives/NavLink.tsx
// components/navigation/primitives/NavMenu.tsx
// components/navigation/primitives/UserDropdown.tsx
```

**3. Implement Breadcrumbs**

```typescript
// components/navigation/Breadcrumbs.tsx
// Auto-generated from route path
// Display in PlatformNavNext for deep pages
```

---

## Testing Checklist

### Visual Testing

- [ ] MinimalNav renders correctly on landing page
- [ ] PlatformNavNext shows all nav items when authenticated
- [ ] PlatformNavNext hides auth-only items when logged out
- [ ] Mobile sheet opens and closes smoothly
- [ ] Active link highlighting works on all pages
- [ ] User menu dropdown works
- [ ] Notification dropdown works
- [ ] Sticky header stays at top on scroll

### Functional Testing

- [ ] All nav links navigate correctly
- [ ] Sign in button redirects to /signin
- [ ] New workspace button creates workspace
- [ ] User menu sign out works
- [ ] Mobile menu closes after link click
- [ ] Keyboard navigation (Tab) works
- [ ] Screen reader announcements correct

### Performance Testing

- [ ] Navigation renders in < 100ms
- [ ] No layout shift on load
- [ ] Animations are smooth (60fps)
- [ ] Reduced motion respected

---

## Accessibility Notes

### Keyboard Navigation

- Tab through all interactive elements
- Enter to activate links/buttons
- ESC to close mobile sheet
- Arrow keys in dropdown menus

### Screen Reader Support

```tsx
// Skip link (first focusable)
<a href="#main-content" className="sr-only focus:not-sr-only">
  Skip to main content
</a>

// Navigation landmark
<nav aria-label="Main navigation">
  {/* nav items */}
</nav>

// Mobile menu
<Sheet>
  <SheetTrigger aria-label="Open navigation menu">
    <Menu />
  </SheetTrigger>
  <SheetContent aria-label="Navigation menu">
    <SheetTitle>Buffalo Projects</SheetTitle>
    {/* nav items */}
  </SheetContent>
</Sheet>
```

### Focus Management

- Focus trap in mobile sheet
- Return focus to trigger on close
- Visible focus indicators (2px ring)
- Skip to main content link

---

## Related Documentation

- `COMPONENT_TAXONOMY.md` - Full component inventory
- `DESIGN_SYSTEM_V3.md` - Design system reference
- `CLAUDE.md` - Project documentation
- `app/layout.tsx` - Root layout implementation

---

## Summary

| Component           | Status        | Use Case                             |
| ------------------- | ------------- | ------------------------------------ |
| **MinimalNav**      | ✅ Active     | Landing pages, minimal chrome        |
| **PlatformNavNext** | ✅ Ready      | Full navigation, authenticated pages |
| **PlatformNav**     | ❌ Deprecated | None (delete after verification)     |

**Clear Winner**: Use `MinimalNav` for minimal layouts, `PlatformNavNext` for everything else. Delete `PlatformNav` when safe.

---

**Document Created By**: Claude Code
**Last Updated**: November 6, 2025
**Next Review**: After PlatformNav deletion
