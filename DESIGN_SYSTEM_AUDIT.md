# Buffalo Projects - Design System Audit Report

**Analysis Date**: November 4, 2025  
**Analyzed Components**: 54 TSX files  
**Design System Files**: 3 (design-system.ts, design-tokens.ts, motion.ts)

---

## EXECUTIVE SUMMARY

Your codebase has **strong design system foundations** with well-defined tokens for spacing, typography, borders, and motion. However, there are **critical inconsistencies** in how these tokens are applied across components, with significant **color and spacing variability** that undermines design consistency.

**Key Findings**:

- ✅ Strong architectural patterns (CVA variants, layout components)
- ✅ Comprehensive motion system implementation
- ⚠️ Limited design token usage in practice (mostly hardcoded values)
- ⚠️ Multiple conflicting color palettes (hex colors, Tailwind tokens, opacity-based)
- ⚠️ Inconsistent spacing patterns across similar components
- ⚠️ Border radius inconsistency (xl, 2xl, 3xl, full, sm used interchangeably)

---

## 1. DESIGN SYSTEM TOKENS STATUS

### 1.1 Spacing System (GOOD)

**File**: `/src/config/design-system.ts` (lines 9-24)

Comprehensive spacing scale defined (8px base unit):

```typescript
export const SPACING = {
  0, 1 (4px), 2 (8px), 3 (12px), 4 (16px), 5 (20px), 6 (24px),
  8 (32px), 10 (40px), 12 (48px), 16 (64px), 20 (80px), 24 (96px), 32 (128px)
}
```

**Usage Status**: INCONSISTENT

- ✅ Layout components use design tokens (`/src/components/layout/Container.tsx`)
- ❌ Most UI components use hardcoded Tailwind classes instead (px-4, py-3, etc.)
- ❌ Spacing tokens from config never imported or used directly

### 1.2 Typography System (GOOD)

**File**: `/src/config/design-system.ts` (lines 29-107)

Comprehensive typography definitions with scale levels:

- Display: displayLarge, displayMedium (hero sections)
- Headings: h1-h6 with proper line height & letter spacing
- Body: bodyLarge, bodyBase, bodySmall
- UI: caption, overline

**Usage Status**: INCONSISTENT

- ✅ Some components use semantic classes: `className="font-display text-xl font-semibold"`
- ❌ Most use raw Tailwind: `className="text-sm font-medium"`
- ❌ Typography tokens defined but rarely imported or referenced

### 1.3 Border Radius System (POOR)

**File**: `/src/config/design-system.ts` (lines 112-119)

Defined scale:

```typescript
export const RADIUS = {
  sm: "0.5rem" (8px),
  md: "0.75rem" (12px),
  lg: "1rem" (16px),
  xl: "1.5rem" (24px),
  2xl: "2rem" (32px),
  full: "9999px"
}
```

**Usage Status**: SEVERE INCONSISTENCY

Actual component usage shows NO adherence to scale:

- ✅ Cards use: `rounded-2xl` (32px) - matches RADIUS.2xl
- ❌ Buttons use: `rounded-full` - not in system
- ❌ Sheet components use: `rounded-b-3xl`, `rounded-t-3xl` - not defined
- ❌ Various components use: `rounded-lg`, `rounded-xl` - sometimes match, often don't
- ❌ Input fields: `rounded-xl` (16px) - matches lg, not consistent with card style

**Critical Issue**: Components with identical purpose use DIFFERENT radius:

- Card: `rounded-2xl`
- Select trigger: `rounded-full`
- Input: `rounded-xl`
- Dialog: `sm:rounded-lg`

---

## 2. COLOR SYSTEM ANALYSIS

### 2.1 Color Token Definition (ADEQUATE)

**File**: `/src/config/design-tokens.ts` (lines 7-52)

Well-structured color system:

```typescript
colors.background: primary (#000000), secondary (#0A0A0A), tertiary (#141414), elevated (#1A1A1A)
colors.foreground: primary (#FAFAFA), secondary (#A1A1A1), tertiary (#737373), muted (#525252)
colors.border: subtle, default, strong, focus (rgba-based)
colors.accent: blue, purple, green, orange variants
colors.gradient: 4 gradient definitions
```

### 2.2 Color Usage in Components (INCONSISTENT)

**Issue 1: Hardcoded Hex Colors**

Found in:

- `/src/components/ui/card.tsx:121`: `text-[#a3a3a3]` - Should be `text-muted-foreground`
- `/src/components/ui/sheet.tsx:10`: `bg-[#0b0d0f]/90` - No token equivalent
- `/src/components/ui/dropdown-menu.tsx:35`: `bg-[#0b0d0f]/95` - Not using token system
- `/src/components/ui/select.tsx:45`: `bg-[#0b0d0f]/95` - Hardcoded background
- `/src/components/workspace/VersionHistory.tsx:50`: `bg-[#0b0d0f]/95` - Repeated hardcode
- `/src/components/workspace/WorkspaceSidebar.tsx:20`: `bg-[#0a0a0a]` - Slightly different black
- `/src/components/navigation/PlatformNav.tsx:26`: `bg-[#0b0d0f]/80` - Yet another variant
- `/src/components/common/UserMenu.tsx`: `bg-[#0b0d0f]/90` - Different opacity

**Pattern**: Background color `#0b0d0f` appears 6+ times with varying opacity (80%, 90%, 95%)

**Issue 2: Missing Color Tokens**

These hex values have no design token equivalent:

- `#0b0d0f` (variant of background that's slightly elevated)
- `#0a0a0a` (slightly lighter black)
- `#a3a3a3` (custom gray - not in muted-foreground)
- `#111622` (dark blue-tinted black)

**Issue 3: Inconsistent Text Colors**

- Card description: `text-[#a3a3a3]` (hardcoded)
- Badge secondary: `text-muted-foreground` (token-based)
- Label: `text-muted-foreground` (token-based)
- Footer links: `text-gray-400`, `text-gray-500`, `text-white` (raw Tailwind)

---

## 3. SPACING INCONSISTENCIES BY COMPONENT TYPE

### 3.1 Card Components

**File**: `/src/components/ui/card.tsx` (lines 9-35)

Padding variants defined:

```typescript
padding: {
  none: 'p-0',
  sm: 'p-4',
  default: 'p-6',
  lg: 'p-8',
}
```

**Issues**:

- Cards themselves use these variants properly ✅
- Sub-components hardcode padding:
  - CardHeader: `pb-6` (fixed, no variant)
  - CardFooter: `pt-6` (fixed, no variant)

### 3.2 Container/Layout Components (BEST PRACTICE)

**File**: `/src/components/layout/Container.tsx`

✅ **EXCELLENT DESIGN SYSTEM USAGE** - Use this as model:

```typescript
const sizeClasses = {
  sm: "max-w-2xl",
  md: "max-w-3xl",
  lg: "max-w-6xl",
  xl: "max-w-7xl",
  "2xl": "max-w-[1400px]",
  full: "max-w-full",
};
padding && "px-4 sm:px-6 lg:px-8";
```

Spacing components proper use:

```typescript
// Stack: space-y-2, space-y-4, space-y-6, space-y-8, space-y-12
// Inline: gap-1, gap-2, gap-4, gap-6, gap-8
```

### 3.3 Form Components

**File**: `/src/components/ui/input.tsx` (lines 10-11)

**Issues**:

- Height hardcoded: `h-12` (48px) - Should be token
- Padding hardcoded: `px-4` (16px)
- Border radius: `rounded-xl` (16px) - Inconsistent with cards
- Focus colors hardcoded: `focus:border-blue-500/50`

---

## 4. BORDER RADIUS INCONSISTENCY MATRIX

### Summary of All Radius Values Used

| Value          | Scale Position    | Typical Use       | Count |
| -------------- | ----------------- | ----------------- | ----- |
| `rounded-full` | Not in system     | Buttons, pills    | 15+   |
| `rounded-2xl`  | RADIUS.2xl (32px) | Cards             | 8     |
| `rounded-xl`   | RADIUS.lg (16px)  | Inputs, dropdowns | 20+   |
| `rounded-lg`   | RADIUS.md (12px)  | Dialogs, tabs     | 5     |
| `rounded-3xl`  | Not in system     | Sheet corners     | 6     |
| `rounded-sm`   | Not matching      | Tab triggers      | 2     |

### The Core Problem

Components with similar purpose use DIFFERENT radius:

```
Card:              rounded-2xl (32px)
Input:             rounded-xl  (16px)
Button:            rounded-full
Select trigger:    rounded-full
```

---

## 5. MOTION SYSTEM ANALYSIS

### 5.1 Motion Token Definition (EXCELLENT)

**File**: `/src/config/motion.ts` (1-295 lines)

Comprehensive system with:

- DURATION: instant, fast (150ms), base (250ms), slow (350ms), slower (500ms), slowest (700ms)
- EASING: 8+ easing functions
- SPRING: gentle, bouncy, snappy physics presets
- STAGGER: fast (50ms), base (100ms), slow (150ms)
- DISTANCE: sm (8px) to xxl (48px)
- RECIPES: 20+ pre-configured animation patterns

### 5.2 Motion Token Usage (GOOD)

✅ **Properly using tokens**:

- `/src/components/motion/SlideIn.tsx`
- `/src/components/motion/ProgressRing.tsx`
- `/src/components/motion/MorphIcon.tsx`
- `/src/components/motion/PulseGlow.tsx`
- `/src/components/ui/card.tsx`

⚠️ **Not using tokens**:

- `/src/components/navigation/PlatformNav.tsx`: Uses local `easings`, hardcoded stagger (0.08, 0.1)
- Most animated components use hardcoded values instead of MOTION system

---

## 6. COMPONENT PATTERN INCONSISTENCIES

### 6.1 Competing Card Abstractions

**Problem**: Three different "card" systems with no clear guidance:

1. **UI Card** (`/src/components/ui/card.tsx`):
   - 6 variants, 4 padding sizes, motion-aware

2. **Buffalo Card** (`/src/components/design-system/BuffaloCard.tsx`):
   - 4 variants, 5 padding sizes, wraps UI card

3. **Raw hardcoded cards**:
   - `/src/components/mentor/MentorProjectCard.tsx`
   - `/src/components/workspace/CanvasField.tsx`
   - `/src/components/comments/CommentThread.tsx`

### 6.2 Footer Component

`/src/components/common/AppFooter.tsx` - **ZERO token usage**:

- Uses `text-gray-400`, `text-gray-500`, `text-white`
- Hardcoded padding: `px-4`, `py-12`, `py-16`
- No design system reference

### 6.3 Header Component

`/src/components/common/AppHeader.tsx`:

- Hardcodes padding (py-8), max-width (max-w-6xl)
- Should use Container/Section components

---

## 7. HIGH PRIORITY FILES NEEDING FIXES

### Critical (Design System)

1. **`/src/config/design-system.ts`** - Add missing tokens:
   - RADIUS needs `pill`, clarified `card`, `input`
   - Background needs elevation variants

2. **`/src/config/design-tokens.ts`** - Add missing colors:
   - `#0b0d0f` (elevation background)
   - `#0a0a0a` (lighter black)
   - `#a3a3a3` (should this be in system?)
   - `#111622` (blue-tinted black)

### High Priority (Components)

3. **`/src/components/ui/card.tsx:121`**
   - Replace `text-[#a3a3a3]` with `text-muted-foreground`

4. **`/src/components/common/AppFooter.tsx`**
   - Replace all color names with tokens
   - Use Container component
   - Use consistent padding

5. **`/src/components/ui/input.tsx`**
   - Should use CVA with variants
   - Replace hardcoded h, padding, colors

6. **`/src/components/ui/sheet.tsx`**
   - `bg-[#0b0d0f]/90` appears 3 times
   - Replace with design token

7. **`/src/components/ui/dropdown-menu.tsx`**
   - `bg-[#0b0d0f]/95` hardcoded
   - Replace with token

### Medium Priority (Components)

8. **`/src/components/workspace/CanvasField.tsx`**
   - Multiple inline styles (lines 134-295)
   - Extract to component-level constants
   - Use consistent border/spacing

9. **`/src/components/mentor/MentorProjectCard.tsx`**
   - Hardcoded card styling (line 40)
   - Custom tag styling (line 72) - use Badge component

10. **`/src/components/navigation/PlatformNav.tsx`**
    - Use MOTION tokens instead of local `easings`
    - Replace hardcoded stagger (0.08, 0.1) with STAGGER tokens

---

## 8. AUDIT SUMMARY BY COMPONENT TYPE

### UI Components Status

| Component         | Status        | Main Issue                        |
| ----------------- | ------------- | --------------------------------- |
| button.tsx        | ✅ Good       | Delegates to variants             |
| card.tsx          | ⚠️ Good       | CardDescription hardcoded #a3a3a3 |
| input.tsx         | ❌ Needs Work | Fully hardcoded                   |
| badge.tsx         | ✅ Good       | Proper CVA                        |
| label.tsx         | ✅ Good       | Token-based                       |
| textarea.tsx      | ❌ Needs Work | Hardcoded styles                  |
| dropdown-menu.tsx | ❌ Needs Work | bg-[#0b0d0f] repeated             |
| select.tsx        | ❌ Needs Work | bg-[#0b0d0f] repeated             |
| sheet.tsx         | ❌ Needs Work | Multiple hardcodes                |
| dialog.tsx        | ⚠️ Acceptable | Some hardcoding                   |

### Layout Components Status

| Component     | Status       | Notes                     |
| ------------- | ------------ | ------------------------- |
| Container.tsx | ✅ Excellent | **Use as model**          |
| Stack.tsx     | ✅ Excellent | **Use as model**          |
| Inline.tsx    | ✅ Excellent | **Use as model**          |
| Grid.tsx      | ✅ Excellent | **Use as model**          |
| All layout    | ✅ Excellent | Best patterns in codebase |

### Common Components Status

| Component     | Status   | Issues                  |
| ------------- | -------- | ----------------------- |
| AppFooter.tsx | ❌ Worst | Zero token usage        |
| AppHeader.tsx | ⚠️ Poor  | Hardcoded padding/width |
| UserMenu.tsx  | ⚠️ Poor  | Hardcoded colors        |

### Workspace Components Status

| Component               | Status        | Issues                 |
| ----------------------- | ------------- | ---------------------- |
| BusinessModelCanvas.tsx | ✅ Good       | Uses design tokens     |
| WorkspaceTabs.tsx       | ✅ Good       | Uses layout components |
| CanvasField.tsx         | ❌ Needs Work | Inline styles          |
| ShareDialog.tsx         | ❌ Needs Work | Hardcoded colors       |

### Motion Components Status

| Component        | Status       | Notes              |
| ---------------- | ------------ | ------------------ |
| SlideIn.tsx      | ✅ Excellent | **Best practices** |
| ProgressRing.tsx | ✅ Excellent | **Best practices** |
| MorphIcon.tsx    | ✅ Excellent | **Best practices** |
| PulseGlow.tsx    | ✅ Excellent | **Best practices** |
| AnimatedCard.tsx | ✅ Good      | Proper motion      |

---

## 9. QUICK FIX EXAMPLES

### Example 1: Card Description Color

**File**: `/src/components/ui/card.tsx:121`

```typescript
// CURRENT (WRONG)
className={cn('text-sm text-[#a3a3a3]', className)}

// FIXED
className={cn('text-sm text-muted-foreground', className)}
```

### Example 2: AppFooter Border

**File**: `/src/components/common/AppFooter.tsx:9`

```typescript
// CURRENT (WRONG)
"border-t border-white/5 bg-black/50 backdrop-blur-xl";

// FIXED
"border-t border-border-subtle bg-background-secondary/50 backdrop-blur-xl";
```

### Example 3: Replace Hardcoded Backgrounds

**Multiple files** use `bg-[#0b0d0f]` with varying opacity:

- `/src/components/ui/sheet.tsx` (lines 10, appears 3 times)
- `/src/components/ui/dropdown-menu.tsx:35`
- `/src/components/ui/select.tsx:45`
- `/src/components/workspace/VersionHistory.tsx:50`
- `/src/components/workspace/WorkspaceSidebar.tsx:20`
- `/src/components/navigation/PlatformNav.tsx:26`
- `/src/components/common/UserMenu.tsx`

**Solution**: Add to `design-tokens.ts`:

```typescript
background: {
  primary: '#000000',      // Pure black
  elevation1: '#0a0a0a',   // +10 brightness
  elevation2: '#0b0d0f',   // +11 brightness (most common)
  elevation3: '#111622',   // +17 brightness
}
```

Then replace as:

```typescript
// Old: bg-[#0b0d0f]/90
// New: bg-elevation2/90
// Or create Tailwind class: bg-[#0b0d0f]/[0.9]
```

---

## 10. RECOMMENDATIONS

### Immediate Actions (This Week)

1. **Lock down color tokens**: Add missing hex colors to system
2. **Fix AppFooter**: Most obvious wrong file - zero token usage
3. **Fix input.tsx**: Hardcoded styling
4. **Document**: Which card system to use (UI Card vs Buffalo Card)

### Short-term (This Sprint)

1. **Audit RADIUS**: Create `pill`, clarify `card`, `input` tokens
2. **Fix all sheet/dropdown/select**: Replace hardcoded `bg-[#0b0d0f]` patterns
3. **Fix spacing**: Ensure all components use layout primitives
4. **Update guidelines**: Document token usage patterns

### Medium-term (Next Sprint)

1. **Standardize card usage**: One card system, clear variants
2. **Motion system rollout**: Use MOTION tokens across all animated components
3. **Typography tokens**: More consistent use of TYPOGRAPHY
4. **Create component spec**: Document which tokens to use where

---

## CONCLUSION

**The Good News**: You have excellent design token definitions and architectural patterns (layout components, motion system).

**The Challenge**: These tokens are defined but not consistently used in components. Many components hardcode Tailwind classes and hex colors instead of referencing the system.

**Next Steps**:

1. Add missing tokens to config files
2. Fix the 10-15 components with hardcoded values
3. Establish and document token usage policies
4. Use layout components (`Container`, `Stack`, `Inline`) as your structural foundation

**Best Models to Follow**:

- `/src/components/layout/Container.tsx` (spacing & structure)
- `/src/components/motion/SlideIn.tsx` (motion system)
- `/src/components/workspace/BusinessModelCanvas.tsx` (token usage)
