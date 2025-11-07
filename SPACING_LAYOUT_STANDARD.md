# Buffalo Projects - Spacing & Layout Standards

**Date**: November 6, 2025
**Status**: Active Standard
**Purpose**: Enforce consistent spacing, layout patterns, and visual rhythm across Buffalo Projects

---

## Table of Contents

1. [Spacing Scale](#spacing-scale)
2. [Vertical Spacing (Stack)](#vertical-spacing-stack)
3. [Horizontal Spacing (Inline)](#horizontal-spacing-inline)
4. [Section Spacing](#section-spacing)
5. [Container Widths](#container-widths)
6. [Grid Layouts](#grid-layouts)
7. [Migration Guide](#migration-guide)
8. [Lint Rules](#lint-rules)

---

## Spacing Scale

Buffalo Projects uses a **4px base grid** system for all spacing:

```typescript
// From: src/config/design-tokens/spacing.ts
export const spacing = {
  0: "0", // 0px
  1: "0.25rem", // 4px
  2: "0.5rem", // 8px
  3: "0.75rem", // 12px
  4: "1rem", // 16px
  5: "1.25rem", // 20px
  6: "1.5rem", // 24px
  8: "2rem", // 32px
  10: "2.5rem", // 40px
  12: "3rem", // 48px
  16: "4rem", // 64px
  20: "5rem", // 80px
  24: "6rem", // 96px
  32: "8rem", // 128px
};
```

**Rule**: All spacing must use values from this scale (Tailwind classes or design tokens)

---

## Vertical Spacing (Stack)

### Stack Utilities

Use `space-y-{n}` for consistent vertical spacing between sibling elements:

```tsx
// ✅ GOOD - Semantic spacing
<div className="space-y-2">   {/* 8px - tight */}
  <Label>Email</Label>
  <Input />
</div>

<div className="space-y-4">   {/* 16px - default */}
  <Card>...</Card>
  <Card>...</Card>
  <Card>...</Card>
</div>

<div className="space-y-6">   {/* 24px - relaxed */}
  <CardHeader>...</CardHeader>
  <CardContent>...</CardContent>
  <CardFooter>...</CardFooter>
</div>
```

```tsx
// ❌ BAD - Manual margins
<div>
  <Card style={{ marginBottom: '16px' }}>...</Card>
  <Card style={{ marginBottom: '16px' }}>...</Card>
  <Card>...</Card>
</div>

// ❌ BAD - Inconsistent values
<div>
  <Card className="mb-[17px]">...</Card>  {/* Not in scale */}
  <Card className="mb-4">...</Card>
  <Card>...</Card>
</div>
```

### Vertical Spacing Scale

| Class        | Pixels | Use Case                                           |
| ------------ | ------ | -------------------------------------------------- |
| `space-y-1`  | 4px    | Very tight (chips, tags)                           |
| `space-y-2`  | 8px    | Tight (form label + input, related text)           |
| `space-y-3`  | 12px   | Compact (small cards, list items)                  |
| `space-y-4`  | 16px   | **Default** (form fields, cards, standard content) |
| `space-y-6`  | 24px   | Relaxed (card sections, grouped content)           |
| `space-y-8`  | 32px   | Loose (major content blocks)                       |
| `space-y-12` | 48px   | Generous (page sections)                           |

### When NOT to Use space-y

**Don't use space-y when:**

- Children have different spacing needs → Use individual margins
- Using CSS Grid with `gap` → Use `gap-{n}` instead
- Absolute/fixed positioned elements → They don't participate in flow

```tsx
// ❌ BAD - space-y with grid (use gap instead)
<div className="grid grid-cols-2 space-y-4">
  <Card>...</Card>
  <Card>...</Card>
</div>

// ✅ GOOD - gap with grid
<div className="grid grid-cols-2 gap-4">
  <Card>...</Card>
  <Card>...</Card>
</div>
```

---

## Horizontal Spacing (Inline)

### Inline Utilities

Use `space-x-{n}` for horizontal spacing between inline elements:

```tsx
// ✅ GOOD - Inline buttons
<div className="flex space-x-3">
  <Button variant="ghost">Cancel</Button>
  <Button variant="primary">Save</Button>
</div>

// ✅ GOOD - Icon + text
<Button>
  <Plus className="mr-2 h-4 w-4" />
  New Project
</Button>
```

### Horizontal Spacing Scale

| Class       | Pixels | Use Case                                 |
| ----------- | ------ | ---------------------------------------- |
| `space-x-1` | 4px    | Very tight (icon + text in button)       |
| `space-x-2` | 8px    | Tight (small inline elements)            |
| `space-x-3` | 12px   | **Default** (button groups, breadcrumbs) |
| `space-x-4` | 16px   | Relaxed (navigation items)               |
| `space-x-6` | 24px   | Loose (major inline sections)            |

---

## Section Spacing

### Section Padding Scale

Use responsive padding for page sections:

```tsx
// Compact sections (footer, secondary content)
<section className="py-8 md:py-12">
  {/* Mobile: 32px, Desktop: 48px */}
</section>

// Default sections (standard content)
<section className="py-12 md:py-20">
  {/* Mobile: 48px, Desktop: 80px */}
</section>

// Hero sections (landing pages)
<section className="py-16 md:py-24 lg:py-32">
  {/* Mobile: 64px, Tablet: 96px, Desktop: 128px */}
</section>
```

### Section Padding Scale

| Class Pattern             | Mobile | Tablet | Desktop | Use Case                      |
| ------------------------- | ------ | ------ | ------- | ----------------------------- |
| `py-8 md:py-12`           | 32px   | 48px   | 48px    | Footer, secondary sections    |
| `py-12 md:py-20`          | 48px   | 80px   | 80px    | **Default** standard sections |
| `py-16 md:py-24 lg:py-32` | 64px   | 96px   | 128px   | Hero, feature sections        |

### Full Section Template

```tsx
// ✅ STANDARD SECTION TEMPLATE
<section className="py-12 md:py-20">
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
    <div className="space-y-8">
      <div className="space-y-4">
        <h2 className="text-3xl font-bold">Section Title</h2>
        <p className="text-lg text-muted-foreground">Section description</p>
      </div>
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Content */}
      </div>
    </div>
  </div>
</section>
```

---

## Container Widths

### Container Scale

```typescript
// From: src/config/design-tokens/spacing.ts
export const container = {
  sm: "640px", // Reading content (articles, narrow forms)
  md: "768px", // Standard forms, single-column pages
  lg: "1024px", // Dashboards, multi-column layouts
  xl: "1280px", // Wide layouts, data tables
  "2xl": "1536px", // Very wide layouts (uncommon)
  full: "100%", // Full-width (hero images, backgrounds)
};
```

### Container Selection

```tsx
// Reading content (articles, blog posts)
<div className="max-w-3xl mx-auto">  {/* 768px */}
  <article className="prose">...</article>
</div>

// Standard pages (forms, settings)
<div className="max-w-5xl mx-auto">  {/* 1024px */}
  <Card>...</Card>
</div>

// Wide layouts (dashboards, galleries)
<div className="max-w-7xl mx-auto">  {/* 1280px */}
  <div className="grid grid-cols-3 gap-6">...</div>
</div>

// Full-width (hero sections)
<div className="w-full">
  <img src="hero.jpg" className="w-full" />
</div>
```

### Container + Padding Pattern

**Always add horizontal padding** to containers:

```tsx
// ✅ GOOD - Container with padding
<div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
  {/* Content */}
</div>

// ❌ BAD - No padding (content touches edges on mobile)
<div className="max-w-7xl mx-auto">
  {/* Content */}
</div>
```

**Standard horizontal padding scale**:

- Mobile: `px-4` (16px)
- Tablet: `sm:px-6` (24px)
- Desktop: `lg:px-8` (32px)

---

## Grid Layouts

### Grid Gap Scale

Use `gap-{n}` for CSS Grid spacing:

```tsx
// ✅ GOOD - Responsive grid with gap
<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
  <Card>...</Card>
  <Card>...</Card>
  <Card>...</Card>
</div>

// ✅ GOOD - Different horizontal/vertical gaps
<div className="grid gap-x-6 gap-y-8 grid-cols-2">
  <Card>...</Card>
  <Card>...</Card>
</div>
```

### Grid Gap Scale

| Class   | Pixels | Use Case                          |
| ------- | ------ | --------------------------------- |
| `gap-2` | 8px    | Tight grids (small cards, chips)  |
| `gap-3` | 12px   | Compact grids                     |
| `gap-4` | 16px   | **Default** (standard card grids) |
| `gap-6` | 24px   | Relaxed grids (featured content)  |
| `gap-8` | 32px   | Loose grids (hero cards)          |

### Common Grid Patterns

**1. Responsive Card Grid**:

```tsx
<div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
  {/* Mobile: 1 col, Tablet: 2 cols, Desktop: 3 cols */}
</div>
```

**2. Two-Column Layout**:

```tsx
<div className="grid gap-8 lg:grid-cols-2">
  {/* Mobile: 1 col, Desktop: 2 cols */}
</div>
```

**3. Sidebar Layout**:

```tsx
<div className="grid gap-6 lg:grid-cols-[240px_1fr]">
  <aside>Sidebar (240px)</aside>
  <main>Main content (flexible)</main>
</div>
```

---

## Migration Guide

### Step 1: Audit Current Spacing

Find manual margins/padding:

```bash
# Search for inline styles with spacing
grep -r "style={{" src/components --include="*.tsx" | grep -E "(margin|padding)"

# Search for non-standard spacing classes
grep -r "className=" src/components --include="*.tsx" | grep -E "(m|p)(t|b|l|r|x|y)-\["
```

### Step 2: Replace Manual Margins

```tsx
// ❌ Before
<div>
  <Card style={{ marginBottom: '16px' }}>...</Card>
  <Card style={{ marginBottom: '16px' }}>...</Card>
  <Card>...</Card>
</div>

// ✅ After
<div className="space-y-4">
  <Card>...</Card>
  <Card>...</Card>
  <Card>...</Card>
</div>
```

### Step 3: Replace Custom Spacing Values

```tsx
// ❌ Before - Custom arbitrary values
<div className="mb-[17px]">...</div>
<div className="mt-[23px]">...</div>
<div className="py-[45px]">...</div>

// ✅ After - Design system spacing
<div className="mb-4">...</div>   {/* 16px */}
<div className="mt-6">...</div>   {/* 24px */}
<div className="py-12">...</div>  {/* 48px */}
```

### Step 4: Replace Flex Gaps

```tsx
// ❌ Before - Manual margins
<div className="flex">
  <Button className="mr-3">Cancel</Button>
  <Button>Save</Button>
</div>

// ✅ After - space-x utility
<div className="flex space-x-3">
  <Button>Cancel</Button>
  <Button>Save</Button>
</div>
```

---

## Lint Rules

### ESLint Custom Rule (Future)

```javascript
// .eslintrc.js
module.exports = {
  rules: {
    // Disallow arbitrary spacing values
    "no-arbitrary-spacing": "warn",

    // Enforce space-y for vertical spacing
    "prefer-space-y": "warn",

    // Enforce gap for grid/flex spacing
    "prefer-gap": "warn",
  },
};
```

### Stylelint Rules (CSS)

```javascript
// stylelint.config.js
module.exports = {
  rules: {
    // Only allow spacing values from scale
    "declaration-property-value-allowed-list": {
      "/^(margin|padding)/": [
        "0",
        "0.25rem", // 4px
        "0.5rem", // 8px
        "0.75rem", // 12px
        "1rem", // 16px
        // ... etc
      ],
    },
  },
};
```

---

## Common Spacing Patterns

### Pattern 1: Form Layout

```tsx
<form className="space-y-6">
  {/* Field group */}
  <div className="space-y-2">
    <Label>Name</Label>
    <Input />
  </div>

  {/* Field group */}
  <div className="space-y-2">
    <Label>Email</Label>
    <Input />
  </div>

  {/* Field group */}
  <div className="space-y-2">
    <Label>Description</Label>
    <Textarea />
  </div>

  {/* Actions */}
  <div className="flex justify-end space-x-3">
    <Button variant="ghost">Cancel</Button>
    <Button variant="primary">Submit</Button>
  </div>
</form>
```

**Spacing breakdown**:

- `space-y-6` (24px) between field groups
- `space-y-2` (8px) between label and input
- `space-x-3` (12px) between buttons

---

### Pattern 2: Card Content

```tsx
<Card>
  <CardHeader className="space-y-1">
    <CardTitle>Project Name</CardTitle>
    <CardDescription>Description text</CardDescription>
  </CardHeader>

  <CardContent className="space-y-4">
    <div>Section 1</div>
    <div>Section 2</div>
    <div>Section 3</div>
  </CardContent>

  <CardFooter className="flex justify-between">
    <Badge>Status</Badge>
    <Button size="sm">Action</Button>
  </CardFooter>
</Card>
```

**Spacing breakdown**:

- `space-y-1` (4px) between title and description (tight)
- `space-y-4` (16px) between card content sections (default)
- Footer uses flexbox `justify-between` (no explicit spacing)

---

### Pattern 3: Page Layout

```tsx
<div className="min-h-screen bg-background">
  {/* Navigation (sticky) */}
  <nav className="sticky top-0 z-50">...</nav>

  {/* Main content */}
  <main className="py-12 md:py-20">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="space-y-8">
        {/* Page header */}
        <div className="space-y-4">
          <h1 className="text-4xl font-bold">Page Title</h1>
          <p className="text-lg text-muted-foreground">Description</p>
        </div>

        {/* Page content */}
        <div className="grid gap-6 md:grid-cols-2">
          <Card>...</Card>
          <Card>...</Card>
        </div>
      </div>
    </div>
  </main>

  {/* Footer */}
  <footer className="py-8 md:py-12">...</footer>
</div>
```

**Spacing breakdown**:

- `py-12 md:py-20` main section padding (responsive)
- `space-y-8` (32px) between major page sections
- `space-y-4` (16px) between heading and description
- `gap-6` (24px) grid gap

---

## Spacing Cheat Sheet

### Quick Reference

| Spacing         | Pixels | Tailwind | Use Case                       |
| --------------- | ------ | -------- | ------------------------------ |
| **Tight**       | 4px    | `1`      | Icon + text, chips             |
| **Compact**     | 8px    | `2`      | Label + input, related text    |
| **Default**     | 16px   | `4`      | **Most common** - cards, forms |
| **Relaxed**     | 24px   | `6`      | Card sections, grouped content |
| **Loose**       | 32px   | `8`      | Major content blocks           |
| **Generous**    | 48px   | `12`     | Page sections                  |
| **Extra Large** | 64px   | `16`     | Hero spacing                   |

### Vertical (space-y)

- `space-y-2` → Form label + input
- `space-y-4` → Standard content (cards, list items)
- `space-y-6` → Card sections
- `space-y-8` → Page sections
- `space-y-12` → Major page sections

### Horizontal (space-x)

- `space-x-1` → Icon + text in button
- `space-x-2` → Small inline elements
- `space-x-3` → Button groups
- `space-x-4` → Navigation items

### Grid Gap

- `gap-4` → Standard card grids
- `gap-6` → Relaxed grids
- `gap-8` → Hero grids

### Section Padding

- `py-8 md:py-12` → Footer, secondary
- `py-12 md:py-20` → **Default** sections
- `py-16 md:py-24 lg:py-32` → Hero sections

---

## Spacing Decision Tree

```
Need to add spacing?
├─ Vertical spacing between siblings?
│  ├─ YES → Use space-y-{n}
│  │         • space-y-2: Tight (label + input)
│  │         • space-y-4: Default (cards, forms)
│  │         • space-y-6: Relaxed (sections)
│  └─ NO → Continue ↓
│
├─ Horizontal spacing between siblings?
│  ├─ YES → Use space-x-{n}
│  │         • space-x-2: Compact (small elements)
│  │         • space-x-3: Default (buttons, nav)
│  │         • space-x-4: Relaxed (nav items)
│  └─ NO → Continue ↓
│
├─ Grid/flex gap?
│  ├─ YES → Use gap-{n}
│  │         • gap-4: Default (card grids)
│  │         • gap-6: Relaxed (featured grids)
│  │         • gap-8: Loose (hero grids)
│  └─ NO → Continue ↓
│
├─ Section padding?
│  ├─ YES → Use py-{n} md:py-{n}
│  │         • py-8 md:py-12: Footer
│  │         • py-12 md:py-20: Default
│  │         • py-16 md:py-24 lg:py-32: Hero
│  └─ NO → Continue ↓
│
└─ Individual margin/padding?
   └─ YES → Use m{t|b|l|r|x|y}-{n} or p{t|b|l|r|x|y}-{n}
            • Only use when element needs unique spacing
            • Prefer space-y/space-x for consistent gaps
```

---

## Related Documentation

- **COMPONENT_USAGE_GUIDELINES.md** - Component selection patterns
- **DESIGN_TOKEN_CONSOLIDATION_PLAN.md** - Design token reference
- **src/config/design-tokens/spacing.ts** - Spacing token source

---

**Document Created By**: Claude Code
**Last Updated**: November 6, 2025
**Next Review**: Monthly or when adding layout patterns
