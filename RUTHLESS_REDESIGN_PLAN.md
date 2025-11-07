# 🔥 RUTHLESS REDESIGN EXECUTION PLAN

**Status**: In Progress
**Started**: Nov 4, 2025
**Goal**: Transform Buffalo Projects from 60/100 to 90/100 launch-ready

---

## ✅ COMPLETED

### 1. Design System Foundation

- ✅ Created `/src/config/design-system.ts` - Comprehensive design tokens
- ✅ Created `/src/styles/globals.v2.css` - Ruthless global styles with proper hierarchy
- ✅ Created `/src/components/workspace/BusinessModelCanvas.v2.tsx` - Complete redesign with priority-based UI

**Key Improvements**:

- 8px spacing grid system (no more random px values)
- Proper typography scale (60px → 16px with clear hierarchy)
- Priority-based field grouping (Critical → High → Medium)
- Collapsible sections to reduce overwhelm
- Progress tracking with visual feedback
- Inline examples and help text

---

## 🚧 IN PROGRESS

### 2. Critical Homepage Fix

**Problem**: Root redirects to `/home` but experience is weak, no compelling value prop

**Solution**:

- Real hero section with 3-second value prop
- Social proof metrics (even if seeded)
- Featured projects section (always show content)
- Clear CTAs: "Start Building (Free)" → `/local`

**Files to Update**:

- `/app/(public)/home/HomeScreen.tsx` - Already decent, needs polish
- `/app/page.tsx` - Currently just redirects, should show actual homepage

---

## 📋 TODO (Priority Order)

### 3. Navigation & IA Cleanup (2 hours)

**Problems**:

- Collections link = 404
- "Explore" should be "Projects"
- Too many nav items for first visit

**Fix**:

```typescript
// NEW NAVIGATION IA
Primary Nav: Projects | Resources | About
User Menu (if auth): My Projects | Profile | Settings
CTA: "Start Building" (primary) | "Sign in" (ghost)

REMOVE: Collections (doesn't exist)
MOVE: "My Projects" to user dropdown
```

**Files**:

- `/src/components/navigation/PlatformNavNext.tsx`
- `/app/(public)/collections/*` - Remove or hide until built

---

### 4. MCP Configuration Cleanup (1 hour)

**Problems**:

- Duplicate MCP configs (`@config.toml`, `docs/MCP_SETUP.md`, `.cursor-mcp-setup.md`)
- Unused Playwright MCP files in `tools/playwright-mcp/`
- No clear "source of truth"

**Fix**:

- Keep `docs/MCP_SETUP.md` as canonical documentation
- Remove `.cursor-mcp-setup.md` (redundant)
- Keep `@config.toml` for actual config
- Clean up `tools/playwright-mcp/` if not actively used

**Files to Remove/Consolidate**:

- `/.cursor-mcp-setup.md` → Delete
- `/tools/playwright-mcp/*` → Audit and possibly remove
- `/@config.toml` → Keep, ensure it's the single source of truth

---

### 5. Workspace Editor Redesign (4 hours)

**Replace old canvas with new version**:

```bash
# Swap the files
mv src/components/workspace/BusinessModelCanvas.tsx src/components/workspace/BusinessModelCanvas.old.tsx
mv src/components/workspace/BusinessModelCanvas.v2.tsx src/components/workspace/BusinessModelCanvas.tsx
```

**Additional Changes**:

- Update `WorkspaceEditor.tsx` to use new spacing system
- Improve header layout (cramped right now)
- Better mobile responsive breakpoints
- Add proper loading skeletons

**Files**:

- `/src/components/workspace/WorkspaceEditor.tsx`
- `/src/components/workspace/BusinessModelCanvas.tsx` (replace with v2)
- `/src/components/workspace/CanvasField.tsx` (improve spacing)

---

### 6. Global Styles Deployment (1 hour)

**Replace old globals with new**:

```bash
# Backup and swap
mv src/styles/globals.css src/styles/globals.old.css
mv src/styles/globals.v2.css src/styles/globals.css
```

**Test thoroughly**:

- All pages render correctly
- No style regressions
- Components use new utility classes
- Responsive breakpoints work

---

### 7. Mobile Experience Overhaul (6 hours)

**Problems**:

- Canvas: 9 cards stacked = endless scroll
- Tabs: Horizontal overflow on mobile
- Touch targets < 44px
- Filters take full screen

**Fixes**:

- Canvas: Single column, priority sections first
- Tabs: Dropdown selector on mobile
- All buttons: min-height: 44px
- Filters: Sheet/drawer on mobile (not full page)

**Files**:

- `/src/components/workspace/*` - Mobile-first approach
- `/app/(public)/projects/PublicProjectsScreen.tsx` - Mobile filters
- `/app/(public)/resources/ResourcesScreen.tsx` - Mobile categories

---

### 8. Loading States & Micro-interactions (3 hours)

**Add across entire app**:

- Skeleton screens for all async content
- Toast notifications for all actions
- Hover states on interactive elements
- Loading spinners for button actions
- Optimistic UI updates

**Pattern**:

```typescript
// Before
<div>{loading ? "Loading..." : content}</div>

// After
<div>{loading ? <Skeleton /> : <FadeIn>{content}</FadeIn>}</div>
```

**Files**:

- Create `/src/components/ui/LoadingStates.tsx` - Reusable patterns
- Update all components with async operations

---

### 9. Empty States Redesign (2 hours)

**Current**: Depressing "No projects yet"
**New**: Inspirational call-to-action

**Pattern**:

```typescript
<EmptyState
  icon={<Users />}
  title="Be the first Buffalo builder"
  description="Start your project today and inspire others"
  action={{
    label: "Start Building →",
    href: "/local",
  }}
/>
```

**Files**:

- `/src/components/common/EmptyState.tsx` - New component
- Update all list views to use it

---

### 10. Accessibility Audit (4 hours)

**Run automated tools**:

```bash
npm run test:e2e -- --grep="accessibility"
npx axe src/components/**/*.tsx
```

**Manual testing**:

- Keyboard navigation (Tab, Enter, Esc)
- Screen reader (VoiceOver/NVDA)
- Color contrast (4.5:1 minimum)
- Focus indicators (2px, visible)
- ARIA labels (all interactive elements)

**Target**: WCAG 2.1 AA compliance

---

## 📊 METRICS TO TRACK

### Before Redesign:

- Time to value: >5 minutes
- Conversion rate: ~4%
- Bounce rate: ~80%
- Mobile usability: 60/100
- Lighthouse performance: 85/100
- Lighthouse accessibility: 75/100

### After Redesign (Target):

- Time to value: <30 seconds
- Conversion rate: 20-25%
- Bounce rate: <50%
- Mobile usability: 90/100
- Lighthouse performance: 95/100
- Lighthouse accessibility: 95/100

---

## 🎯 IMMEDIATE NEXT STEPS (This Session)

1. ✅ Design system created
2. ✅ New canvas component built
3. ✅ Global styles rewritten
4. 🔄 Update navigation IA
5. 🔄 Clean up MCP files
6. ⏳ Swap in new components
7. ⏳ Test on real devices

---

## 💡 KEY DESIGN PRINCIPLES

### 1. Progressive Disclosure

Don't show everything at once. Start with critical fields, reveal more as user progresses.

### 2. Visual Hierarchy

Use size, weight, color, and spacing to guide attention:

- Primary: Large, bold, high contrast
- Secondary: Medium, normal weight
- Tertiary: Small, muted

### 3. Consistent Spacing

Everything on 8px grid:

- Micro: 4px, 8px
- Component: 16px, 24px
- Section: 48px, 64px, 96px

### 4. Mobile-First

Design for 375px width first, scale up:

- Single column by default
- Expand to multi-column at 768px+
- Maximum content width: 1400px

### 5. Accessibility First

- Touch targets: 44px minimum
- Color contrast: 4.5:1 text, 3:1 UI
- Keyboard navigable: All interactive elements
- Screen reader friendly: Semantic HTML + ARIA

---

## 🚀 LAUNCH READINESS CHECKLIST

- [ ] Homepage has compelling value prop
- [ ] Navigation is intuitive (no 404s)
- [ ] Workspace has clear visual hierarchy
- [ ] Mobile experience is smooth
- [ ] Loading states everywhere
- [ ] Empty states are inspirational
- [ ] Accessibility compliance (WCAG 2.1 AA)
- [ ] Performance: Lighthouse >90 all metrics
- [ ] Cross-browser testing (Chrome, Safari, Firefox)
- [ ] User testing: 5+ people, <2 minutes to first value

---

## 📝 NOTES

### What We're NOT Doing (Scope Creep Prevention)

- ❌ Complete rebrand/redesign
- ❌ New features
- ❌ Backend refactoring
- ❌ Perfect pixel polish
- ❌ More complex animations

### What We ARE Doing (Focused Improvements)

- ✅ Fix broken UX flows
- ✅ Improve visual hierarchy
- ✅ Clean spacing/alignment
- ✅ Better mobile experience
- ✅ Accessibility compliance
- ✅ Fast, not fancy

---

**Remember**: Done is better than perfect. Ship 90/100, not 100/100.
