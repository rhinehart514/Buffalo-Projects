# Component polish — September 4, 2026

Implemented locally after Jacob clarified that the immediate objective was component reskinning and a more finished production experience. This is a refinement of the existing warm-surface, ink-type, blue-action direction, not an adopted new product direction.

## Changes

- Shared buttons: tighter type and restrained edge depth; continuation actions use the shared primitive.
- Shared fields: more readable placeholders and subtle inset depth. Search retains a single enclosing field surface.
- Segmented controls: selection thumb now measures against the inset track, with balanced padding and 44px mobile options.
- Results: wider desktop rail, larger text, two-line titles, clearer vertical spacing, and full-width copy when a record has no identity image.
- Inspector: stronger title hierarchy, consistent spacing, real imagery only, and a clear full-width source action. Removed conflicting global geometry that placed its close button beneath navigation.
- Interaction repairs: map-layer action focuses the selected radio; empty Saved events explain how to return to results.

## Evidence and limits

Reviewed the changed Events experience and working-room form in the T3 Code collaborative browser at desktop and phone widths, including field focus, radio selection, result selection, and inspector dismissal. Independent Chromium journeys also prove pointer dismissal, keyboard selection, Escape, focus restoration, overflow, and Saved recovery.

The production build passed in an isolated preview copy. All 41 focused component tests passed; all three Chromium journeys passed against both development and the production build. TypeScript, targeted ESLint, stylelint, formatting, and whitespace checks passed. The built Events preview is available locally at http://localhost:3104/events.

`pnpm check` and `pnpm lint:anti-slop` stop on the existing `anti-slop/no-unknown-parameters` finding in `apps/web/src/organizations/capabilities.ts`. The design-system verification engine passes, but existing experimental layout pages trigger 18 hardcoded-color and 11 native-control findings. Those files were outside this change.

The broader audit remains at `design-ux-audit-2026-09-04.md`. Search specificity and mobile result allocation remain product/interaction decisions; this polish does not resolve them. Authenticated workspace surfaces were not comprehensively audited.
