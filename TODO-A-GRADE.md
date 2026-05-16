# A-Grade UI/UX Task List

Stochastic consensus from 10 independent audits. Ordered by priority.

---

## Step 1: Token Seam (Session 1)

Purge shadcn CSS vars (`bg-card`, `border-border`, `bg-muted`, `text-muted-foreground`) → enforce glass system tokens (`bg-glass-fill`, `border-glass-border`, `bg-glass-fill-elevated`, `text-foreground-secondary`).

### Loading Skeletons (High Priority)

- [ ] `app/(authenticated)/dashboard/settings/loading.tsx:4,8,10,12,13` — `bg-muted`, `bg-card`, `border-border`
- [ ] `app/(authenticated)/dashboard/opportunities/loading.tsx:5,6,10,17,19,20,22,23` — same
- [ ] `app/(public)/opportunities/loading.tsx:5,6,10,17,19,20,21,23` — same
- [ ] `app/(public)/b/[handle]/loading.tsx:54,57,58,61,62,65,66,74,75,76,77,83,84` — `bg-muted`, `bg-card`, `border-border`

### Project Page Components (Highest Priority — Public Surface)

- [ ] `app/(public)/b/[handle]/page.tsx:232,245,274,316,319,323,335,342,361,439,443` — `bg-card`, `border-border`, `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/components/ProjectPageIdentity.tsx:83,109,132,142,157,167,177,187,282` — `border-border`, `bg-card`, `bg-secondary`, `bg-input`, `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/components/ProjectPageJourney.tsx:252,270,274,303,319,322,328,331,338,341,374,392,395,401,404,411,414` — 19 hits
- [ ] `app/(public)/b/[handle]/components/GitHubActivity.tsx:70,73` — `bg-card`, `border-border`, `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/components/TopRepos.tsx:89` — `bg-card`, `border-border`
- [ ] `app/(public)/b/[handle]/components/LanguageBar.tsx:47,52,81,96` — `bg-muted`, `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/ActivityHeatmap.tsx:174,183` — `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/ActivityHeatmapWrapper.tsx:10` — `bg-muted`

### Project Page Edit

- [ ] `app/(public)/b/[handle]/edit/EditableProjectPage.tsx:70,83,150,188,211,225,244,254,264,274,281,303,326,327,331,509,512,528,546,549,557,576,583,594` — 24 hits
- [ ] `app/(public)/b/[handle]/edit/EditToolbar.tsx:64,71,76,86` — `bg-card`, `bg-secondary`, `border-border`
- [ ] `app/(public)/b/[handle]/edit/SideDrawer.tsx:112` — `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/edit/SectionEditorDrawer.tsx:48,137,173,192,260` — `text-muted-foreground`

### Project Page Toolbars/Buttons

- [ ] `app/(public)/b/[handle]/OwnerToolbar.tsx:59,64,71,78,85,92,98,99` — `bg-card`, `border-border`, `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/ShareButton.tsx:76,88,94` — `bg-card`, `border-border`, `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/QRButton.tsx:51,113,118,149` — `bg-card`, `border-border`, `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/EvaluatorBanner.tsx:35,37,44` — `bg-card/50`, `border-border`, `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/OwnerOnlyEmptyState.tsx:48,52,53` — `text-muted-foreground`, `border-border`
- [ ] `app/(public)/b/[handle]/PrivacyGate.tsx:49` — `text-muted-foreground`
- [ ] `app/(public)/b/[handle]/[project]/ProjectPage.tsx:116,191,200,210,235,245,277,286,315,344,357,377,387,393,396,410,425,437,452,456,460` — extensive

### UI Primitives (Affects All Surfaces)

- [ ] `src/components/ui-next/Input.tsx:56,70,72,75,76,96,126,178,180,183,184,215` — `bg-background`, `border-border`, `text-muted-foreground`
- [ ] `src/components/ui-next/Card.tsx:35,44,67` — `bg-background`, banned gradient at :67
- [ ] `src/components/ui-next/Drawer.tsx:18,19` — `border-border`, `bg-background`, `bg-muted`
- [ ] `src/components/ui-next/Toaster.tsx:26,27,29,31` — full shadcn set
- [ ] `src/components/ui-next/Row.tsx:83,104,113,193,199,269,276,279,337,341` — `text-muted-foreground`
- [ ] `src/components/ui-next/GlassCard.tsx:156,176,273,305` — `text-muted-foreground`, `bg-muted-foreground`
- [ ] `src/components/ui-next/EmptyState.tsx:37` — `text-muted-foreground`
- [ ] `src/components/ui-next/StatusBadge.tsx:35` — `bg-muted-foreground`
- [ ] `src/components/ui-next/Filter.tsx:48` — `text-primary-foreground`

### Navigation

- [ ] `src/components/unified/PublicNav.tsx:120,145,149,156,216,222,229,245,275,281,288,302,309,317,325,330,336,346,353` — 19 hits
- [ ] `src/components/unified/AdaptiveNav.tsx:138,150,154,169,173,180,192,195,198,204,215,267,269,270,277,283,289,293,296,321,327,357,368,375,383,391,398,405,410,411,419,431,435,442` — 34 hits

### Dashboard Screens

- [ ] `app/(authenticated)/dashboard/components/GitHubImportPicker.tsx:161,164,171,179,180,181,187,190,199,214,215,223,230,246,253,258,269,270,276,283` — 20 hits
- [ ] `app/(authenticated)/dashboard/DashboardScreen.tsx:65,114,132,151` — `text-muted-foreground`
- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:178,201,218,266,419,433,474,501` — `text-muted-foreground`
- [ ] `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx:108,109,898,1170,1188,1301,1363,1389,1484` — `bg-muted-foreground`, `text-muted-foreground`
- [ ] `app/(authenticated)/dashboard/opportunities/OpportunitiesScreen.tsx:147` — `text-muted-foreground`
- [ ] `app/(authenticated)/dashboard/settings/page.tsx:176,206,367,401,1152,1289,1310,1490,1562` — scattered
- [ ] `app/(authenticated)/dashboard/profile/ProfileScreen.tsx:55,69,94` — `text-muted-foreground`

### Style Definitions

- [ ] `src/styles/typography.ts:9,20,52,55,57,58,60,61` — `text-foreground`, `text-muted-foreground` in CVA
- [ ] `src/styles/button-variants.ts:28,35,41,47,48,64,70,71,77` — shadcn vars in button variants
- [ ] `src/components/page-shell.tsx:59` — `text-muted-foreground`

### Auth/Shell

- [ ] `src/components/auth/PasswordStrengthIndicator.tsx:117,148,160` — `bg-muted`, `text-muted-foreground`
- [ ] `src/components/auth/FocusShell.tsx:28,81,130` — `bg-background`, `text-muted-foreground`
- [ ] `src/components/auth/HandleInput.tsx:152,170,202` — `text-muted-foreground`
- [ ] `src/components/status/FullPageLoader.tsx:16` — `text-muted-foreground`
- [ ] `app/layout.tsx:90` — `bg-background`
- [ ] `app/error.tsx:35,51,54,85` — `bg-background`, `text-muted-foreground`
- [ ] `app/not-found.tsx:14,30,33,57` — same
- [ ] `app/(authenticated)/layout.tsx:86,91` — `text-muted-foreground`, `bg-primary`
- [ ] `app/(public)/layout.tsx:8` — `bg-background`
- [ ] `app/(public)/loading.tsx:5,6` — `border-border`, `text-muted-foreground`
- [ ] `app/(public)/error.tsx:21,26` — `text-muted-foreground`

### Token File

- [ ] `src/tokens/semantic/project-page.ts:93,107,108,141,142,144,174` — hardcoded shadcn strings in token definitions

---

## Step 2: Dashboard Mobile (Session 1)

### Sidebar Dock — Add Mobile Hide

- [ ] `src/components/sidebar-dock.tsx:262` — add `hidden md:flex` so dock hides on mobile

### Bare `pl-24` (No Breakpoint) — Fix to `pl-4 sm:pl-8 md:pl-24`

- [ ] `app/(authenticated)/dashboard/projects/ProjectsScreen.tsx:476`
- [ ] `app/(authenticated)/dashboard/projects/new/page.tsx:73`
- [ ] `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx:1295`
- [ ] `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx:1324`
- [ ] `app/(authenticated)/dashboard/components/SoloDashboard.tsx:308`
- [ ] `app/(authenticated)/dashboard/log/LogWorkScreen.tsx:1018`

### `md:pl-24` Present But Base `px-8` Too Wide — Verify/Fix

- [ ] `app/(authenticated)/dashboard/settings/page.tsx:953`
- [ ] `app/(authenticated)/dashboard/opportunities/OpportunitiesScreen.tsx:295`
- [ ] `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx:767,875`
- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:899`
- [ ] `app/(authenticated)/dashboard/profile/ProfileScreen.tsx:280`

### SoloDashboard Grid — Add Mobile Breakpoint

- [ ] `app/(authenticated)/dashboard/components/SoloDashboard.tsx:317` — `grid-cols-[1fr_340px]` → `grid-cols-1 lg:grid-cols-[1fr_340px]`

---

## Step 3: Project Pages — Motion + Copy (Session 2)

### Add Entry Animation

- [ ] `app/(public)/b/[handle]/components/ProjectPageIdentity.tsx` — avatar, name, tags need staggered fade-up
- [ ] `app/(public)/b/[handle]/components/ProjectPageJourney.tsx` — timeline items need per-item stagger (currently single ScrollReveal wrapper)
- [ ] `app/(public)/b/[handle]/components/ProjectGrid.tsx` — cards need scroll-triggered stagger entrance
- [ ] `app/(public)/b/[handle]/components/GitHubActivity.tsx` — add ScrollReveal wrapper
- [ ] `app/(public)/b/[handle]/components/LanguageBar.tsx` — bar segments should animate width on scroll entry
- [ ] `app/(public)/b/[handle]/page.tsx` — add page-level AnimatePresence, wrap sections in ScrollReveal

### Copy Audit

- [ ] `app/(public)/b/[handle]/page.tsx:232,316,335` — section labels are identical style with no hierarchy
- [ ] `app/(public)/b/[handle]/edit/EditableProjectPage.tsx:326` — `text-center` footer is banned pattern

---

## Step 4: Banned Patterns (Session 2)

### HomeScreen — Replace Equal-Padding Grids

- [ ] `app/(public)/home/HomeScreen.tsx:489-518` — `HowItWorks`: 4-card equal grid → editorial timeline or numbered list
- [ ] `app/(public)/home/HomeScreen.tsx:521-600` — `FeaturedBuilders`: 3-card grid + gradient blob → horizontal scroll rail or editorial project layout
- [ ] `app/(public)/home/HomeScreen.tsx:791-792` — render sites for both
- [ ] `app/(public)/home/HomeScreen.tsx:535` — radial gradient blob (banned)

### Card Component — Banned Gradient

- [ ] `src/components/ui-next/Card.tsx:67` — `bg-gradient-to-br from-purple-500/10 via-pink-500/5`

---

## Step 5: Cohort State Audit (Session 3)

### Silent Error Catch — Add Error State

- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:774-777` — `catch {}` silently fails; add `setFetchError(true)` and render error UI
- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:890` — `catch {}` on comment post; add toast on failure

### Add Error State Variable

- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:638-646` — add `const [fetchError, setFetchError] = useState(false)`

### Fix Loading Skeleton to Match Tab Content

- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:916-928` — loading skeleton is 2 generic blocks; needs per-tab skeleton
- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:929-933` — `dataLoading` shows spinner+text; replace with inline skeleton

### Fix `!inCohort` State — Not a Skeleton

- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:921-925` — renders pulse skeleton but should show "Not enrolled" empty state with CTA

### Add Missing Empty States

- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:303-308` — `next === null` collapses entirely; add "No upcoming sessions" state
- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:139-150` — `pod.length === 0` falls through; add empty state
- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:363` — sessions empty state
- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx` — videos/resources empty states

### Avatar Placeholder — Add Initials Fallback

- [ ] `app/(authenticated)/dashboard/cohort/CohortHubScreen.tsx:149` — blank gray circle; add initials or default avatar

### Other Screens — Error States

- [ ] `app/(authenticated)/dashboard/projects/ProjectsScreen.tsx:312,315` — `toast.error` only; add inline error state
- [ ] `app/(authenticated)/dashboard/log/LogWorkScreen.tsx:890-892` — `toast.error` only; add inline error state
- [ ] `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx` — `viewState === "error"` set but not rendered

### Missing Route-Level Files

- [ ] `app/(authenticated)/dashboard/cohort/loading.tsx` — create
- [ ] `app/(authenticated)/dashboard/cohort/error.tsx` — create
- [ ] `app/(authenticated)/dashboard/log/loading.tsx` — create
- [ ] `app/(authenticated)/dashboard/log/error.tsx` — create
- [ ] `app/(authenticated)/dashboard/projects/loading.tsx` — create
- [ ] `app/(authenticated)/dashboard/projects/error.tsx` — create
- [ ] `app/(authenticated)/dashboard/integrations/loading.tsx` — create
- [ ] `app/(authenticated)/dashboard/integrations/error.tsx` — create
- [ ] `app/(authenticated)/dashboard/profile/loading.tsx` — create

### SoloDashboard — Add Loading State

- [ ] `app/(authenticated)/dashboard/components/SoloDashboard.tsx` — no loading state; renders blank if store hasn't resolved

---

## Summary

| Step                    | Items                       | Session |
| ----------------------- | --------------------------- | ------- |
| 1. Token Seam           | ~150 files, ~400 line fixes | 1       |
| 2. Dashboard Mobile     | 12 files                    | 1       |
| 3. Project Pages Motion | 6 components                | 2       |
| 4. Banned Patterns      | 2 functions + 1 gradient    | 2       |
| 5. Cohort State Audit   | 15+ states + 9 route files  | 3       |

**Consensus:** 10/10 agents agreed on all major items. No divergent findings.
