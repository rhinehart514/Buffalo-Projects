# Buffalo Projects interface direction

This document records the active interface rules. Rendered production surfaces, authored tokens, and component code remain the closest source of visual truth. Files under `design` and `docs/design` are studies unless they explicitly identify a shipped rule.

## Visual thesis

Buffalo Projects feels like Buffalo on a clear winter day: precise enough for real work, open enough for beginners, and visibly active only where a person, Project, source, or public result is moving.

Warm eggshell is the public field, midnight ink provides structure, ice blue provides atmosphere, and Buffalo cobalt marks focus, selection, progress, connection, and live activity. The original rocket silhouette is the current public identity. Render it as a clean cobalt cutout on warm public fields. Identity comes from truthful local information, spatial relationships, and purposeful movement, not decorative startup effects.

The rocket is the single Buffalo Projects mark. Its production vector lives at `apps/web/public/brand/buffalo-projects-rocket.svg`; favicon and install variants derive from that silhouette. Do not introduce a BP monogram or place the rocket on another person's Project, artifact, or organization as a stamp of ownership or approval. The mark identifies things Buffalo Projects owns. In request-and-response surfaces, the person's words and consequential choice remain in ink while cobalt identifies only work Buffalo Projects has accepted or completed: **you asked / we did / you decide**.

## Product expression

`STATE.md` owns the company model and `PUBLIC.md` owns outward language and claims. Interfaces make that truth usable; they do not restate or expand it.

Design the result, not a feature menu. Public wording uses ordinary nouns and actions. Show sources, limits, permission, progress, failure, and recovery when they affect trust or choice. Hide internal machinery unless seeing it improves control or judgment.

## Behavior and composition

Accessible shadcn/Base UI primitives own control behavior. Buffalo Projects composition primitives own where information lives and how regions relate. Do not let a component library choose the page topology.

The reusable composition layer is `Field`, `Rail`, `Frame`, `Signal`, `Inset`, `Inspector`, and `Viewport`. Use a primitive only when its spatial rule stays meaningful across surfaces. Do not introduce `Hero`, `FeatureCard`, `StatsGrid`, `BentoGrid`, or `GlassCard` primitives.

## Surface architecture

One foundation supports several surface shells. The Map is a full-viewport spatial product. Open Cohort, About, guides, reports, methodology, and legal pages use the public reading shell. Authentication uses a focused handoff shell. The inherited `/app` workspace keeps its own dark register and persistent workspace chrome. The non-indexed `/design` routes remain an inspection and prototype environment.

Do not force these surfaces through one universal layout. Share identity, semantic roles, control behavior, typography, motion principles, and accessibility rules. Let each route group own its navigation, persistent chrome, viewport behavior, and composition.

The implementation has six layers: identity, tokens, behavior primitives, composition primitives, surface shells, and route compositions. `docs/design/README.md` records their ownership and current adoption boundary.

## Map surface

The Map is Buffalo Projects' primary accountless surface. It opens with current source-verified Jobs and Events already visible, and keeps map features, the results list, filters, and the inspector synchronized around one selection.

Jobs and Events keep separate pages and durable URLs, but they are layers within one Map experience rather than disconnected directory interfaces. `/jobs` and `/events` carry their own page identity and open the shared Map with the corresponding layer selected. Individual Job and Event details remain separate, indexable routes. Browsing, searching, filtering, inspecting, and continuing to an authoritative external source never require an account.

On the Jobs layer, one stable Organization identity represents its current source-verified openings. The results rail and map show how many roles it has; its inspector previews the roles and preserves a complete route to every opening. When source-owned openings name several meaningful WNY geographies, the same Organization identity may appear at each geography with a local opening count; refreshing openings must not create competing Organization copies or one pin per opening.

A hiring Organization with verified address-level evidence may also surface through Places using the same identity and marker, never a duplicate pin. Broad city, regional, or remote job locations remain Job geography and do not manufacture a Place.

Spatial presentation must preserve source truth. A verified place may receive an exact marker, coarse geography uses an area treatment, and remote or non-spatial information remains in the synchronized list without a fabricated position. The list is complete and operable without map interaction or WebGL.

Every current opening and distinct event must be accounted for on the Map. A shared company or location may use one stable identity shell, but its badge, area signal, tooltip, and inspector represent the underlying number of openings or events rather than silently reducing the place to one result. Repeated occurrences of the same event remain one event identity with the next occurrence shown.

Approximate area signals remain visible through normal browsing zooms and soften as a person moves closer, so the field feels populated without implying invented addresses. One calm area object represents each named coarse geography; it may show a small source-identity stack plus separate opening and event totals so coverage does not collapse into an anonymous number. The synchronized list accounts for every underlying identity, and the inspector provides previous and next controls through a visit-randomized order. Never displace coarse records into invented nearby coordinates merely to make every identity circle visible. When several results share one exact place, use the same count-and-navigation behavior. Do not stack competing markers or permanently privilege the first source record.

Repeated dated occurrences of the same event collapse into one event identity before spatial grouping. Show the next upcoming occurrence as the event's primary date; later occurrences must not become separate pins, result rows, or inspector pages on the Map.

The primary Map action is **Ask**. Opening it changes the left workspace into a compact source-bounded conversation while the Map stays visible. Keep the current question, concise interpretation, ranked source-attributed results, and a follow-up composer together; prior turns may remain as quiet continuity, not chat bubbles or an AI persona. Explain why a result matched. When artificial intelligence (AI) interpretation is unavailable, preserve a deterministic local result instead of failing. The conversation may rank, summarize, and connect published information, but it never invents a listing fact.

The Map's main invitation is **Bring what you are trying to do**. Until Buffalo Projects owns a general request-and-follow-through path, only learning or making requests that fit the planned room continue to Open Cohort without re-entry. Other requests remain source-bounded Map searches. The handoff does not create a Project, promise a seat, or claim the room is active. Private Project creation remains available to existing signed-in people but is not the current public invitation.

On desktop, compose the Map as a slim navigation rail, a synchronized results rail, the dominant geographic viewport, and an inspector that appears for the current selection. Do not cover the viewport with a collection of floating dashboard controls. On mobile, keep the Map visible under persistent search and a draggable results sheet that exposes enough of the first result to make the sheet discoverable.

Open accountless visits at Buffalo and Western New York bounds without requesting browser location. The current layers are source-attributed Jobs, Events, and Places. First-party places appear only after they are explicitly ready for public launch; planning data and unreleased venue anchors stay off the public Map. Organizations, public Projects, people, resources, and needs earn new layers only after their public data and workflows are real.

Without a query, order results by current source quality, freshness, and usefulness within the visible area. With a query, relevance leads; distance matters only when physical proximity materially changes the opportunity. Every geographic record carries geometry, precision, source, confidence, and verification time so exact places, neighborhoods, municipalities, regions, and remote information render differently.

Do not publish a planned Open Cohort location on the Map before its explicit launch. Style the basemap in warm field tones with quiet roads, legible water and place orientation, and Buffalo cobalt reserved for selected or active product data.

The public Map must orient a person to Buffalo and Western New York before it reads as mapping software. Name the place in the shell and use Lake Erie blue and winter daylight as restrained field materials. Avoid generic map chrome, skyline decoration, sports shorthand, or invented neighborhood character; local identity comes from truthful places, organizations, activity, and language.

Use the City of Buffalo planning-neighborhood dataset for neighborhood fields and labels. Keep this civic geography subordinate to jobs, events, places, and selection state, and let the map continue operating if the external neighborhood layer is unavailable.

Let the Map feel inhabited before selection: water is distinctly blue, parks are soft green, buildings are warm mineral neutrals, and verified external Events may use a restrained coral category signal. Markers arrive with the opening camera and the selected location may breathe gently, but geographic anchors never move and reduced-motion visits settle immediately.

Exact map points use a Buffalo Projects-owned identity shell. Verified organization marks and host artwork may appear inside it, but never set their own marker size, border, shadow, count treatment, or interaction behavior. Jobs use contained source marks, events use a verified host image or a typographic fallback, and first-party places use their owned place identity when one exists or the Buffalo Projects mark as fallback. Co-located result counts attach to the shell. Hover lifts the shell, selection adds the cobalt signal ring, and the same identity treatment repeats in the synchronized results rail.

Keep controls progressive: one prominent search input, visible Job and Event layer controls, and contextual filters disclosed only when relevant. Selecting a result opens the facts needed to decide, its authoritative source, freshness and geographic precision, a concise relevance explanation when a query exists, and one primary next action.

Saving a listing works locally without identity. Cross-device continuity and durable private Project support remain direction until a real workflow earns them. Use verified source-owned listing imagery when available and a composed typographic fallback otherwise. Never generate a fictional representation of a real job, workplace, venue, or event.

Public media follows one component contract across the product. The inspector owns a responsive media slot before the title and facts; result rows and map markers reuse a smaller crop or identity mark from the same verified record. Jobs prefer employer-owned workplace media, Events prefer host-published media, Places require first-party or permissioned verified photography, and narrative pages may use commissioned editorial photography with consent. Open Cohort imagery must not imply that a session occurred before one has. Generated reference imagery defines crop, grade, hierarchy, and fallback behavior only; it is never listing evidence.

The shared shell should adapt instead of accumulating. Spatial surfaces keep the top bar, layer rail, search, synchronized results, map, and inspector. Non-spatial methodology, Open Cohort, and narrative pages retain the identity, tokens, typography, image treatment, and action language while removing map-only rails and trays. The inspector keeps one anatomy across kinds, but its lead fact and primary action change: employer and application source for Jobs, time and host for Events, address and current activity for Places, and honest planning state plus a route to interest registration for Open Cohort.

The Map is the public front door at `/`. Keep Open Cohort, About, privacy, terms, and methodology as focused non-spatial pages. Preserve inherited authenticated workspace safety and private data outside the public story. If a listing can no longer be verified as current, remove it from active Map results while retaining its source record for audit or historical context.

Search-indexable Job pages deepen the same public utility rather than becoming a parallel content product. Generate employer, place, field, and opening pages only from current source-attributed records; submit a collection for indexing only when it has enough current openings to be independently useful. Every indexed collection must show facts derived from its own openings, link to related observed collections and source-owned applications, carry one canonical URL, and remain reachable from the Buffalo jobs guide. Do not create doorway pages by swapping neighborhood, city, employer, or field names where the underlying data does not support a distinct result.

## Semantic tokens

Product code consumes semantic roles, never raw color names. Required roles are field, surface, translucent surface, primary/muted/faint text, structural/strong border, active/selected/focus signal, success, warning, destructive, shadow, blur, radius, spacing, type, motion, and stack.

Generated primitive sources live under `apps/web/src/tokens/source`. Semantic mappings live under `apps/web/src/tokens/semantic`. The public `--bp-*` roles and map geometry live in `apps/web/src/styles/buffalo-foundation.css`. Route-local values are transitional and should move into shared roles only when several surfaces need the same meaning.

Blue always means something is active, selected, moving, connected, focused, or in progress. Every interaction blue across public and workspace surfaces derives from clear Buffalo blue `#2196F3`; use members of that same sky-blue ramp only when contrast requires a lighter or darker step, and do not introduce a competing purple-leaning cobalt. Text and icons on the primary blue use Harbor Ink for accessible contrast. Status is also written. Structural regions are usually square or lightly rounded; pills are for Ask, filters, statuses, segmented controls, compact selections, and primary continuation actions on the public map. Keep trays and inspectors as soft rectangles so every surface does not compete for the same shape.

## Typography

Clash Display is the restrained display face for orientation and decisive titles. Geist Sans is the interface and reading face; Geist Mono is for tokens, measurements, and code only. Display type is not a license for giant headings. Use short measures, compact labels, sentence case, and visible weight/width contrast before adding containers.

The repository font file `apps/web/app/fonts/ClashDisplay-Variable.woff2` is from Fontshare and is covered by the Fontshare Free Font License for personal and commercial use. Geist is distributed under the SIL Open Font License 1.1.

## Material

Glass exists only for a temporary or contextual layer crossing meaningful content: mobile navigation, an inspector, a preview control, or a transient overlay. It must retain edge definition, contrast, an opaque fallback, and a clear relationship to what remains visible underneath. Never stack translucent panels for decoration.

## Motion

Motion explains entry, selection, disclosure, continuity, or progress. Prefer a rail establishing itself, a signal moving to the selected object, and an inspector expanding from its source. Transitions settle quickly, remain interruptible, preserve focus, and stop under `prefers-reduced-motion`.

The shared motion grammar is **Settle**: 150ms for direct control feedback, 200ms for exit, 300ms for repositioning, 320ms for entry, and 420ms for a value or spatial object settling into place. Entry decelerates, exit accelerates away, and repositioning uses a symmetric curve. Controls never bounce or loop. Primary actions may move by one pixel on hover or press; navigation state moves through its underline; disclosure content enters from its trigger; map markers animate only an inner child because MapLibre owns the geographic transform. True ongoing map activity may breathe gently, but it must stop under reduced motion. Route transitions, CSS interactions, and React motion all use these same intent and timing roles rather than route-local duration literals.

Hover motion is precise and shared across every surface: controls lift by at most one pixel, inspectable objects add a quiet signal edge and shallow shadow, links reveal their signal through ink or underline, and press returns the object to rest. Hover never reveals essential information, changes layout, bounces, glows, or starts a loop. The same state change remains visible without movement under reduced motion.

## Responsive behavior

Desktop may use a rail, working viewport, and contextual inspector. Tablet narrows the rail and lets the inspector overlay the viewport. Mobile promotes the working viewport, moves primary navigation to a deliberate bottom rail, and opens context as a dismissible sheet. Never compress a three-column desktop arrangement into a phone.

## Accessibility floor

Meet WCAG 2.2 AA: semantic landmarks, ordered headings, complete keyboard operation, visible focus, named controls, 44px coarse-pointer targets, sufficient contrast, non-color status text, focus restoration, reduced motion, zoom-safe type, and live-region announcements for consequential asynchronous changes.

## Hard bans

No centered SaaS hero, eyebrow pill plus oversized headline, two-CTA opener, floating capsule navigation, decorative grid paper, giant blurred sphere, arbitrary glass card, fake metric, fake organization, pill cluster, repeated rounded-card grid, decorative technical annotation, generic bento, default shadcn styling, or dark mode presented as premium.

## Review rubric

Rendered work must score at least 8/10 for coherence, originality, Buffalo Projects specificity, composition, and functionality; at least 7/10 for typography, interaction clarity, craft, responsive integrity, and accessibility. Fail the iteration if it contains a banned default, becomes generic after replacing the logo, is primarily cosmetic, compresses desktop into mobile, exposes dead controls, or uses glass/graphics without a structural reason.
