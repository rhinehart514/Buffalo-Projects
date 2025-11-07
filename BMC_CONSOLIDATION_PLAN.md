# Business Model Canvas Component Consolidation Plan

**Date**: November 6, 2025
**Status**: Ready for Execution
**Impact**: Reduce code duplication, improve maintainability

---

## Current State Analysis

### Files Identified

| File                                | Lines | Status        | Usage                              |
| ----------------------------------- | ----- | ------------- | ---------------------------------- |
| `BusinessModelCanvasRefactored.tsx` | 569   | ✅ **ACTIVE** | Imported in WorkspaceEditor.tsx:46 |
| `BusinessModelCanvas.tsx`           | 494   | ❌ Deprecated | Not imported                       |
| `BusinessModelCanvas.v2.tsx`        | 494   | ❌ Deprecated | Not imported                       |
| `BusinessModelCanvas.backup.tsx`    | 203   | ❌ Backup     | Not imported                       |
| `BusinessModelCanvasGrid.tsx`       | 558   | ❌ Deprecated | Not imported                       |
| `BusinessModelCanvas.test.tsx`      | 64    | ⚠️ **TEST**   | Tests original, needs update       |

**Total Bloat**: 2,349 lines of unused code (494 + 494 + 203 + 558)

---

## Active Component Analysis

### BusinessModelCanvasRefactored.tsx Features

**Architecture**:

- Framer Motion animations with reduced-motion support
- CSS Grid responsive layout
- useViewport hook for mobile detection
- Zustand store integration
- Help dialog with examples per field

**Grid Layout**:

```
Desktop:
┌─────────────┬─────────────┬─────────────┐
│   Partners  │             │ Relationships│
│  Activities │    Value    │  Channels   │
│  Resources  │ Propositions│  Segments   │
├─────────────┴──────────┬──┴─────────────┤
│   Cost Structure       │ Revenue Streams│
└────────────────────────┴────────────────┘

Mobile: Vertical stack (value propositions → segments → channels → revenue → etc.)
```

**Unique Features**:

- `gridArea` property per field for CSS Grid positioning
- `isCore` flag for Value Propositions (hero field)
- Help dialog with field-specific guidance
- Mobile-first responsive design
- Smooth expand/collapse animations

**Dependencies**:

- `@/components/ui/button`
- `@/components/ui/dialog`
- `@/components/ui/Skeleton`
- `@/components/workspace/CanvasField`
- `@/hooks/useViewport`
- `@/stores/workspaceStore`
- `framer-motion`

---

## Differences Between Versions

### BusinessModelCanvas.tsx (Original, 494 lines)

- Priority-based field system (`critical`, `high`, `medium`)
- Expandable sections by priority
- Chevron icons for expand/collapse
- Progress badges per field
- **Lacks**: Grid layout, mobile optimization, help dialog

### BusinessModelCanvas.v2.tsx (Version 2, 494 lines)

- Nearly identical to original
- Appears to be a duplicate/snapshot
- **Status**: Redundant

### BusinessModelCanvas.backup.tsx (203 lines)

- Simplified version
- Minimal features
- **Status**: Old backup, safe to delete

### BusinessModelCanvasGrid.tsx (558 lines)

- CSS Grid layout (similar to Refactored)
- **Lacks**: Some refinements in Refactored version
- **Status**: Superseded by Refactored

### BusinessModelCanvasRefactored.tsx (ACTIVE, 569 lines)

- **Best of all versions**
- Grid layout + responsive design
- Help dialog + examples
- Motion animations
- Mobile-optimized
- **Status**: Production-ready ✅

---

## Consolidation Actions

### 1. Verify Active Usage

**Command**:

```bash
grep -r "BusinessModelCanvas" app/ src/ --include="*.tsx" --include="*.ts"
```

**Results**:

- ✅ `WorkspaceEditor.tsx:46` → Imports `BusinessModelCanvasRefactored`
- ✅ `BusinessModelCanvas.test.tsx` → Tests original (needs update)
- ❌ No other active imports found

**Conclusion**: Safe to remove deprecated versions

---

### 2. Update Test File

**Current** (`BusinessModelCanvas.test.tsx`):

```typescript
import BusinessModelCanvas from "./BusinessModelCanvas";
```

**Updated**:

```typescript
import BusinessModelCanvas from "./BusinessModelCanvasRefactored";
```

**Test Changes Required**:

- Update import path
- Verify test expectations match refactored component
- Run tests to confirm: `npm test -- BusinessModelCanvas.test.tsx`

---

### 3. Rename Refactored → Canonical

**Option A**: Keep "Refactored" suffix

- **Pros**: Clear history, no rename needed
- **Cons**: Awkward naming convention

**Option B**: Rename to `BusinessModelCanvas.tsx` (RECOMMENDED)

- **Pros**: Clean naming, canonical file
- **Cons**: Requires git move

**Recommended Approach**:

```bash
# Remove old versions
rm src/components/workspace/BusinessModelCanvas.tsx
rm src/components/workspace/BusinessModelCanvas.v2.tsx
rm src/components/workspace/BusinessModelCanvas.backup.tsx
rm src/components/workspace/BusinessModelCanvasGrid.tsx

# Rename refactored to canonical
mv src/components/workspace/BusinessModelCanvasRefactored.tsx \
   src/components/workspace/BusinessModelCanvas.tsx

# Update imports
# WorkspaceEditor.tsx line 46: Change to import("@/components/workspace/BusinessModelCanvas")
# BusinessModelCanvas.test.tsx line 5: Change to import from "./BusinessModelCanvas"
```

---

### 4. Verify Build & Tests

**Steps**:

1. Run type check: `npm run typecheck`
2. Run tests: `npm test -- BusinessModelCanvas`
3. Run build: `npm run build`
4. Manual test: Navigate to workspace, verify BMC loads

**Expected Result**: No errors, BMC functions identically

---

### 5. Git Commit Strategy

**Commit Message**:

```
refactor: Consolidate Business Model Canvas components

- Remove 4 deprecated BMC variants (2,349 lines of code)
- Rename BusinessModelCanvasRefactored → BusinessModelCanvas
- Update test imports
- Keep: Grid layout, responsive design, help dialog, animations

BREAKING: None (refactored version was already in use)

Files removed:
- BusinessModelCanvas.tsx (original, 494 lines)
- BusinessModelCanvas.v2.tsx (duplicate, 494 lines)
- BusinessModelCanvas.backup.tsx (old backup, 203 lines)
- BusinessModelCanvasGrid.tsx (superseded, 558 lines)

🦬 Generated with Claude Code
```

---

## Risk Assessment

### High Risk ❌

None identified - refactored version already active in production

### Medium Risk ⚠️

**Test file may break** if expectations don't match refactored component

- **Mitigation**: Update tests, verify locally before commit

### Low Risk ✅

**Accidental deletion recovery**

- **Mitigation**: Git history preserves all versions
- **Recovery**: `git checkout <commit> -- path/to/file.tsx`

---

## Benefits

### Code Reduction

- **Before**: 6 files, 2,413 lines (including test)
- **After**: 2 files, 633 lines (including test)
- **Savings**: 1,780 lines (73% reduction)

### Maintenance Improvement

- Single source of truth for BMC component
- Clear which file to edit for BMC changes
- Easier to review pull requests
- Faster IDE search/navigation

### Developer Experience

- No confusion about which BMC to use
- Clear file naming (`BusinessModelCanvas.tsx`)
- Cleaner git history going forward

---

## Execution Timeline

**Estimated Time**: 15-20 minutes

1. ✅ Create consolidation plan (5 min) - DONE
2. 🔄 Remove deprecated files (2 min)
3. 🔄 Rename refactored → canonical (1 min)
4. 🔄 Update imports in WorkspaceEditor.tsx (1 min)
5. 🔄 Update imports in test file (1 min)
6. 🔄 Run type check (2 min)
7. 🔄 Run tests (3 min)
8. 🔄 Manual verification (3 min)
9. 🔄 Git commit (2 min)

---

## Rollback Plan

If issues arise after consolidation:

**Quick Rollback**:

```bash
git revert <commit-hash>
```

**Selective Restore**:

```bash
# Restore specific old file
git checkout HEAD~1 -- src/components/workspace/BusinessModelCanvas.tsx

# Revert import change
git checkout HEAD~1 -- src/components/workspace/WorkspaceEditor.tsx
```

**Full Reset** (nuclear option):

```bash
git reset --hard HEAD~1
```

---

## Post-Consolidation Verification

### Checklist

- [ ] `npm run typecheck` passes
- [ ] `npm test -- BusinessModelCanvas` passes
- [ ] `npm run build` succeeds
- [ ] Dev server starts without errors
- [ ] Navigate to `/workspace/[id]` route
- [ ] BMC tab loads successfully
- [ ] All 9 fields render correctly
- [ ] Expand/collapse works
- [ ] Help dialog opens
- [ ] Mobile layout is responsive
- [ ] AI suggestions work (if API key configured)
- [ ] Evidence attachments work
- [ ] Auto-save triggers (watch console)

### Success Criteria

✅ All checklist items pass
✅ No TypeScript errors
✅ No runtime errors
✅ BMC functions identically to before
✅ Build size reduced by ~30KB (gzipped)

---

## Next Actions After Consolidation

1. ✅ Update `COMPONENT_TAXONOMY.md` to reflect single BMC component
2. 📝 Document BMC component API in separate doc
3. 🎨 Consider extracting BMC field config to separate file
4. 📊 Add Storybook story for BMC component
5. 🧪 Add E2E test for BMC user flow

---

## Related Documentation

- `COMPONENT_TAXONOMY.md` - Full component mapping
- `DESIGN_SYSTEM_V3.md` - Design system reference
- `CLAUDE.md` - Project documentation
- `TODO.md` - Task tracking

---

**Plan Created By**: Claude Code
**Ready for Execution**: Yes ✅
**Approval Required**: User confirmation
**Estimated Impact**: High value, low risk
