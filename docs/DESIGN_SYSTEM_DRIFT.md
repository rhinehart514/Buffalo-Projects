# Design System Drift Notes

Status: active
Last updated: 2026-05-18

## Purpose

This file records intentional exceptions from automated UI drift checks. Anything listed here should be narrow, reviewed, and revisited when the relevant surface is redesigned.

## Current Intentional Exceptions

### `apps/web/src/lib/scoreDecayEmail.ts`

The drift audit reports hardcoded colors in this file.

Decision: accepted for now.

Reason:

- This is inline HTML email, not an app UI surface.
- Email clients require literal, inline-safe color and spacing styles more often than tokenized Tailwind classes.
- The current goal is to prepare app and public web surfaces for UI/UX redesign; email theming should be handled in a separate email-token pass.

Acceptance boundary:

- This exception applies only to email HTML templates.
- App routes, public pages, reusable UI components, and shared style/token files should not add hardcoded route-local palettes.
- If email templates expand, create email-safe semantic constants or an email token helper instead of copying more literal colors.

## Current Drift Gate

`pnpm --dir apps/web lint:colors` is acceptable when:

- arbitrary radius is `0`
- suppressed focus style is `0`
- native control focus coverage missing is `0`
- remaining hardcoded colors are only documented email-template exceptions

## Route-Local Surface Drift

The evidence-workspace cleanup moved shared primitives and the highest-leverage
send/create/signal/project-workspace/settings/source flows toward `Surface`,
`Card`, row, readiness, and sendability primitives. The authenticated app route
clusters that previously carried the old `rounded-* border border-glass-border
bg-glass-fill` recipe have been retired.

Current app/component grep leaves only the explicit glass material implementation:

- `apps/web/src/components/ui-next/Surface.tsx` keeps the opt-in `glass`
  variant.
- `apps/web/src/components/ui-next/GlassCard.tsx` remains as a legacy explicit
  glass component.

Target shape:

- Repeated panels should use `Surface` or `Card` instead of spelling
  `rounded-* border border-glass-border bg-glass-fill`.
- Object rows should use row primitives instead of side borders or ad hoc
  icon cells.
- Glass/blur should remain explicit supporting material, not the default
  surface language.
