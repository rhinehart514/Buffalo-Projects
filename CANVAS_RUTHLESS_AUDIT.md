# Business Model Canvas - Ruthless Audit

**Date**: November 6, 2025
**Component**: `BusinessModelCanvasGrid.tsx` + `CanvasField.tsx`
**Status**: 🔴 **NEEDS MAJOR REFACTOR**

---

## 🎯 Executive Summary

The Business Model Canvas implementation is **functionally complete but architecturally problematic**. While it works, it has significant performance, UX, and maintainability issues that will cause problems at scale.

**Severity**: High
**Recommended Action**: Major refactor with incremental rollout
**Estimated Effort**: 2-3 days

---

## 🔴 CRITICAL ISSUES

### 1. **Modal Expansion Pattern is Broken**

**File**: `BusinessModelCanvasGrid.tsx:217-229`

```typescript
style={{
  gridArea: field.gridArea,
  ...((!isMobile && isExpanded) && {
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    width: '90vw',
    maxWidth: '800px',
    height: 'auto',
    maxHeight: '90vh',
    zIndex: 50,
  })
}}
```

**Problems**:

- Inline styles override grid positioning = layout thrash
- `position: fixed` with `transform` causes blurry text on some screens
- Z-index layering conflicts with navigation (nav is z-50)
- Backdrop (`z-40`) doesn't cover navigation properly
- Framer Motion `layout` prop fights with inline style changes

**Impact**: Janky animations, layout jumps, poor UX on expansion

---

### 2. **Duplicate Mobile Detection**

**Files**:

- `BusinessModelCanvasGrid.tsx:364-377` (main component)
- `BMCBlock.tsx:180-187` (every block instance)

```typescript
// This runs in EVERY block AND the parent
useEffect(() => {
  const checkMobile = () => {
    setIsMobile(window.innerWidth < 1024);
  };
  checkMobile();
  window.addEventListener("resize", checkMobile);
  return () => window.removeEventListener("resize", checkMobile);
}, []);
```

**Problems**:

- 10 resize listeners (9 blocks + 1 parent) firing on every resize
- Each block re-renders on viewport change
- Parent already has this logic - blocks don't need it
- Magic number `1024` hardcoded everywhere

**Impact**: Performance degradation, unnecessary re-renders, memory leaks

---

### 3. **Grid Layout is Not Semantic**

**File**: `BusinessModelCanvasGrid.tsx:499-510`

```typescript
style={{
  gridTemplateAreas: `
    "partners activities value relationships segments"
    "partners resources value channels segments"
    "costs costs costs revenue revenue"
  `,
  gridTemplateColumns: "repeat(5, 1fr)",
  gridTemplateRows: "minmax(240px, 1fr) minmax(240px, 1fr) minmax(240px, auto)",
  minHeight: "700px",
}}
```

**Problems**:

- Inline styles instead of Tailwind classes = not themeable
- Magic numbers (`700px`, `240px`) not in design system
- No responsive breakpoints between mobile stack and full grid
- `minmax(240px, 1fr)` means blocks can be enormous on large screens

**Impact**: Inconsistent with design system, hard to maintain, poor tablet experience

---

### 4. **No Intermediate Layouts**

**File**: `BusinessModelCanvasGrid.tsx:474-532`

```typescript
{isMobile ? (
  // Vertical stack
) : (
  // 5-column grid
)}
```

**Problems**:

- Binary mobile/desktop split with breakpoint at `1024px`
- No tablet layout (768-1024px is treated as desktop = broken)
- 5-column grid at 768px is unreadable
- Mobile = all 9 blocks in vertical list = overwhelming

**Impact**: Poor UX on tablets, no progressive disclosure

---

### 5. **State Management Anti-Pattern**

**File**: `BusinessModelCanvasGrid.tsx:363, 412-422`

```typescript
const [showExamples, setShowExamples] = useState<Set<CanvasBlockId>>(new Set());

const toggleExamples = useCallback((fieldId: CanvasBlockId) => {
  setShowExamples((prev) => {
    const next = new Set(prev);
    if (next.has(fieldId)) {
      next.delete(fieldId);
    } else {
      next.add(fieldId);
    }
    return next;
  });
}, []);
```

**Problems**:

- Using `Set` in state causes React to always see new reference
- `useCallback` doesn't prevent re-renders because Set is mutable
- Every BMCBlock re-renders when ANY examples toggle
- Should use `Record<CanvasBlockId, boolean>` for O(1) lookups

**Impact**: Unnecessary re-renders across all 9 blocks

---

## 🟡 MAJOR ISSUES

### 6. **AI Feature Lacks Error Boundaries**

**File**: `CanvasField.tsx:77-113`

```typescript
const askForHelp = async () => {
  // No try-catch in caller
  // No fallback UI
  // No rate limiting
  // No loading state for entire canvas
};
```

**Problems**:

- API failures silently break component
- No rate limiting = users can spam Gemini API = cost explosion
- No visual feedback while AI is thinking beyond button spinner
- Suggestions don't have unique keys = React warnings

**Impact**: Unpredictable behavior, potential cost issues, poor UX

---

### 7. **Evidence Linking is Broken**

**File**: `CanvasField.tsx:63-70`

```typescript
const linkedDocuments = useMemo<ProjectDocument[]>(() => {
  return documents.filter((document) =>
    document.linkedFields?.includes(blockId),
  );
}, [blockId, documents]);
```

**Problems**:

- `linkedFields` is optional so this can fail silently
- No UI to actually link evidence (dialog exists but where's the button?)
- Document upload happens in separate tab = disconnected UX
- No visual indicator of which blocks have evidence

**Impact**: Confusing UX, users don't know this feature exists

---

### 8. **Completion CTA Appears Too Early**

**File**: `BusinessModelCanvasGrid.tsx:536-553`

```typescript
{percentComplete >= 66 && (
  <motion.div>
    <h3>Looking good! You&apos;re {percentComplete}% done</h3>
    <Button>Ready to publish →</Button>
  </motion.div>
)}
```

**Problems**:

- Shows at 66% (6/9 blocks) = premature
- Button doesn't navigate anywhere
- "Ready to publish" is misleading - there's a whole publish flow
- Should show at 100% with actual publish action

**Impact**: User confusion, broken expectations

---

### 9. **No Keyboard Navigation**

**File**: `BMCBlock.tsx:257-270`

```typescript
<button
  type="button"
  onClick={() => setIsExpanded(!isExpanded)}
  // No onKeyDown handler
  // No focus trap when expanded
  // No Escape key to close
>
```

**Problems**:

- Can't tab through blocks efficiently
- No keyboard shortcuts (Escape to close, Enter to expand)
- Expanded modal doesn't trap focus
- No way to navigate between blocks with keyboard

**Impact**: Accessibility fail, power users frustrated

---

## 🟢 MINOR ISSUES

### 10. **Inconsistent Design Tokens**

- Border colors mix `border-white/10` and `border-white/[0.02]`
- Some use `bg-white/5`, others `bg-white/[0.02]`
- Not using design system spacing (`space-y-3` vs `gap-4`)

### 11. **Magic Numbers Everywhere**

- `minHeight: "700px"`
- `min-h-[240px]`
- `maxWidth: '800px'`
- `lg breakpoint at 1024`
- Should use design tokens

### 12. **Poor Loading States**

- Skeleton doesn't match actual grid layout
- No per-block loading (AI suggestions)
- No optimistic updates

### 13. **Title Inconsistencies**

- Header says "The 9-Box Canvas"
- Elsewhere says "Business Model Canvas"
- Pick one

---

## 📊 Performance Metrics (Estimated)

| Metric                | Current      | Target     | Status |
| --------------------- | ------------ | ---------- | ------ |
| Initial Render        | ~200ms       | <100ms     | 🔴     |
| Expand Animation      | ~300ms       | <150ms     | 🔴     |
| Resize Performance    | 10 listeners | 1 listener | 🔴     |
| Re-renders per change | 9+ blocks    | 1 block    | 🔴     |
| Keyboard Nav          | ❌           | ✅         | 🔴     |
| Mobile UX             | 📱 Poor      | 📱 Good    | 🟡     |

---

## 🎨 UX/UI Issues

### Visual Hierarchy

- ❌ Value Propositions (center) should be MUCH larger
- ❌ All blocks same size = doesn't show importance
- ❌ Core block highlighting is too subtle (just slightly different border)

### Interaction Patterns

- ❌ Click-to-expand is non-obvious (no visual affordance)
- ❌ Collapsed preview text truncates awkwardly
- ❌ Expanded modal feels disconnected from grid position
- ❌ No "close" button in header when expanded

### Mobile Experience

- ❌ All 9 blocks in vertical list = no overview
- ❌ No way to see overall canvas structure
- ❌ Should use accordion or tabs for sections

---

## 🔧 RECOMMENDED REFACTOR

### Phase 1: Quick Wins (1 day)

1. ✅ Remove duplicate mobile detection
2. ✅ Fix Set state anti-pattern → Record
3. ✅ Add keyboard navigation (Escape, Enter)
4. ✅ Fix completion CTA threshold (66% → 100%)
5. ✅ Consolidate border/spacing tokens

### Phase 2: Layout Overhaul (1 day)

1. ✅ Convert inline styles to Tailwind classes
2. ✅ Add tablet breakpoint with 3-column grid
3. ✅ Create proper modal component (Portal-based)
4. ✅ Fix z-index layering (nav: 50, modal: 60, backdrop: 55)
5. ✅ Implement focus trap

### Phase 3: Mobile Redesign (1 day)

1. ✅ Create sections (Critical, Supporting, Revenue/Cost)
2. ✅ Add visual overview/map component
3. ✅ Progressive disclosure pattern
4. ✅ Swipe gestures for navigation

### Phase 4: Polish

1. ⏳ Add evidence UI
2. ⏳ Rate limit AI calls
3. ⏳ Better loading states
4. ⏳ Accessibility audit

---

## 💡 SPECIFIC RECOMMENDATIONS

### 1. Use Radix Dialog for Expansions

```typescript
// Instead of inline fixed positioning
<Dialog open={isExpanded} onOpenChange={setIsExpanded}>
  <DialogContent className="max-w-3xl">
    {/* Content */}
  </DialogContent>
</Dialog>
```

### 2. Create Responsive Grid System

```typescript
// Grid that adapts properly
<div className="grid gap-4
  grid-cols-1 md:grid-cols-3 lg:grid-cols-5
  md:grid-rows-[repeat(3,minmax(200px,1fr))]
  lg:grid-areas-[bmc-layout]"
>
```

### 3. Single Viewport Hook

```typescript
// In a custom hook
export function useViewport() {
  const [breakpoint, setBreakpoint] = useState<"mobile" | "tablet" | "desktop">(
    "desktop",
  );

  useEffect(() => {
    const observer = new ResizeObserver(/* ... */);
    // One observer for entire app
  }, []);

  return breakpoint;
}
```

### 4. Optimized State

```typescript
// Instead of Set
const [showExamples, setShowExamples] = useState<
  Record<CanvasBlockId, boolean>
>({});

// O(1) lookups, immutable updates
const toggle = (id: CanvasBlockId) => {
  setShowExamples((prev) => ({ ...prev, [id]: !prev[id] }));
};
```

---

## 🎯 Success Criteria

After refactor, the canvas should:

- ✅ Render in <100ms
- ✅ Smooth 60fps animations
- ✅ Full keyboard navigation
- ✅ Proper tablet layout
- ✅ Better mobile UX
- ✅ Semantic HTML (grid-template-areas via CSS)
- ✅ Consistent design tokens

---

## 📝 Notes

This audit is harsh but fair. The current implementation **works** and shows good product thinking. The problems are **technical debt** that will compound as the app scales. Refactoring now will save significant pain later.

The spatial grid layout is a **great** idea - just needs better execution. Don't throw it away, improve it.

**Priority**: Start with Phase 1 quick wins, then tackle layout. Mobile can wait if needed.
