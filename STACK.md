# Buffalo Projects design stack

Status: decided 2026-08-10.

`DESIGN.md` owns the accepted product and visual direction. `PRIMITIVES.md`
owns component behavior. This file owns the implementation foundation that
serves those decisions.

## Product boundary

The current public product is one invitation and one completed action: a
Buffalo or Western New York visitor understands the planned Open Cohort,
registers interest, and sees an honest saved result.

The inherited workspace remains available, but it does not set the technical
shape, payload, providers, navigation, motion, analytics, or install behavior
of the Open Cohorts path.

Do not add a second web framework, CMS, community platform, design library,
dashboard, or AI surface before repeated sessions reveal a need that earns it.
In particular, the previously proposed Astro split is cancelled. A framework
migration does not improve the current participant result.

## Runtime foundation

| Layer            | Decision                                                                                 |
| ---------------- | ---------------------------------------------------------------------------------------- |
| Runtime          | Node 24 LTS, pnpm 10                                                                     |
| Application      | Next.js App Router, React 19, TypeScript                                                 |
| Hosting          | Vercel                                                                                   |
| Data             | Firestore through the server-only Firebase Admin SDK                                     |
| Contracts        | Zod schemas shared through workspace packages                                            |
| Email            | Nodemailer through a managed transactional SMTP provider                                 |
| Abuse protection | same-origin validation, honeypot, deterministic deduplication, optional Upstash limiting |
| Tests            | Vitest, Firebase emulator/rules tests, and focused Playwright journeys                   |

The public page is static and server-first. The interest form is its only
required client island. Authentication, analytics, service-worker
registration, smooth scrolling, global state, query adapters, toast systems,
and motion orchestration are route-scoped to inherited surfaces that use them.

## Visual foundation

Buffalo Projects deliberately has two registers.

### Open Cohorts public register

- **World:** a loud workshop-door notice leading to a calm working room.
- **Type:** Mona Sans Variable for display, facts, labels, fields, and actions.
- **Color:** the authored `editorial` DTCG token group: warm snow, ink,
  structural gray, muted copy, and one cobalt mass.
- **Composition:** CSS Modules own page-specific editorial structure and
  responsive composition.
- **Controls:** small owned React primitives provide accessible field and
  action behavior; Tailwind utilities map semantic states onto those
  primitives.
- **Motion:** native CSS only, and only for focus, hover, or a real state
  change. No Framer Motion, view-transition provider, smooth-scroll runtime,
  or ambient animation ships on the intake path.

### Inherited workspace register

- **World:** true-black evidence environment.
- **Type:** Geist Sans; Geist Mono only for commands, paths, IDs, and machine
  values.
- **Color:** the generated neutral, blue, amber, and red token families.
- **Density:** compact workspace spacing and restrained signals.
- **Motion:** Motion v12 and native View Transitions may orchestrate real state
  changes. Lenis remains route-scoped. Every path respects reduced motion.

The public cobalt register must not leak into workspace chrome, and the dark
workspace runtime must not wrap the public invitation.

## Source-of-truth graph

```text
src/tokens/source/*.tokens.json
          │
          │  pnpm tokens:build
          ▼
Style Dictionary
    ├── generated TypeScript colors
    ├── generated CSS variables
    └── Tailwind v4 @theme values
          │
          ├── CSS Modules: product-specific composition
          └── CVA + Tailwind: reusable component states
```

Token files under `src/tokens/generated` and generated CSS files are outputs,
never editing surfaces. Product values are authored in DTCG JSON. Semantic
TypeScript exports give metadata and non-CSS consumers the same values.

## Component foundation

- Components are owned in `apps/web/src/components`.
- [Base UI](https://base-ui.com/react/overview/quick-start) is the default
  headless behavior layer. Use its existing package for checkbox, select,
  combobox, dialog, drawer, dropdown menu, switch, tabs, tooltip, and related
  accessible control behavior before evaluating another primitive suite.
- CVA owns meaningful component variants.
- Tailwind v4 utilities express token-backed component states.
- CSS Modules own unique editorial layout and visual composition.
- Radix Slot remains an implementation detail for polymorphic composition; it
  is not a second behavior layer.
- `cmdk` remains the specialist command-search engine. It does not become the
  implementation for ordinary selects, menus, or comboboxes.
- Sonner remains the one ephemeral toast system. Inline result and error copy
  still takes precedence when feedback belongs to a specific control or row.
- Phosphor, consumed through the semantic `Icon` primitive, is the canonical
  product icon family. Existing Lucide imports are migration debt, not a
  license to mix icon grammars in one surface.
- Ladle is the isolated primitive/state workshop. `/design` remains the
  composed judgment surface. Storybook would duplicate those roles and is not
  part of this stack.

Do not import the full `@/components/ui` barrel from the public intake island.
Import the exact primitive modules so unrelated motion, toast, dialog, and
workspace code cannot enter its client bundle.

## External dependency boundary

The design library is not a collection of hand-drawn substitutes for solved
interaction problems, but it also does not inherit a package for every visual
idea. External code owns difficult interaction mechanics. Buffalo-owned
components own product language, token mapping, composition, and truthful
states.

### Consolidate before adding

| Current overlap                                          | Decision                                                                                                                                                                                                                                   | Removal gate                                                                                                                |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Vaul drawer + Base UI dialog primitives                  | Fit-test and migrate the inherited drawer to [Base UI Drawer](https://base-ui.com/react/components/drawer), then remove Vaul. Base UI now provides gestures, snap points, and virtual-keyboard handling without a second primitive family. | The activity drawer passes keyboard, focus-return, escape, overlay, drag, snap, narrow viewport, and reduced-motion checks. |
| Phosphor semantic icon primitive + direct Lucide imports | Migrate direct imports to the semantic Phosphor map, then remove Lucide.                                                                                                                                                                   | The required icons exist, retain recognizable meaning at 16–20 px, and no surface mixes families.                           |
| `axe-playwright` + Playwright                            | Prototype migration to Deque's official [`@axe-core/playwright`](https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright), then replace the third-party adapter if the existing sweep remains readable and stable.      | The current public-route sweep produces equivalent violations, exclusions, and CI failure behavior.                         |
| Motion + `next-view-transitions` + Lenis                 | Motion remains the component/state motion layer. Keep route transitions and smooth scrolling only on an inherited journey that demonstrates a visible benefit; otherwise remove them rather than making them design-library defaults.      | Desktop and narrow journey comparison shows no loss of orientation, scroll restoration, or reduced-motion behavior.         |
| Paper shader + token/CSS surfaces                        | Keep the shader only for the existing evidence-presence behavior while that behavior remains part of the inherited workspace. Do not use it as design-library decoration or public atmosphere.                                             | The inherited presence state has an equally legible static or CSS treatment, or the product behavior is retired.            |

### Add only when a real journey earns it

| Candidate                                                                  | Earned only by                                                                                                                                      | Current decision                                                                                                            |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| [`@tanstack/react-table`](https://tanstack.com/table/latest/docs/overview) | A real operator needs controlled sorting, filtering, grouping, selection, pagination, or column state across a non-trivial record set.              | Defer. Current admin lists do not justify a table engine.                                                                   |
| [`@tanstack/react-virtual`](https://tanstack.com/virtual/latest)           | Measured DOM or rendering cost from a long list/table, with an explicit focus and screen-reader strategy.                                           | Defer. Do not bundle it pre-emptively with table work.                                                                      |
| [`@dnd-kit/react`](https://dndkit.com/react)                               | A user must directly reorder or regroup persistent objects and keyboard interaction is specified alongside pointer interaction.                     | Defer. No current product journey requires sorting by drag.                                                                 |
| React Hook Form or another form engine                                     | A multi-step or repeated-field form shows state, validation, and performance complexity that native React state plus Zod no longer handles clearly. | Defer. Existing forms are small.                                                                                            |
| A charting package                                                         | People must compare multiple quantitative series with axes, legends, tooltips, and accessible tabular equivalents.                                  | Defer. The current small product-specific graph does not earn a chart framework.                                            |
| Another primitive suite, styled kit, or Storybook                          | Base UI or Ladle fails a named behavior in a reproducible fit test.                                                                                 | Reject by default. Do not add React Aria, Ark, a Radix suite, shadcn package output, or Storybook for visual variety alone. |

Before adding a design dependency:

1. name the person, trigger, interaction, state set, responsive behavior, and
   accessibility requirement it must satisfy;
2. check whether the installed Base UI, cmdk, Sonner, Motion, CSS, or browser
   platform already owns that behavior;
3. build the smallest realistic Ladle fit test, including disabled, error,
   empty, loading, keyboard, narrow, and reduced-motion states that apply;
4. inspect bundle and maintenance cost, license, release activity, React/Next
   compatibility, and server/client behavior; and
5. adopt one owner for the behavior and remove the package it supersedes.

Mobbin and similar reference sources are evidence for interaction patterns,
not runtime dependencies and not a source of product claims. Borrow the
behavioral idea, verify it against Buffalo Projects' real journey, and express
it through the local tokens and component API.

## Proof standard

For the Open Cohorts path, completion requires:

- the production build succeeds;
- the launch assertions and focused intake tests pass;
- the page payload excludes Firebase client auth, analytics, service-worker
  registration, Zustand, Lenis, Motion, Sonner, Nuqs, and view transitions;
- desktop and narrow rendered states are inspected;
- registration success, optional planning, preserved-input error recovery,
  keyboard focus, consent, and unsubscribe behavior are exercised.

A build proves compilation and bundle boundaries. It does not replace rendered
inspection or a real session with participants.
