# Interface audit

## Route job

`/design` is an internal UI-foundation workbench. Its one job is to let a designer or engineer inspect, operate, compare, and understand the Buffalo Projects system. It should begin with live controls and a real specimen, not persuade someone that a design system exists.

## Existing stack

- Next.js 15, React 19, TypeScript, Tailwind 4, CSS Modules, and authored CSS-variable tokens.
- Base UI, Radix-backed shadcn registry components, Framer Motion, Lucide and Phosphor icons.
- General Sans is loaded globally through Fontshare's official API; the legacy local Clash Display file remains only for historical compatibility and is not loaded.
- Source tokens live in `apps/web/src/tokens/source` and are generated with `pnpm tokens:build`; semantic TypeScript mappings already exist under `src/tokens/semantic`.
- The route is a client-side showcase with deterministic fixture content and Playwright coverage.

## Preserve

- The route's inspectable, non-indexed status and its role as the shared-component proof surface.
- Existing accessible Buffalo controls and the actual shadcn registry components already added to `src/components/ui`.
- Real repository inventory, token values, responsive testing conventions, reduced-motion checks, and the ready/working/result state specimen.
- Warm eggshell, near-black ink, clear Buffalo blue, and the rule that blue represents meaningful activity.
- The generated-token pipeline; generated outputs must not be hand-edited.

## Generic or misleading now

- Floating capsule navigation establishes a landing page before work begins.
- Eyebrow statuses, oversized headline, explanatory paragraph, and two CTAs repeat a venture template.
- A wallpaper grid pretends to be an alignment system without controlling the composition.
- A giant blue sphere consumes attention but encodes no product state.
- A translucent specification card has no layer relationship to inspect.
- Repeated marketing sections force the same wide-container rhythm on unlike information.
- Numbered sections, uppercase microcopy, nested rounded panels, and default pill styling compete with the actual component states.
- A single General Sans family is the deliberate temporary register: hierarchy comes from scale, weight, spacing, and composition rather than switching typefaces.

## Where identity comes from

The strong identity is latent in the repository rather than the rendered route: public-benefit product truth, source attribution, project continuity, winter field colors, the contrast between public warmth and technical precision, and a meaningful blue signal. The redesigned route should make that information architecture visible.

## Component-library overreach

The current route lets rounded buttons, chips, cards, and pill filters dictate composition. Those components should keep behavior and state, while a Buffalo-owned field/rail/frame/inspector grammar determines hierarchy. Structural regions do not inherit control radii.

## Highest-leverage structural change

Replace the scrollable marketing page with a continuous operating field: a persistent system rail, a live central specimen viewport, and a contextual inspector that stays connected to the selected object. Documentation becomes evidence inside or below that workbench, not the opening act.
