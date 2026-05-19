# UI / UX / IA / VA Package Research

Last updated: May 19, 2026

## Context

Buffalo Projects is already on a modern Next.js 15, React 18, Tailwind 3, Radix, `ui-next`, `cva`, `lucide-react`, `framer-motion`, `vaul`, `sonner`, `nuqs`, `zod`, `zustand`, `visx`, PostHog, Ladle, Playwright, and axe stack.

The repo's current product direction is also clear: Buffalo should feel like a calm evidence workspace, not a generic SaaS dashboard. The strongest package moves should support the loop:

```text
capture -> compile -> repair -> publish -> send -> learn
```

That means package choices should improve workflow clarity, proof density, command speed, accessibility, and public share quality. They should not introduce a new visual kit that fights the existing `ui-next` primitives.

## Recommendation

Do not adopt a large visual component framework. Keep Buffalo's own design system as the product identity layer, use Radix/shadcn-style primitives selectively, and add a small set of headless workflow packages where they unlock product behavior.

The highest-leverage shortlist:

1. `cmdk` for command-first IA.
2. `react-hook-form` + `@hookform/resolvers` for dense project editing and approval flows.
3. `@tanstack/react-table` for project, evidence, source, signal, and operator rows.
4. Use existing `nuqs` more deliberately for route/search/filter state.
5. Use existing PostHog more deliberately for activation and evidence-workflow analytics.
6. Use Next.js built-in OG image generation / `@vercel/og` patterns for public project share cards.
7. Keep existing Radix + `vaul` as the interaction primitive base; only add more Radix primitives when needed.

## Package Decisions

| Area | Package | Current status | Decision | Why it fits Buffalo |
| --- | --- | --- | --- | --- |
| UI foundation | Radix Primitives | Partially installed | Keep / extend incrementally | Accessible, unstyled primitives match the existing component-system approach. Add missing primitives such as tooltip, popover, tabs, select, checkbox, progress, and hover-card only when a real Buffalo component needs them. |
| UI source layer | shadcn/ui | Not a dependency | Use as source-code pattern, not visual identity | shadcn's open-code model fits the repo's ownership posture. Copy patterns only after translating them into `ui-next` tokens and Buffalo workflow primitives. |
| UI alternative | React Aria Components | Not installed | Consider only for advanced collection widgets | Strong accessibility, i18n, selection, and collection behavior. Avoid mixing with Radix unless Buffalo needs complex combobox/listbox/tree/table interactions Radix does not cover cleanly. |
| UI alternative | Base UI | Not installed | Watch / spike later | Promising unstyled accessible primitives from the Radix/Floating UI/MUI lineage, but npm currently reports `1.0.0-rc.0`; do not migrate core UI during the v1 redesign. |
| IA / command | `cmdk` | Not installed | Adopt | A command menu maps directly to Buffalo's "Now" concept: search projects, add receipt, connect source, send project, open trust gap, or jump to reviewer-ready actions. |
| IA / URL state | `nuqs` | Installed | Standardize | Use for query-driven tabs, filters, sort, selected project, drawer state, signal slices, and public profile filters so deep links preserve context. |
| UX / forms | `react-hook-form` + `@hookform/resolvers` | Not installed | Adopt for complex editing | Best fit for project workshop forms, evidence edits, SendKit, source settings, approval/reject forms, and vouch requests. Pair with existing Zod schemas. |
| UX / data rows | `@tanstack/react-table` | Not installed | Adopt when rows become interactive | Buffalo's docs already prefer dense operational rows over card grids. TanStack Table gives sorting, filtering, grouping, row selection, pagination, and column visibility without imposing visuals. |
| UX / server state | `@tanstack/react-query` | Not installed | Consider after Firebase/API state gets noisy | Useful if `useAppData`, source sync, signals, and project mutations become hard to reason about. Not needed for the first visual redesign if current data flow is stable. |
| UX / drag-reorder | `@dnd-kit/core` | Not installed | Trial only when reordering matters | Useful for evidence priority, proof timeline, milestone order, and SendKit arrangement. Do not add drag-and-drop for decorative card rearranging. |
| UX / file intake | `react-dropzone` | Not installed | Consider for evidence uploads | Good for screenshot, PDF, demo image, and artifact intake if upload UX becomes central. Keep native file input if the flow stays simple. |
| Motion | `framer-motion` / `motion` | `framer-motion` installed | Keep one animation layer | Motion for React is the current package direction, but Buffalo already has Framer Motion. Avoid running both. Migrate only if there is a broader motion cleanup. |
| Visual analytics | `visx` | Installed | Keep for bespoke proof/signal views | Better fit than generic chart kits when charts need to look like Buffalo evidence objects. Signals should drive next action, not become chart-first. |
| Visual analytics | `recharts` | Not installed | Avoid unless speed beats bespoke design | Easy React charts, but likely pushes Buffalo toward generic dashboard language. Use only for simple internal/operator charts where custom `visx` is overkill. |
| Visual architecture | `@xyflow/react` | Not installed | Later, for source/evidence graph only | Strong for node-based evidence maps or source provenance diagrams. Too much for v1 unless the product explicitly needs an inspectable graph. |
| Visual assets / share | Next OG / `@vercel/og` | Next includes App Router OG path | Adopt for public pages | Public projects need high-quality social cards. This improves distribution without changing the app's visual system. |
| Analytics | PostHog | Installed | Use more intentionally | Track activation and trust-workflow events: first receipt added, project approved, evidence attached, trust gap repaired, project published, project sent, signal acted on. |

## What To Avoid

- Do not add MUI, Chakra, Ant Design, Tremor, Flowbite, or DaisyUI as a visual layer. They will make Buffalo look like a bought dashboard instead of a product-native evidence workspace.
- Do not adopt Magic UI, Aceternity, or broad animated block packs as runtime dependencies. If a pattern is useful, copy the idea and rebuild it with Buffalo tokens.
- Do not replace `ui-next` with shadcn wholesale. Buffalo already has product-specific primitives: `WorkspaceShell`, `Rail`, `Composer`, `EvidenceRow`, `ReadinessGate`, `TrustGapCard`, `SendKit`, `SignalNextAction`, and `SourceHealthRow`.
- Do not introduce drag-and-drop, graphs, or chart kits unless the interaction changes a real decision the user can make.

## IA Package Implications

Buffalo's authenticated IA should stay:

```text
Now -> Projects -> Sources -> Use -> Signals
```

Package support by space:

- Now: `cmdk`, existing `ProjectComposer`, existing `nuqs`.
- Projects: `react-hook-form`, `@tanstack/react-table`, existing `vaul` drawer.
- Sources: `@tanstack/react-table`, existing Radix dropdown/dialog, possible `@xyflow/react` later for provenance.
- Use: `react-hook-form`, OG/share-card generation, existing `sonner`.
- Signals: existing `visx`, PostHog events, `nuqs` filters.
- Settings: `react-hook-form` + Zod, not a custom form system.

## Visual Architecture Direction

The startup feel should come from:

- a command-first Now surface;
- dense but calm rows;
- fast drawers that preserve task context;
- visible provenance, readiness, privacy, and approval states;
- crisp empty/loading/error states;
- keyboard-first shortcuts and focus behavior;
- public project pages that generate credible share previews.

The startup feel should not come from:

- dark glass dashboards;
- neon gradients;
- generic bento grids;
- decorative motion;
- social proof that is not real;
- chart grids above the primary project action.

## First Implementation Order

1. Add `cmdk` and build a Buffalo command surface for `/app`.
2. Add `react-hook-form` + `@hookform/resolvers` and standardize project/evidence edit forms around Zod.
3. Add `@tanstack/react-table` once Projects/Sources/Signals need sorting/filtering/row selection beyond hand-built rows.
4. Add OG image routes for `/b/[handle]` and `/b/[handle]/[project]`.
5. Instrument PostHog events for the full evidence loop.
6. Trial `@dnd-kit/core` only if evidence ordering becomes part of the workflow.
7. Revisit React Aria/Base UI only if Radix/shadcn-style primitives cannot support a complex collection interaction cleanly.

## Source Notes

- Radix Primitives: accessible, unstyled, incrementally adoptable design-system primitives. https://www.radix-ui.com/primitives/docs/overview/introduction
- shadcn/ui: open-code component distribution system, not a traditional component library. https://ui.shadcn.com/docs
- React Aria: unstyled accessible components with behavior, interaction, and styling hooks. https://react-aria.adobe.com/getting-started
- Base UI: unstyled accessible React components; currently best treated as watch/spike material. https://base-ui.com/
- TanStack Table: headless table logic with no DOM/styles imposed. https://tanstack.com/table/latest/docs/overview
- TanStack Query: server-state fetching/caching/sync layer. https://tanstack.com/query/latest/docs/framework/react/overview
- nuqs: type-safe URL search param state for React/Next. https://nuqs.dev/
- dnd kit: extensible drag/drop/sort/reorder toolkit with accessibility/performance emphasis. https://dndkit.com/
- Motion for React: current successor direction for Framer Motion-style React animation. https://motion.dev/docs/react
- cmdk: command menu React component that can also act as an accessible combobox. https://github.com/dip/cmdk
- React Hook Form: form state and validation with performance, UX, DX, native HTML validation, and Zod resolver support. https://github.com/react-hook-form/react-hook-form
- Vercel OG: dynamic social card generation from HTML/CSS. https://vercel.com/docs/og-image-generation
- React Flow: node-based editors and interactive diagrams for later evidence/provenance maps. https://reactflow.dev/
- Recharts: composable React charting library, useful mainly for simple/internal charts. https://recharts.github.io/en-US/
