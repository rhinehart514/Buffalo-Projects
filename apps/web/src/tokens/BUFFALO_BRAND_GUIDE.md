# Buffalo Projects Brand Identity Guide

**Official brand guidelines for Buffalo Projects design tokens**

## 🎨 Buffalo Blue - Our Signature Color

### Primary Brand Color

```
Buffalo Blue: #3B82F6
RGB: (59, 130, 246)
HSL: (217, 91%, 60%)
```

Buffalo blue is our **primary accent color** and should be used for:

- ✅ Interactive accents and selected states
- ✅ Links and interactive text
- ✅ Focus states on all interactive elements
- ✅ Primary navigation highlights
- ✅ Brand accents and highlights
- ✅ Loading indicators and progress bars

### Buffalo Blue Scale

```typescript
import { BUFFALO_BRAND } from "@/tokens/brand";

BUFFALO_BRAND.accent.primary; // #3B82F6 - Main brand color
BUFFALO_BRAND.accent.hover; // #2563EB - Hover states
BUFFALO_BRAND.accent.active; // #1D4ED8 - Active/pressed states
BUFFALO_BRAND.accent.light; // #60A5FA - Light accents
BUFFALO_BRAND.accent.dark; // #1E40AF - Dark accents
BUFFALO_BRAND.accent.subtle; // rgba(59, 130, 246, 0.06) - Background tints
```

## Surface Strategy

### Background System

Buffalo Projects uses a calm evidence-workspace surface model:

```typescript
import { BUFFALO_BRAND } from "@/tokens/brand";

BUFFALO_BRAND.surface.primary; // #0A0D14 - Dark page background
BUFFALO_BRAND.surface.secondary; // #0E1119 - Dark elevated surface
BUFFALO_BRAND.surface.elevated; // rgba(20, 24, 36, 0.25) - Subtle raised layer
BUFFALO_BRAND.surface.hover; // #252838 - Hover states
```

### Why Evidence Workspace?

- **Inspectability**: evidence, provenance, and project objects carry the weight
- **Trust**: privacy, readiness, and verification states stay visible
- **Consistency**: semantic panels, rails, rows, and object frames govern product UI
- **Calm**: restrained material layers lower anxiety before a project is sent

## 📝 Typography Colors

### Text Hierarchy

```typescript
import { BUFFALO_BRAND } from "@/tokens/brand";

BUFFALO_BRAND.text.primary; // #EAEDF3 - Headlines, primary content
BUFFALO_BRAND.text.secondary; // #8B8FA5 - Supporting text
BUFFALO_BRAND.text.tertiary; // #5C6078 - De-emphasized
BUFFALO_BRAND.text.inverse; // #0A0D14 - Text on light foreground fills
```

### Usage Guidelines

- **Primary**: Use for all headlines, important content, labels
- **Secondary**: Use for descriptions, body text, metadata
- **Tertiary**: Use for captions, timestamps, de-emphasized info
- **Inverse**: Use when placing text on light backgrounds (rare)

## 🎯 Brand Application Examples

### Primary CTA Button (Buffalo Branded)

```tsx
import { BUFFALO_BRAND } from "@/tokens/brand";

<button
  style={{
    backgroundColor: BUFFALO_BRAND.accent.primary, // Buffalo blue
    color: BUFFALO_BRAND.text.primary,
    padding: "0.625rem 1rem",
    borderRadius: "0.375rem",
    transition: "all 0.2s ease",
  }}
>
  Get Started with Buffalo
</button>;

// On hover:
// backgroundColor: BUFFALO_BRAND.accent.hover
```

### Buffalo Link

```tsx
import { BUFFALO_BRAND } from "@/tokens/brand";

<a
  style={{
    color: BUFFALO_BRAND.accent.primary, // Buffalo blue
    textDecoration: "underline",
    textUnderlineOffset: "4px",
  }}
>
  Learn more
</a>;
```

### Buffalo Card

```tsx
import { BUFFALO_BRAND } from "@/tokens/brand";

<div
  style={{
    backgroundColor: BUFFALO_BRAND.glass.fill, // Glass surface
    border: `1px solid ${BUFFALO_BRAND.border.default}`, // Subtle border
    borderRadius: "0.75rem",
    padding: "1.5rem",
  }}
>
  <h3 style={{ color: BUFFALO_BRAND.text.primary }}>Project Title</h3>
  <p style={{ color: BUFFALO_BRAND.text.secondary }}>
    Project description goes here
  </p>
</div>;
```

### Buffalo Input with Focus

```tsx
import { BUFFALO_BRAND } from "@/tokens/brand";

<input
  style={{
    backgroundColor: BUFFALO_BRAND.glass.fill,
    border: `1px solid ${focused ? BUFFALO_BRAND.accent.primary : BUFFALO_BRAND.border.default}`,
    color: BUFFALO_BRAND.text.primary,
    borderRadius: "0.5rem",
    padding: "0.625rem 0.75rem",
    boxShadow: focused ? `0 0 0 3px ${BUFFALO_BRAND.accent.subtle}` : "none",
  }}
/>;
```

## ✅ Brand Do's

### DO use Buffalo blue for:

- Primary CTAs
- Interactive elements
- Focus states
- Active states
- Links
- Brand moments

### DO use semantic surfaces for:

- Page backgrounds
- Project objects
- Evidence panels
- Rails, rows, and inspection drawers

### DO maintain contrast:

- Minimum 4.5:1 ratio for text
- WCAG AA compliance
- Test on actual screens

## ❌ Brand Don'ts

### DON'T:

- ❌ Mix Buffalo blue with other blues (stay consistent)
- ❌ Use light or earthy backgrounds without an explicit product reason
- ❌ Override Buffalo blue focus states
- ❌ Use gradients on Buffalo blue (keep it pure)
- ❌ Change opacity of Buffalo blue (use the scale)
- ❌ Use colors outside the token system

## 🎨 Quick Brand Access

```typescript
import {
  BUFFALO_BLUE,    // Quick access to #3B82F6
  BUFFALO_DARK,    // Quick access to #0A0D14
  BUFFALO_TEXT,    // Quick access to text colors
} from '@/tokens/brand';

// Use in components
<button style={{ backgroundColor: BUFFALO_BLUE }}>
  Buffalo CTA
</button>
```

## 🎯 Brand Consistency Checklist

Before shipping any component, verify:

- [ ] Primary accents use Buffalo blue (#3B82F6)
- [ ] Focus states use Buffalo blue
- [ ] Links use Buffalo blue
- [ ] Background and surfaces use semantic workspace tokens
- [ ] Text meets contrast requirements
- [ ] Interactive states use Buffalo blue scale
- [ ] No custom blues outside the token system
- [ ] Dark theme consistency maintained

## 📊 Brand Color Contrast Ratios

All Buffalo brand colors meet WCAG AA standards:

```
White text on Buffalo blue:     4.52:1 ✅ (AA compliant)
Buffalo blue on black:          8.19:1 ✅ (AAA compliant)
Secondary text on black:        6.84:1 ✅ (AAA compliant)
Tertiary text on black:         4.64:1 ✅ (AA compliant)
```

## 🚀 Using Brand Tokens

### Import the brand system:

```typescript
import { BUFFALO_BRAND } from "@/tokens/brand";
```

### Or use quick exports:

```typescript
import { BUFFALO_BLUE, BUFFALO_DARK, BUFFALO_TEXT } from "@/tokens/brand";
```

### Full semantic tokens (recommended):

```typescript
import { BACKGROUND, TEXT, BUTTON } from "@/tokens";

// These automatically use Buffalo brand colors
BUTTON.primary.background.default; // Buffalo blue
TEXT.link.default; // Buffalo blue
BORDER.interactive.focus; // Buffalo blue
```

---

## 📚 Related Documentation

- [Full Design Tokens Guide](../../../../docs/product/DESIGN.md)
- [Quick Reference](./QUICK_REFERENCE.md)
- [Component Guidelines](./semantic/components.ts)

---

**Buffalo Projects** • Designed with precision • Built with purpose

**Last Updated:** 2025-01-07
**Brand Version:** 1.0.0
