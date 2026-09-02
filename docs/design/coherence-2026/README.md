# Buffalo Projects public coherence study

Eight generated reference frames explore how the Map system could extend across the public product. They are dated implementation references, not screenshots of shipped behavior, current product commitments, or evidence that a pictured venue, workplace, event, or cohort exists.

## Direction

- Relationship: evolve the existing Map system.
- Theme: pristine warm light with image-led editorial contrast.
- Palette: eggshell field, midnight ink, ice-blue atmosphere, clear Buffalo blue for active or selected state only.
- Type: Geist-like interface reading with restrained Clash-like display moments.
- Material: crisp translucent surfaces, visible hairlines, soft rectangular inspectors, pills only for search, filters, compact status, and primary actions.
- Narrative spine: a precision instrument for finding and acting on useful local information.
- Motion language: quick staggered state changes and restrained cinematic media transitions.
- Signature components: layered image crops, product UI panel stack, off-grid editorial composition, and vertical rhythm lines.

## Final frames

1. `01-map-home.png`: map-first discovery with populated identity markers and a photographic place inspector.
2. `02-jobs.png`: employer-led job state with workplace media, compensation/source facts, and source-owned application action.
3. `03-events.png`: host-led event state with time-first facts, event photography, and co-located navigation.
4. `04-places-469.png`: planned first-party location state with architectural media, address verification, and explicit planning status.
5. `05-open-cohort.png`: accountless interest state with honest planning language and inline form behavior.
6. `06-search-interaction.png`: mixed search, filters, local saving, expanded results, and previous/next navigation through a dense location.
7. `07-methodology.png`: non-spatial editorial source explanation using the same tokens without forcing map chrome.
8. `08-incubator-story.png`: image-first mission close with one primary continuation action.

## Component evolution contract

| Component                 | What stays fixed                                                                              | What changes by context                                                                       |
| ------------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Public top bar            | Brand, Map/Jobs/Events entrances, accountless trust cue, spacing and material                 | Active entrance and restrained contextual link                                                |
| Map rail                  | Position, icon scale, active clear-blue state, target size                                     | Only appears on spatial surfaces; active layer follows the selected kind                      |
| Search                    | Shape, height, focus ring and language                                                        | Query, visible criteria and clear action; advanced machinery stays hidden                     |
| Identity marker           | Owned shell, size hierarchy, selection ring and count treatment                               | Verified employer mark, host image, Buffalo Projects place mark or typographic fallback       |
| Results tray              | Row anatomy, identity slot, title, short facts, save affordance                               | Job rows lead with employer; event rows lead with time; place rows lead with address/activity |
| Inspector                 | Topline, media slot, title, facts, source/location disclosure, primary action, save and close | Media ratio, lead fact, action label, related content and optional form                       |
| Dense-location navigation | Previous/next controls, position label and wrapping order                                     | The selected item swaps media, kind, facts and action without moving the inspector            |
| Editorial page            | Top bar, tokens, typography, image grade and action language                                  | Map rail, results and inspector disappear when the page is not spatial                        |

## Media contract

Generated imagery in these frames defines crop, tone, hierarchy and responsive behavior only.

- Jobs use verified employer or source-owned workplace media. Fall back to the verified wordmark, then a composed typographic identity.
- Events use host-published media from the authoritative source. Fall back to a host mark or event typography.
- Places use first-party or permissioned verified photography. The 469 surface remains branded until a real venue photograph is available.
- Open Cohort never uses generated people to imply that a session occurred. Use commissioned campaign imagery, consented real photography, or an explicitly illustrative still life.
- Methodology and story pages may use commissioned editorial photography with consent, because the image supports the Buffalo Projects narrative rather than proving a listing fact.
- Every image record needs alt text, origin/source URL, permission status, crop focal point and verification date.

## Prompt set

All eight frames used the attached Map prototype as the visual reference and the built-in image generator in `ui-mockup` mode. Each prompt required one horizontal section, warm eggshell/ink/clear-blue continuity, refined soft-tech material, implementation-readable hierarchy, image-led composition, no purple AI effects, no fake metrics and no invented product claims. Section-specific prompts asked for map discovery; employer-led Jobs; host-led Events; verified Places; planned accountless Open Cohort; mixed search and dense-location navigation; source methodology; and the honest incubator direction. Two generated states were corrected before preservation: Open Cohort rail selection and off-palette active colors in search.
