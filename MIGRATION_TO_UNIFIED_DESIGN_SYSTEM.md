# Migration to Unified Design System

## Status: IN PROGRESS ⚠️

**Started**: November 6, 2025
**Unified Components Created**: ✅ Complete
**Files to Migrate**: 43 component files

---

## What's Been Done ✅

### 1. Created Unified Components

Location: `/src/components/ui-next/`

- **Button.tsx** - YC/SF clean styling + OpenAI magnetic hover + spring physics
- **Card.tsx** - Minimal borders + glass overlay + smooth animations
- **Input.tsx & Textarea** - 15px text + clean borders + animated focus rings
- **Badge.tsx & Dot** - Simple pills + bounce entrance animations
- **index.ts** - Central exports

### 2. Created Animation Library

Location: `/src/lib/animations.ts`

Complete animation system with:

- Spring physics presets (butter, bounce, gentle)
- Custom easing curves (butter, smooth, snappy)
- Reusable variants (fadeIn, slideUp, staggerContainer)
- Transition presets (quick, smooth, butter)

### 3. Created Demo Pages

- `/unified-demo` - Comprehensive showcase ✅
- `/design-system` - YC/SF examples ✅
- `/openai-demo` - OpenAI polish examples ✅

### 4. Started Component Migration

- ✅ `PlatformNavNext.tsx` - Updated to use `Button` from `ui-next`
- ✅ `app/page.tsx` (Homepage) - Updated buttons and removed `asChild`

---

## What Needs to Be Done 🚧

### Phase 1: Core Components (High Priority)

**43 files need Button import updates:**

#### Workspace Components (11 files)

1. `src/components/workspace/BusinessModelCanvas.tsx`
2. `src/components/workspace/BusinessModelCanvasGrid.tsx`
3. `src/components/workspace/BusinessModelCanvas.v2.tsx`
4. `src/components/workspace/WorkspaceEditor.tsx`
5. `src/components/workspace/WorkspaceSidebar.tsx`
6. `src/components/workspace/WorkspaceTabs.tsx`
7. `src/components/workspace/WorkspaceOverview.tsx`
8. `src/components/workspace/VersionHistory.tsx`
9. `src/components/workspace/WorkspaceSharePanel.tsx`
10. `src/components/workspace/DocumentManager.tsx`
11. `src/components/workspace/ProjectJournal.tsx`

#### Public Pages (7 files)

1. `app/(public)/projects/PublicProjectsScreen.tsx`
2. `app/(public)/resources/ResourcesScreen.tsx`
3. `app/(public)/p/[slug]/PublicProjectDetailScreen.tsx`
4. `app/(public)/collections/page.tsx`
5. `app/(public)/home/HomeScreen.tsx`
6. `app/(public)/support/page.tsx`
7. `app/(public)/about/page.tsx`

#### Auth Pages (2 files)

1. `app/(auth)/signin/screen.tsx`
2. `app/(auth)/signup/screen.tsx`

#### Studio Pages (5 files)

1. `app/(studio)/local/LocalWorkspaceScreen.tsx`
2. `app/(studio)/mentor/MentorPageClient.tsx`
3. `app/(studio)/profile/page.tsx`
4. `app/(studio)/studio/screen.tsx`
5. `app/(studio)/studio/new/screen.tsx`

#### Comment & Notification Components (3 files)

1. `src/components/comments/CommentInput.tsx`
2. `src/components/comments/CommentItem.tsx`
3. `src/components/notifications/NotificationDropdown.tsx`

#### Mentor Platform (2 files)

1. `src/components/mentor/FilterPanel.tsx`
2. `src/components/mentor/MentorProjectCard.tsx`

#### Misc Components (6 files)

1. `src/components/common/ConsentBanner.tsx`
2. `src/components/status/ErrorState.tsx`
3. `app/(studio)/groups/page.tsx`
4. `app/(studio)/groups/[id]/digest/page.tsx`
5. `app/project/[id]/review/page.tsx`
6. `src/components/common/AppFooter.tsx`

---

## Migration Steps

### Step 1: Update Import Statement

**From:**

```typescript
import { Button } from "@/components/ui/button";
```

**To:**

```typescript
import { Button } from "@/components/ui-next";
```

### Step 2: Remove `asChild` Pattern

**From:**

```typescript
<Button asChild variant="primary">
  <Link href="/somewhere">Click Me</Link>
</Button>
```

**To:**

```typescript
<Link href="/somewhere">
  <Button variant="primary">Click Me</Button>
</Link>
```

### Step 3: Update Variant Names (if needed)

**Old variants:**

- `default`, `outline`, `ghost`, `link`

**New unified variants:**

- `primary` (was `default`)
- `secondary` (was `outline`)
- `ghost` (same)
- `danger` (new)

### Step 4: Check Size Props

**Sizes remain the same:**

- `sm` - 32px height, 12px text
- `md` - 36px height, 14px text (default)
- `lg` - 40px height, 15px text

### Step 5: Add Icons (if needed)

**New API supports `leftIcon` and `rightIcon`:**

```typescript
<Button
  leftIcon={<Star className="h-4 w-4" />}
  rightIcon={<ArrowRight className="h-4 w-4" />}
>
  Get Started
</Button>
```

---

## Testing Checklist

After migrating each file:

- [ ] TypeScript compiles without errors
- [ ] Component renders correctly
- [ ] Hover states work (magnetic hover)
- [ ] Click interactions feel smooth (spring physics)
- [ ] Loading states display properly
- [ ] Disabled states are visually correct
- [ ] Keyboard navigation works
- [ ] Focus rings appear correctly
- [ ] Mobile responsive (test on small screens)
- [ ] Reduced motion respects user preferences

---

## Known Issues & Solutions

### Issue 1: `asChild` Not Supported

**Problem**: Old Button API used `asChild` with Radix Slot
**Solution**: Wrap Button in Link instead

**Before:**

```typescript
<Button asChild><Link href="/path">Text</Link></Button>
```

**After:**

```typescript
<Link href="/path"><Button>Text</Button></Link>
```

### Issue 2: Different Variant Names

**Problem**: `default` and `outline` variants renamed
**Solution**: Update variant prop

**Mapping:**

- `default` → `primary`
- `outline` → `secondary`
- `ghost` → `ghost` (unchanged)
- `link` → Remove (use Link component directly)

### Issue 3: Custom Classes May Need Adjustment

**Problem**: Internal structure changed slightly
**Solution**: Test custom className overrides

**Check for:**

- Custom padding (may conflict with size presets)
- Custom colors (may override variant styles)
- Custom hover states (may conflict with magnetic hover)

---

## Performance Improvements

The unified design system provides:

✅ **GPU-Accelerated Animations** - Only transform/opacity
✅ **Spring Physics** - Natural, organic motion
✅ **Reduced Motion Support** - Built-in accessibility
✅ **Viewport-Aware** - Animations only when visible
✅ **60fps Target** - Smooth on all devices

---

## Next Steps

### Immediate (This Session)

1. ✅ Create unified components
2. ✅ Create animation library
3. ✅ Create demo pages
4. ✅ Update navigation
5. ✅ Update homepage
6. 🚧 Document migration strategy (THIS FILE)

### Short Term (Next Session)

1. Migrate workspace components (11 files)
2. Migrate public pages (7 files)
3. Migrate auth pages (2 files)
4. Run full test suite
5. Fix any TypeScript errors

### Medium Term

1. Migrate remaining studio pages
2. Migrate comment/notification components
3. Migrate mentor platform
4. Update Storybook (if exists)
5. Update component documentation

### Long Term

1. Deprecate old `/src/components/ui/` components
2. Remove unused animation libraries
3. Consolidate design tokens
4. Create Figma design file
5. Record video tutorials

---

## Rollback Plan

If issues arise during migration:

1. **Revert Single File**:

   ```bash
   git checkout HEAD -- path/to/file.tsx
   ```

2. **Revert All Migrations**:

   ```bash
   git checkout HEAD -- "app/**/*.tsx" "src/components/**/*.tsx"
   ```

3. **Keep Both Systems** (temporary):
   - Old components stay in `/src/components/ui/`
   - New components in `/src/components/ui-next/`
   - Migrate incrementally, test thoroughly

---

## Success Criteria

Migration is complete when:

- [ ] All 43 files import from `ui-next`
- [ ] TypeScript compiles with zero errors
- [ ] All E2E tests pass
- [ ] Lighthouse performance >= 90
- [ ] Visual regression tests pass
- [ ] No console errors in browser
- [ ] Animations run at 60fps
- [ ] Mobile experience is smooth
- [ ] Accessibility audit passes (WCAG 2.1 AA)
- [ ] User testing shows improved UX

---

## Questions & Decisions

### Q1: What about Card, Input, Badge components?

**A**: Same process - update imports, check API differences, test thoroughly

### Q2: Should we keep old components?

**A**: Yes, temporarily. Deprecate after successful migration and testing.

### Q3: What about tests?

**A**: Update test imports after component migration. Add new tests for animations.

### Q4: Performance impact?

**A**: Positive - GPU-accelerated animations, spring physics is optimized, reduced bundle size (eventually).

### Q5: Breaking changes?

**A**: Minimal - mostly import path changes and `asChild` removal. Variants stay similar.

---

## Resources

- **Unified Components**: `/src/components/ui-next/`
- **Animation Library**: `/src/lib/animations.ts`
- **Demo Pages**: `/unified-demo`, `/design-system`, `/openai-demo`
- **Documentation**: `UNIFIED_DESIGN_SYSTEM_COMPLETE.md`
- **YC/SF Guide**: `YC_SF_DESIGN_SYSTEM.md`
- **OpenAI Guide**: `OPENAI_COMPONENTS_COMPLETE.md`

---

**Last Updated**: November 6, 2025
**Status**: Ready for systematic migration
**Next Action**: Begin migrating workspace components
