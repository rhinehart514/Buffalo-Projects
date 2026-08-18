# Buffalo Projects interface system

## Visual thesis

Buffalo Projects is a winter-lit civic operating field: precise enough for real work, open enough for beginners, and visibly active only where a person, project, source, or public result is moving.

Warm eggshell is the public field, midnight ink provides structure, ice blue provides atmosphere, and Buffalo blue is reserved for focus, selection, progress, connection, and live activity. Identity comes from information topology and the signal line—not decorative startup effects.

## Behavior and composition

Accessible shadcn/Base UI primitives own control behavior. Buffalo Projects composition primitives own where information lives and how regions relate. Do not let a component library choose the page topology.

The reusable composition layer is `Field`, `Rail`, `Frame`, `Signal`, `Inset`, `Inspector`, and `Viewport`. Use a primitive only when its spatial rule stays meaningful across surfaces. Do not introduce `Hero`, `FeatureCard`, `StatsGrid`, `BentoGrid`, or `GlassCard` primitives.

## Map surface

The Map is Buffalo Projects' primary accountless surface. It opens with current source-verified Jobs and Events already visible, and keeps map features, the results list, filters, and the inspector synchronized around one selection.

Jobs and Events are layers, not separate product experiences. `/jobs` and `/events` remain durable entrances that open the same Map with the corresponding layer selected. Browsing, searching, filtering, inspecting, and continuing to an authoritative external source never require an account.

On the Jobs layer, one stable Organization identity represents its current source-verified openings. The results rail and map show how many roles it has; its inspector previews the roles and preserves a complete route to every opening. When source-owned openings name several meaningful WNY geographies, the same Organization identity may appear at each geography with a local opening count; refreshing openings must not create competing Organization copies or one pin per opening.

A hiring Organization with verified address-level evidence may also surface through Places using the same identity and marker, never a duplicate pin. Broad city, regional, or remote job locations remain Job geography and do not manufacture a Place.

Spatial presentation must preserve source truth. A verified place may receive an exact marker, coarse geography uses an area treatment, and remote or non-spatial information remains in the synchronized list without a fabricated position. The list is complete and operable without map interaction or WebGL.

Every current opening and distinct event must be accounted for on the Map. A shared company or location may use one stable identity shell, but its badge, area signal, tooltip, and inspector represent the underlying number of openings or events rather than silently reducing the place to one result. Repeated occurrences of the same event remain one event identity with the next occurrence shown.

Approximate area signals remain visible through normal browsing zooms and soften as a person moves closer, so the field feels populated without implying invented addresses. One calm area object represents each named coarse geography; it may show a small source-identity stack plus separate opening and event totals so coverage does not collapse into an anonymous number. The synchronized list accounts for every underlying identity, and the inspector provides previous and next controls through a visit-randomized order. Never displace coarse records into invented nearby coordinates merely to make every identity circle visible. When several results share one exact place, use the same count-and-navigation behavior. Do not stack competing markers or permanently privilege the first source record.

Repeated dated occurrences of the same event collapse into one event identity before spatial grouping. Show the next upcoming occurrence as the event's primary date; later occurrences must not become separate pins, result rows, or inspector pages on the Map.

The primary input accepts keywords or an ordinary description of what a person wants to find or move forward. Interpret it into visible, editable criteria and structured source-attributed results. Do not turn the Map into a chat transcript. Ask for identity only when a person chooses durable private continuity.

On desktop, compose the Map as a slim navigation rail, a synchronized results rail, the dominant geographic viewport, and an inspector that appears for the current selection. Do not cover the viewport with a collection of floating dashboard controls. On mobile, keep the Map visible under persistent search and a draggable results sheet that exposes enough of the first result to make the sheet discoverable.

Open accountless visits at Buffalo and Western New York bounds without requesting browser location. The initial production layers are verified Jobs, verified Events, the Permanent Venue, and Open Cohort. Organizations, public Projects, people, resources, and needs earn layers only after their public data and workflows are real.

Without a query, order results by current source quality, freshness, and usefulness within the visible area. With a query, relevance leads; distance matters only when physical proximity materially changes the opportunity. Every geographic record carries geometry, precision, source, confidence, and verification time so exact places, neighborhoods, municipalities, regions, and remote information render differently.

The Permanent Venue is a first-party Map place. Its inspector presents current Open Cohort truth and completes accountless interest registration without leaving the Map. Style the basemap in warm field tones with quiet roads, legible water and place orientation, and Buffalo blue reserved for selected or active product data.

The public Map must orient a person to Buffalo and Western New York before it reads as mapping software. Name the place in the shell, use Lake Erie blue and winter daylight as restrained field materials, and give 469 Franklin a distinct first-party anchor. Avoid generic map chrome, skyline decoration, sports shorthand, or invented neighborhood character; local identity comes from truthful places, organizations, activity, and language.

Use the City of Buffalo planning-neighborhood dataset for neighborhood fields and labels. Keep this civic geography subordinate to jobs, events, places, and selection state, and let the map continue operating if the external neighborhood layer is unavailable.

Let the Map feel inhabited before selection: water is distinctly blue, parks are soft green, buildings are warm mineral neutrals, and verified external Events may use a restrained coral category signal. Markers arrive with the opening camera and the selected location may breathe gently, but geographic anchors never move and reduced-motion visits settle immediately.

Exact map points use a Buffalo Projects-owned identity shell. Verified organization marks and host artwork may appear inside it, but never set their own marker size, border, shadow, count treatment, or interaction behavior. Jobs use contained source marks, events use a verified host image or a typographic fallback, and first-party places use the Buffalo Projects mark at a larger anchor size. Co-located result counts attach to the shell. Hover lifts the shell, selection adds the cobalt signal ring, and the same identity treatment repeats in the synchronized results rail.

Keep controls progressive: one prominent search input, visible Job and Event layer controls, and contextual filters disclosed only when relevant. Selecting a result opens the facts needed to decide, its authoritative source, freshness and geographic precision, a concise relevance explanation when a query exists, and one primary next action.

Saving a listing or Map view works locally without identity. Ask for an email continuation link only when someone chooses cross-device or durable private Project continuity. Use verified source-owned listing imagery when available and a composed typographic fallback otherwise; never generate a fictional representation of a real job, workplace, venue, or event.

Public media follows one component contract across the product. The inspector owns a responsive media slot before the title and facts; result rows and map markers reuse a smaller crop or identity mark from the same verified record. Jobs prefer employer-owned workplace media, Events prefer host-published media, Places require first-party or permissioned verified photography, and narrative pages may use commissioned editorial photography with consent. Open Cohort imagery must not imply that a session occurred before one has. Generated reference imagery defines crop, grade, hierarchy, and fallback behavior only; it is never listing evidence.

The shared shell should adapt instead of accumulating. Spatial surfaces keep the top bar, layer rail, search, synchronized results, map, and inspector. Non-spatial methodology and narrative pages retain the top bar, tokens, typography, image treatment, and action language while removing map-only rails and trays. The inspector keeps one anatomy across kinds, but its lead fact and primary action change: employer and application source for Jobs, time and host for Events, address and current activity for Places, and honest planning state plus accountless interest for Open Cohort.

The Map is the public front door at `/`. Keep About, privacy, terms, and methodology as restrained non-spatial pages. Preserve inherited authenticated workspace safety and private data outside the public story; only return capabilities that deepen a real saved Project. If a listing can no longer be verified as current, remove it from active Map results while retaining its source record for audit or historical context.

## Semantic tokens

Product code consumes semantic roles, never raw color names. Required roles are field, surface, translucent surface, primary/muted/faint text, structural/strong border, active/selected/focus signal, success, warning, destructive, shadow, blur, radius, spacing, type, motion, and stack.

Blue always means something is active, selected, moving, connected, focused, or in progress. Status is also written. Structural regions are usually square or lightly rounded; pills are for search, filters, statuses, segmented controls, compact selections, and primary continuation actions on the public map. Keep trays and inspectors as soft rectangles so every surface does not compete for the same shape.

## Typography

Clash Display is the restrained display face for orientation and decisive titles. Geist Sans is the interface and reading face; Geist Mono is for tokens, measurements, and code only. Display type is not a license for giant headings. Use short measures, compact labels, sentence case, and visible weight/width contrast before adding containers.

The repository font file `apps/web/app/fonts/ClashDisplay-Variable.woff2` is from Fontshare and is covered by the Fontshare Free Font License for personal and commercial use. Geist is distributed under the SIL Open Font License 1.1.

## Material

Glass exists only for a temporary or contextual layer crossing meaningful content: mobile navigation, an inspector, a preview control, or a transient overlay. It must retain edge definition, contrast, an opaque fallback, and a clear relationship to what remains visible underneath. Never stack translucent panels for decoration.

## Motion

Motion explains entry, selection, disclosure, continuity, or progress. Prefer a rail establishing itself, a signal moving to the selected object, and an inspector expanding from its source. Transitions settle quickly, remain interruptible, preserve focus, and stop under `prefers-reduced-motion`.

## Responsive behavior

Desktop may use a rail, working viewport, and contextual inspector. Tablet narrows the rail and lets the inspector overlay the viewport. Mobile promotes the working viewport, moves primary navigation to a deliberate bottom rail, and opens context as a dismissible sheet. Never compress a three-column desktop arrangement into a phone.

## Accessibility floor

Meet WCAG 2.2 AA: semantic landmarks, ordered headings, complete keyboard operation, visible focus, named controls, 44px coarse-pointer targets, sufficient contrast, non-color status text, focus restoration, reduced motion, zoom-safe type, and live-region announcements for consequential asynchronous changes.

## Hard bans

No centered SaaS hero, eyebrow pill plus oversized headline, two-CTA opener, floating capsule navigation, decorative grid paper, giant blurred sphere, arbitrary glass card, fake metric, fake organization, pill cluster, repeated rounded-card grid, decorative technical annotation, generic bento, default shadcn styling, or dark mode presented as premium.

## Review rubric

Rendered work must score at least 8/10 for coherence, originality, Buffalo Projects specificity, composition, and functionality; at least 7/10 for typography, interaction clarity, craft, responsive integrity, and accessibility. Fail the iteration if it contains a banned default, becomes generic after replacing the logo, is primarily cosmetic, compresses desktop into mobile, exposes dead controls, or uses glass/graphics without a structural reason.
