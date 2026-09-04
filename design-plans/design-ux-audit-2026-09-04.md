# Public discovery design and UX audit

Audited September 4, 2026, against the dirty `main` worktree based on `297b97cb`. This is dated audit evidence and recommendations, not adopted product direction or an implementation plan.

The main problem is that the interface gives geography and controls more room than the information needed to choose a useful result. There are also reproducible interaction defects. Fix the defects first; then decide how discovery should divide attention between results and geography.

## Scope and evidence

Inspected the production homepage in the T3 collaborative browser, then the current local Map and Events at 1280×800 and 390×844. Examined the local Jobs search, event inspector, loading and unavailable-map states, empty Saved view, and working-room registration entry. Used independent Playwright Chromium sessions to reproduce interactions after T3 began returning automation errors and timeouts.

Production is visibly behind the local worktree: it exposes “Ask the map,” three layer toggles, and “Start a Project.” The local version exposes persistent search, Saved, Explore, and an exclusive All/Jobs/Events/Places control. Local findings below must not be described as deployed defects without checking production separately.

Product and taste evidence: `COMPANY.md`, `STATE.md`, `context/PRODUCT.md`, `context/TASTE.md`, `DESIGN.md`, `docs/design/README.md`, and `.21st/design.json`. The intended design is an open field with one useful object, compact capable controls, readable information, source authority, and accountless discovery. The public Map family is the primary audited surface; the authenticated workspace, administration, integrations, and independent adapters are outside this audit.

## Reproducible interface defects

| Priority | Problem and user consequence | Evidence | Required correction | Confidence |
| --- | --- | --- | --- | --- |
| P1 | Event details open behind the top navigation. The close control is covered by Explore, preventing the ordinary pointer-based dismissal. | At 1280×800 the inspector begins at y=16; the header occupies y=0–64 at z-index 60. Close occupies y=24.75–69.55 within inspector z-index 32. Hit-testing its center returns Explore. A real Playwright click times out because the header intercepts it. | Let the Map route own inspector geometry and place its top below the actual header at both breakpoints. Remove the competing global placement override. | High: rendered, hit-tested, and source-traced. |
| P2 | “Choose map layers” has no effect. Its handler targets controls that no longer exist. | Runtime `document.querySelectorAll('#map-layer-controls button').length` is 0. The handler queries that selector, but `SegmentedControl` renders radio roots and inputs. | Focus the selected radio through the owned control contract. Verify activation transfers visible focus to the current choice. | High: runtime DOM and exact handler agree. |
| P2 | An empty Saved view in Events gives search advice instead of explaining that there are no saved events. | On `/events`, with no saved items and no query, activating Saved produces “No upcoming events match this search” and “Try a broader phrase or clear the search.” | Give the saved-empty condition precedence and use the existing saved-event message and turn-off-Saved recovery. | High: reproduced in Chromium and traced to branch order. |

Relevant source locations:

- Inspector conflict: `apps/web/src/styles/buffalo-foundation.css:331` and `:376` override the route placement in `apps/web/src/map/PublicMapShell.module.css:2962` and `:3127`. The global selector has greater specificity. Header layering is owned by the same route stylesheet.
- Layers action: `apps/web/src/map/PublicMapShell.tsx:1408`; rendered radio contract: `apps/web/src/components/ui/SegmentedControl.tsx:75`.
- Saved recovery: `apps/web/src/map/PublicMapShell.tsx:1344` and `:1351`. The correct existing saved messages are already defined at `:226`.

![Event inspector underneath the header](audit-2026-09-04-evidence/event-details-desktop.png)

The screenshot also shows a map-unavailable state. The list and inspector remained usable. The cause of map unavailability was not established as a product defect.

## Design and UX judgments

These recommendations need Jacob’s product judgment. Their visible consequences are observed; their effect on conversion or retention is not measured.

### 1. Make search results explain the match

Searching `/jobs?q=software` returned 10 employer records. Moog showed 174 open roles, ACV showed 38, and the accessible total was 271 openings. These are entire employer inventories, not a demonstrated count of matching roles. Search includes the titles of individual openings, but the results remain employer objects and the inspector renders all of their openings.

The person has supplied a more precise intention than the interface returns. They still need to discover which opening caused the employer to appear. This is a search-result contract problem before it is a styling problem.

Recommendation: retain one employer identity and map representation, but show matching job titles and the matching-opening count for a job query. Preserve the full employer inventory as a secondary continuation. Distinguish an employer-name match from an opening-title match instead of implying every listed opening matches.

Owners: `apps/web/src/map/projections.ts:49`, `:140`; `apps/web/src/map/PublicMapShell.tsx:631` and `:952`.

### 2. Give comparison more space on mobile

At 390×844, Events reserves approximately 388px for the results sheet. Its two control rows and group headings leave roughly two event rows visible. The map fills the rest even while loading or unavailable. There is no visible control to expand the list into the available working area.

Recommendation: let the person expand the results and restore the map. Decide whether date-driven Events should initially favor the list while location-driven browsing favors geography. Keep them views of the same records; do not create separate products to solve a layout problem.

Tradeoff: a map-forward default makes the local identity immediate; a list-forward default makes title/date comparison faster. The correct default should be chosen through a real finding task, not the most attractive empty-map screenshot.

Owner: `apps/web/src/map/PublicMapShell.module.css:3014` sets `--mobile-sheet-height: min(46dvh, 29rem)`; `:3098` applies it.

![Events at 390×844](audit-2026-09-04-evidence/events-mobile.png)

### 3. Restore readable decision information

At desktop width the result rail is approximately 304px wide. Titles are 12.8px, secondary text 10.4px, and locations approximately 9.4px. Employer and event titles truncate, and host/location text truncates separately. Icons and save controls retain substantial space while the information explaining the result is compressed.

Recommendation: allow useful titles to wrap and reduce low-value repetition before shrinking text. Tune readable type and rail width together. Keep the 44px save targets; reduce decorative or redundant content instead of sacrificing interaction access.

This does not call for large cards. The existing open list is an appropriate structure. Its allocation of space needs adjustment.

Owners: `apps/web/src/map/PublicMapShell.module.css:1021`, `:1031`, `:2927`, and `:2940`.

### 4. Match the working-room heading to the first step

The section says “Tell us which evening might work,” but the first form asks for email and consent. Availability appears only after requesting a confirmation email. The capability exists; the sequence is obscured by the heading.

Recommendation: lead with the actual first action, such as “Get updates about the planned room,” and explain that optional planning questions follow. Preserve the confirmation and consent boundary.

The page also repeatedly explains what the room is not. The planning uncertainty is necessary, but repeating similar exclusions across the introduction, invitation, form, and FAQ dilutes the concrete offer. Consolidation is an editorial choice, not permission to weaken those facts.

Owners: `apps/web/app/(public)/open-cohort/page.tsx`; `apps/web/app/(public)/_components/CohortInterestForm.tsx:176` and `:319`.

## What to preserve

- Persistent local search and Saved improve the public entry compared with the production homepage observed in this audit.
- Event groups expose dates before opening details.
- Source continuation is explicitly labeled “Continue to host.” The observed event inspector supplies time, venue, and source rather than pretending Buffalo Projects controls registration.
- Discovery works without an account. Saved uses browser-local storage; no new account requirement is justified by these findings.
- The map-unavailable message retains the list, rather than blocking discovery entirely.
- The working-room page states its planned status and email confirmation requirement. No registration, email, or other external submission was made during the audit.

## Priority and acceptance

First repair inspector placement: it prevents an ordinary action and exposes conflicting layout ownership. Prove that opening and closing an event works by pointer and keyboard at desktop and narrow widths, including loading and ready states.

Then repair the layer focus action and Saved recovery. These should not require a redesign or new domain language.

The highest-value subsequent design decision is how a query becomes a useful result: matching jobs, readable evidence, and a mobile layout that supports comparison. Judge an iteration with a concrete task: find a relevant opening or event, explain why it fits, save it, return to it, and reach its source without reconstructing the search. Record completion, wrong turns, and missing information; do not substitute a visual score for that evidence.

## Verification limits

- `pnpm --filter @buffalo/web verify:design-system`: the audit engine’s 7 tests passed; the repository drift check failed on existing uncommitted layout-lab work, reporting 18 hardcoded-color and 11 native-control occurrences. Those prototypes do not establish drift in the audited Map path.
- `21st review` could not run because the `21st` executable was not installed on PATH. No generation workflow was used.
- T3 inspection succeeded initially, then interactions and snapshots intermittently failed or timed out. Independent Chromium reproduced the important defects. Full T3 journey sign-off is therefore incomplete.
- Apparent whole-page blur in some T3 screenshots did not reproduce in independent screenshots and was not supported by computed filters. It is excluded as a product finding.
- No full accessibility conformance claim, authenticated journey review, successful email flow, production deployment verification, or causal retention claim is made.
- This audit changed no product behavior. Temporary Next.js configuration edits introduced by audit-server startup were reverted during cleanup.
