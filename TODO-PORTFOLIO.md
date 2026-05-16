# Builder Portfolio TODO

Generated via 10-agent stochastic consensus analysis. Focus: project page, dashboard, projects, milestones, work entries, vouches, integrations.

---

## P0 — Broken / Blocking

### Milestone update doesn't persist (10/10 agents)

`updateMilestone` only sets local state, never calls API. Edits lost on reload.

- [x] Wire `updateMilestone` to `PATCH /api/builder/me/milestones/[id]`
- **File:** `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx:991-994`

### `project-thinking` section is hardcoded null (10/10 agents)

Registered in `PROJECT_PAGE_SECTIONS` and section labels but renders nothing. Dead code in section ordering.

- [x] Either implement the section or remove from registry
- **Files:** `app/(public)/b/[handle]/page.tsx:228`, `src/constants/projectPageSections.ts`, `app/(public)/b/[handle]/edit/EditableProjectPage.tsx:459`

### URL Monitor "Start monitoring" is a stub (7/10 agents)

Button shows toast but never saves `projectUrl` to builder record.

- [x] Call `PUT /api/builder` with `{ projectUrl }` on submit
- **File:** `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx:931-943`

### Milestone POST doesn't include projectId (6/10 agents)

Milestones created from project detail aren't linked to the project. Won't appear in project-filtered views.

- [x] Pass `projectId` in POST body to `/api/builder/milestones`
- **File:** `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx:968-975`

### Project archive/delete are toast-only stubs (5/10 agents)

`handleArchive` and `handleDelete` show toasts but make no API calls.

- [x] Wire archive to `PATCH /api/builder/projects/[id]` with `{ privacy: "private" }`
- [x] Wire delete to `DELETE /api/builder/projects/[id]` with confirmation modal
- **File:** `app/(authenticated)/dashboard/projects/ProjectsScreen.tsx:336-350`

### Notification preference toggles don't persist (5/10 agents)

`weeklyDigest` and `notificationEmails` state changes show toast but never write to backend.

- [x] Call `/api/builder/me/notifications` or `PUT /api/builder` on toggle
- **File:** `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx:965-993`

---

## P1 — Incomplete Core Feature

### Square/Instagram/Substack/GBP missing from Integrations UI (10/10 agents)

OAuth routes and cron syncs exist but IntegrationsScreen only shows GitHub, URL Monitor, Resend, Badge.

- [x] Add connect row + drawer for Square (`/api/oauth/square/start`)
- [x] Add connect row + drawer for Instagram (`/api/oauth/instagram/start`)
- [x] Add connect row + drawer for Substack (`/api/evidence/substack/connect`)
- [x] Add connect row + drawer for Google Business Profile
- **File:** `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx`
- **Existing APIs:** `app/api/oauth/square/`, `app/api/oauth/instagram/`, `app/api/evidence/substack/connect/`, `app/api/cron/instagram-sync/`, `app/api/cron/substack-sync/`

### Cover image upload missing (9/10 agents)

`Project.coverImageUrl` field exists and renders in cards, but no upload UI in create or edit flows.

- [x] Add image upload control to project detail screen
- [x] Add image upload control to new project form
- **Files:** `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx`, `app/(authenticated)/dashboard/projects/new/page.tsx`

### Milestone publish/unpublish UI missing (9/10 agents)

API routes exist but dashboard has no toggle. Builders can't promote drafts to project page.

- [x] Add publish toggle to milestone cards in ProjectDetailScreen
- [x] Filter unpublished milestones from public project page
- **Files:** `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx`
- **APIs:** `app/api/builder/me/milestones/[id]/publish/route.ts`, `app/api/builder/me/milestones/[id]/unpublish/route.ts`

### Project privacy toggle missing (9/10 agents)

`Project.privacy` field exists (`public`/`link`/`private`) and filters project page display, but no UI to set it.

- [x] Add privacy selector to ProjectDetailScreen sidebar
- **File:** `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx`

### Vouch request not project-scoped (8/10 agents)

`Vouch.projectId` field exists but vouch token creation is builder-level only. No way to generate project-specific vouch links.

- [x] Add `projectId` param to `/api/builder/me/vouch-tokens`
- [x] Pass `projectId` when generating vouch link from project detail
- [x] Display project name on vouch form when scoped
- **Files:** `app/api/builder/me/vouch-tokens/route.ts`, `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx:1248-1270`

### Vouches on project page use unstyled markup (7/10 agents)

Vouch section renders with generic `border-border bg-card` classes, not the glass design system used elsewhere.

- [x] Apply glass card treatment to vouch display
- [x] Show structured fields (`contribution`, `outcome`, `relationship`) not just raw text
- **File:** `app/(public)/b/[handle]/page.tsx:231-250`

### Project delete UI missing (6/10 agents)

`DELETE /api/builder/projects/[projectId]` works but ProjectDetailScreen has no delete button.

- [x] Add delete button with confirmation modal
- **Files:** `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx`, `app/api/builder/projects/[projectId]/route.ts:166`

### Evidence bindings UI partial (5/10 agents)

Only `customUrls` (tags) editable. `githubRepo`, `squareCatalogCategory`, `instagramHandle`, `substackUrl` fields have no UI.

- [x] Add input fields for all evidence binding types in project edit
- **Files:** `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx:1077-1140`, `src/types/accelerator.ts:101-107`

### GitHub auto-log toggle is local state only (4/10 agents)

`autoLog` state never persists to builder record.

- [x] Add `githubAutoLog` field to Builder type
- [x] Persist toggle state via `PUT /api/builder`
- **File:** `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx:265,809`

### Legacy milestone API used in project detail (3/10 agents)

Fetches from `/api/builder/milestones` (legacy `WeeklyMilestone`) not new `milestoneService`.

- [x] Migrate to `/api/builder/me/milestones` with `projectId` filter
- **File:** `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx:880`

---

## P2 — Enhancement

### Work entry delete missing (4/10 agents)

API route exists but no delete affordance in LogWorkScreen.

- [x] Add delete action to `PastEntryRow` component
- **Files:** `app/(authenticated)/dashboard/log/LogWorkScreen.tsx`, `app/api/builder/work-entries/[entryId]/route.ts`

### Webhook health panel always "no activity" (4/10 agents)

GitHub drawer shows hardcoded empty state regardless of real webhook history.

- [x] Fetch and display actual webhook delivery status
- **File:** `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx:776-797`

### `isImpactBuilder` hardcoded false (2/10 agents)

Should derive from `builder.evidenceTrack === "impact"`.

- [x] Replace hardcoded `false` with actual builder check
- **File:** `app/(authenticated)/dashboard/projects/[projectId]/ProjectDetailScreen.tsx:863`

### Metrics section hidden when projects exist (2/10 agents)

Logic: `metricLabel && metricValue && visibleProjects.length === 0` — metrics suppressed once builder adds any project.

- [x] Review display logic; likely should show both
- **File:** `app/(public)/b/[handle]/page.tsx:280`

### Project page shows draft milestones (2/10 agents)

No `publishedAt` filter on public page query. Draft milestones visible to all visitors.

- [x] Filter to only `publishedAt !== null` on project page
- **File:** `src/services/milestoneService.ts:133`, `app/(public)/b/[handle]/page.tsx:148`

### Vouches only show `v.text` (2/10 agents)

Ignores structured `contribution`, `outcome`, `relationship` fields that the submit form collects.

- [x] Display all structured vouch fields on project page
- **File:** `app/(public)/b/[handle]/page.tsx:231-250`

### URL Monitor shows hardcoded stats (2/10 agents)

"Last check: success / 7d uptime: 99.8%" is fake data.

- [x] Fetch real data from `urlHealthService` or remove display
- **File:** `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx:836-853`

### Edit mode projects preview shows single URL (1/10 agents)

EditableProjectPage renders `builder.projectUrl` link instead of actual ProjectGrid preview.

- [x] Render real project cards in edit mode preview
- **File:** `app/(public)/b/[handle]/edit/EditableProjectPage.tsx:630-653`

### Data export is a stub (1/10 agents)

"Export" button toasts "Check your email" with no backend.

- [x] Wire to actual export endpoint or remove button
- **File:** `app/(authenticated)/dashboard/settings/page.tsx:1373`

---

## Summary

| Priority | Count | Status                           |
| -------- | ----- | -------------------------------- |
| P0       | 6     | Blocking — fix before launch     |
| P1       | 10    | Core gaps — complete the surface |
| P2       | 10    | Polish — nice to have            |

**Next step:** Start with P0s (milestone persistence, project-thinking cleanup, stubs).
