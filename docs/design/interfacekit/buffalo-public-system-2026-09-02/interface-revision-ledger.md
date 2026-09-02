# Buffalo Projects interface revision ledger

Date: September 2, 2026  
Status: Interface direction, not implementation proof  
Mode: Brownfield concept work grounded in the current Buffalo Projects repository

## Design thesis

Buffalo Projects should feel like one public field of source-backed local information. The Map is the front door. Jobs, Events, Organizations, and later public Projects are different views of the same intelligence, not separate marketing products. Deeper capability appears around the object a person is already considering. Private continuation appears only when keeping or coordinating work becomes useful.

469 Franklin remains an independent operating environment. Buffalo Projects may describe it, link to it, and power reusable technology beneath it, but it does not own the space's schedule, access, equipment rules, reservations, or member account.

## Canonical concept set

These images are the visual source of truth for this direction. They are interface concepts, not evidence that the represented routes or data capabilities exist in production.

| Concept | Intended surface | Image |
| --- | --- | --- |
| Buffalo Map | Public front door and shared field shell | [01 — Map front door](/Users/jacobrhinehart/.codex/generated_images/01a062c7-ff0b-7150-906e-af550222ccd4/exec-ef18d78c-7529-4426-b61b-099c560d0781.png) |
| Jobs intelligence | Work-focused field view | [02 — Jobs intelligence](/Users/jacobrhinehart/.codex/generated_images/01a062c7-ff0b-7150-906e-af550222ccd4/exec-e6703c76-afd1-498a-ab4d-cbeccceb7197.png) |
| Job record | Indexed, evidence-backed detail | [03 — Job detail](/Users/jacobrhinehart/.codex/generated_images/01a062c7-ff0b-7150-906e-af550222ccd4/exec-2127c21f-c058-432d-8903-8e096a45782d.png) |
| Organization entry | Public explanation of source stewardship | [04 — For organizations](/Users/jacobrhinehart/.codex/generated_images/01a062c7-ff0b-7150-906e-af550222ccd4/exec-64398a52-bc87-45ee-baf9-f4d59acdff60.png) |
| Organization record | Future public organization projection | [05 — Organization record](/Users/jacobrhinehart/.codex/generated_images/01a062c7-ff0b-7150-906e-af550222ccd4/exec-62b05e69-acdb-4d61-8512-add2f8c0137e.png) |
| Your Work | Change-first authenticated return | [06 — Your Work](/Users/jacobrhinehart/.codex/generated_images/01a062c7-ff0b-7150-906e-af550222ccd4/exec-c0a06417-bcb6-4df8-85bb-b9d3e13f53f8.png) |
| Project | Deep private continuation surface | [07 — Project workspace](/Users/jacobrhinehart/.codex/generated_images/01a062c7-ff0b-7150-906e-af550222ccd4/exec-4276c09e-7eca-4380-ac82-c9b8c8e797d2.png) |
| Mobile Map | Narrow-width topology and inspector behavior | [08 — Mobile Map](/Users/jacobrhinehart/.codex/generated_images/01a062c7-ff0b-7150-906e-af550222ccd4/exec-ae9a458b-b791-4a17-a93b-88a47b9e4364.png) |

## Preserve

| Existing decision | Why it survives |
| --- | --- |
| Warm eggshell public field, deep ink, clear-blue action color, winter-blue information surfaces, and coral event accents | The palette already makes Buffalo Projects recognizable without decorative brand layers. |
| Clash Display with Geist Sans and Geist Mono | The current type system supports both civic character and dense operational information. No new font is needed. |
| MapLibre-based geographic field | The current map is a real product capability and remains the clearest public entrance. |
| `Field`, `Rail`, `Frame`, `Viewport`, `Inspector`, `Inset`, and `Signal` composition vocabulary | These primitives already describe the intended spatial grammar. They should be deepened rather than replaced. |
| Source attribution, freshness, and official continuation | Trust belongs next to the object, not on a separate credibility page. |
| Jobs and Events as the only promoted categories today | Navigation should reflect proven public utility. Organizations and Spaces become prominent only when their records are useful enough. |
| Dark authenticated workspace | It creates a meaningful transition from public discovery to concentrated private work. The concept assumes it remains. |
| Accounts appearing at the point of continuity or authority | Browsing remains public. Identity is requested for saved work, collaboration, publication, or official representation. |

## Revision matrix

| Surface | Current evidence | Revision | Implementation consequence |
| --- | --- | --- | --- |
| Global public navigation | `PublicShellNav` currently promotes additional institutional and working-room links | Restructure | Primary navigation becomes Map, Jobs, Events. Right-side actions become For organizations and Log in. Move institutional links and 469 Franklin to the footer or contextual placements. |
| Buffalo Map `/` | A working results rail and MapLibre canvas exist | Restructure | Make the shell explicitly three synchronized regions at wide widths: results rail, dominant map, object inspector. The inspector opens from a selected object without taking the person away from the field. |
| Map query and categories | Jobs and Events are published; other entity types are not yet equivalently mature | Consolidate | Use one search field and a restrained category control. Do not expose Organizations, Spaces, Projects, people, needs, or resources until each category has enough source-backed records and a useful result interaction. |
| Jobs `/jobs` | Current job collection and filters exist | Restructure | Keep the spatial shell, but make work-specific filters, totals, selected opening, employer provenance, and official continuation the visible hierarchy. Avoid a generic job-board card grid. |
| Events `/events` | Current event collection and detail routes exist | Restructure | Reuse the field shell with time-first controls. Prioritize date, host, place, registration authority, and source freshness. |
| Job and Event details | Indexed detail routes and official source links exist | Deepen | Establish a shared record composition: breadcrumb, identity block, primary facts, readable body, source/freshness block, related records, and one official continuation action. Fit explanation, comparison, preparation, and tracking stay collapsed until invoked. |
| Employer collections | `/jobs/employer/[employer]` currently groups openings | Consolidate | Preserve compatibility and SEO, but make `/organizations/[handle]` the eventual canonical public owner record. Employer routes can redirect or present a jobs-filtered view of that record after migration. |
| For organizations `/organizations` | Organization identity and catalogs exist in code, but there is no canonical public participation route | Create | Explain source stewardship, authority, corrections, official source connections, and contribution without framing it as a SaaS tenant or partner program. |
| Organization claim `/organizations/claim` | No complete verified-representative journey was found | Create | Add a focused verification flow with organization match, role, official contact, source review, authority explanation, pending state, rejection/recovery, and auditability. This requires an accepted authority design before implementation. |
| Organization record `/organizations/[handle]` | Organization data is present across job catalogs and public identity records, not one public projection | Create | Build a public-safe Organization projection with official links, locations, current jobs and events, offerings, needs, places, source coverage, freshness, and correction path. Every claim needs provenance or an explicit absence state. |
| Builder and public Project routes | Public Builder and Project concepts exist in the product model | Restyle | Keep them quiet and evidence-first. No feeds, follows, vanity metrics, or generic social profile mechanics. Show current public work, artifacts, sources, collaborators, and useful local context. |
| Your Work `/app` | Authenticated project continuation exists, but the current surface carries inherited workspace complexity | Restructure | Return around “since you were here,” the strongest current move, decisions due, and a compact Project list. Remove analytics-dashboard composition and any status that does not change what the person should do. |
| Project `/app/[projectId]` | `ProjectWorkspace` supports authenticated work | Restructure | Organize the page around current intent, strongest move, active artifact, relevant local intelligence, decisions, history, and permissions. Agent work remains subordinate to visible Project state and owner authority. |
| Organization operator `/org/*` | No dedicated source-stewardship surface exists | Create | Add `/org`, `/org/sources`, `/org/public`, and `/org/contribute` only after the organization authority model is accepted. The UI is operational stewardship, not KPI reporting. |
| Spaces and 469 Franklin | Space routes are present in local work; 469 has also appeared inside Buffalo Projects concepts | Split | Do not promote Spaces in the global navigation yet. Keep `/spaces` latent until multiple useful space records exist. Make `/spaces/469-franklin` a lightweight source-backed reference with external continuation or a compatible redirect. |
| Open Cohort | `/open-cohort` exists and Buffalo Projects currently carries its invitation | Migrate deliberately | Preserve compatibility while the real Host remains Buffalo Projects. If 469 Franklin becomes the operational Host, move access, capacity, schedule, conduct, and registration to its site before changing the canonical route. |
| About, guides, methodology, reports, and developers | These route families already exist with varying compositions | Consolidate | Give them one editorial grammar: restrained masthead, high-quality prose width, source notes, dense tables where data is the object, and contextual paths back into Map, Jobs, or Events. Do not turn them into campaign landing pages. |
| Footer | Current footer exposes a broader set of product links | Restructure | Use Map, Jobs, Events; For organizations, Developers; About, Methodology, Reports; 469 Franklin as an external link; Privacy and Terms. Keep latent products out. |
| Mobile field | Current responsive behavior exists, but desktop regions cannot simply shrink | Restructure | Map becomes the persistent background; search and category controls stay reachable; results and inspector become an accessible bottom sheet with list, selected, expanded, loading, empty, and error states. Restore focus when dismissed. |

## Token consequences

The direction mostly uses the existing Buffalo foundation rather than inventing another visual system.

| Token area | Consequence |
| --- | --- |
| Color | Preserve `#f5f4ef` public field, `#102a36` ink, `#2196f3` clear Buffalo blue, `#dcecf2` winter blue, `#d9553d` event coral, and `#0e1929` workspace field. Add semantic aliases only for selected objects, source health, stale data, warnings, and permission boundaries. |
| Typography | Preserve Clash Display and Geist. Reserve mono for timestamps, identifiers, source state, counts, and operational labels; do not use it as a generic “technical” texture. |
| Layout | Replace the current single rail assumption at wide widths with named dimensions for result rail and inspector. Target roughly 20–21rem for results and 21–23rem for the inspector, with the map consuming the flexible center. Confirm against real long labels before tokenizing. |
| Density | Public field views are dense and scannable; record pages are readable and calm; authenticated work is information-dense but grouped around decisions. Do not apply one spacing scale blindly across all three. |
| Surfaces | Prefer border, field shift, and inset hierarchy over floating cards and repeated shadows. Cards should represent actual objects or temporary overlays, not every section. |
| Radius | Retain restrained radii for controls and inspectors. The mobile sheet may use a larger top radius because its physical behavior is different. |
| Motion | Use the existing motion and view-transition capability for inspector entry, selection continuity, bottom-sheet states, and route context. Avoid ambient animation and dashboard choreography. Respect reduced motion. |
| Interaction | All visible controls need 44px-equivalent touch targets at narrow widths, keyboard focus, non-color selection cues, predictable Escape behavior, and focus restoration. |

## Route and layout consequences

### Public field

`/`, `/jobs`, and `/events` should share a route-level shell and state vocabulary without being forced into one universal record type. Jobs stay Jobs; Events stay Events. Shared layout does not erase their semantics.

At desktop width:

1. Header and search establish global context.
2. Results rail owns query state, filters, counts, and the browsable list.
3. Map owns spatial orientation and selection markers.
4. Inspector owns the selected record, source context, and continuation.

At narrow width, regions two and four become sheet states over the map. A list-only fallback remains available for accessibility, slow devices, and people who do not want a map interaction.

### Public records

`/jobs/[id]`, `/events/[id]`, and eventual `/organizations/[handle]` should share a record-frame grammar, not identical templates. Each route preserves its own information priority and external authority.

`/jobs/employer/[employer]`, location, and sector routes remain useful search entrances. Only employer routes are candidates for eventual canonical migration to Organization records.

### Authenticated continuation

`/app` and `/app/[projectId]` remain a separate visual environment. The transition should feel like moving from the public field into concentrated work, not into a generic administration product.

Organization authority should not be hidden inside personal settings. If approved, `/org/*` becomes its own authenticated route group with explicit organization context and permissions.

### 469 Franklin

The external site is a separate product boundary. Its own site may eventually contain home, equipment, event, access, booking, and account routes. None of those are Buffalo Projects implementation requirements until the independent site and operator authorize them.

## Required states and data

| Capability shown by the concepts | Current confidence | Required implementation work |
| --- | --- | --- |
| Current Job and Event records with source continuation | High; current product capability | Preserve public-safe projections, source links, freshness, loading, empty, error, stale, and removed-record states. |
| Three-pane Map selection | Medium; shell pieces exist | Add synchronized URL/query selection, inspector lifecycle, keyboard traversal, map/list equivalence, responsive sheet state, and selected-marker treatment. |
| Source history and “what changed” on records | Low; concept requirement, not confirmed production capability | Store or derive comparable source snapshots, change time, changed fields, confidence, and removal behavior. Never synthesize a change claim without evidence. |
| Save or watch a public object | Low; concept requirement | Define persistence, account boundary, notification consent, change thresholds, unsubscribe/delete behavior, and empty state. Do not imply monitoring before it exists. |
| Organization public projection | Medium; underlying catalogs exist, unified public record does not | Create stable handles, entity resolution, official-source associations, public-safe DTOs, correction status, freshness, and canonical URL rules. |
| Verified organization representation | Low; consequential new authority workflow | Define who can claim, acceptable evidence, reviewer/admin authority, audit log, conflicts, revocation, ownership transfer, privacy, and recovery. |
| Organization source health | Low; concept requirement | Define check cadence, healthy/partial/stale/error semantics, last-success time, visible failure language, and operator actions. |
| “Since you were here” and strongest move | Medium as intended product direction; not evidence of current automation | Define meaningful change, per-Project read cursor, strongest-move provenance, dismissal, correction, no-change state, and confidence language. |
| Project-local intelligence | Low to medium; latent direction | Require explicit relevance evidence, freshness, reason shown, owner controls, private/public separation, and removal of low-confidence suggestions. |
| Project permissions | High importance; exact UI is conceptual | Preserve owner and collaborator authority, expose scope in human language, handle expired/revoked invites, and never expose private work through public projections. |
| 469 Franklin external continuation | User-directed intended boundary; external deployment not verified here | Confirm canonical domain and operator ownership before redirects or public claims. Preserve existing compatibility until the external journey works. |

## Components

Deepen the existing composition system instead of creating route-specific component piles.

| Component or family | Action |
| --- | --- |
| `PublicShellNav` | Restructure around primary task navigation and two right-side actions. Add a compact mobile menu without hiding search. |
| `PublicMapShell` | Deepen into explicit results, map, and inspector slots with URL-addressable selection. |
| `PublicMapCanvas` | Preserve; add selected, clustered, unavailable, keyboard-correlated, and reduced-motion behavior. |
| `Inspector` | Deepen into a reusable object inspector with header, facts, source block, primary continuation, progressive capability, and close/focus contract. |
| Record frame | Create one compositional family for Job, Event, and Organization records with route-specific content slots. |
| Source block | Create or consolidate provenance, checked time, source owner, coverage, changed fields, and correction action. |
| Organization stewardship forms | Create only after the authority model is settled; reuse form, notice, pending, success, conflict, and recovery primitives. |
| Workspace return sections | Refactor `HomeScreen` into changes, strongest move, decisions, and Project list rather than a dashboard grid. |
| Project workspace | Refactor `ProjectWorkspace` into stable semantic regions that agents and people can both understand. |
| Mobile field sheet | Create using the existing dialog/sheet primitives if their focus and gesture behavior passes narrow-width verification. |

## Dependencies

No new external package is implied by the concepts.

| Existing dependency | Use |
| --- | --- |
| MapLibre GL | Map rendering, markers, viewport, and selection continuity. |
| Radix primitives already in the repository | Dialog/sheet, tabs, toggles, tooltip, focus management, and accessible overlays where the existing primitive fits. |
| Lucide React | Restrained functional iconography. Do not mix another icon set into the same shell. |
| Framer Motion and Next view transitions | Limited selection, inspector, sheet, and route continuity. They are optional implementation tools, not a reason to animate more. |

## Open decisions

1. Accept `/organizations/[handle]` as the canonical Organization URL and define compatibility behavior for `/jobs/employer/[employer]`.
2. Define the authority and review protocol for organization representation before building `/organizations/claim` or `/org/*`.
3. Decide what observable event qualifies as a meaningful source change and what a person can watch.
4. Confirm the canonical 469 Franklin domain, operator, and working external journey before moving or redirecting `/open-cohort` or `/spaces/469-franklin`.
5. Set the publication threshold that earns Organizations or Spaces a Map category and permanent navigation.
6. Confirm that the dark authenticated field remains the intended long-term distinction from the public site.
7. Replace illustrative copy and records in the concepts with current public-safe data during implementation. The images do not authorize new public claims.

## Suggested build order

1. Record the route, authority, and 469 Franklin boundary decisions in the appropriate product/architecture owner before adding new top-level route families.
2. Align public navigation, footer, canonical routes, compatibility routes, and sitemap behavior.
3. Implement the shared field shell at desktop and narrow widths, including every inspector and sheet state.
4. Deepen Job and Event records with the common source grammar and only the progressive actions backed by real capability.
5. Build the Organization public projection, then the public record, then verification and authenticated stewardship.
6. Refactor Your Work and the deep Project surface around meaningful changes and current action once the supporting queries are real.
7. Consolidate About, guides, methodology, reports, and Developers under the same editorial system.
8. Migrate 469 Franklin references only after its independent destination can receive the person and fulfill the promise.

## Verification bar

Implementation is not complete when the screenshots look similar. It is complete when the real journeys work with current data at desktop and narrow widths; keyboard and screen-reader flows are coherent; empty, loading, stale, error, removed, and permission states are explicit; public projections do not expose private data; source owners retain their authority; and all public claims match reachable systems.
