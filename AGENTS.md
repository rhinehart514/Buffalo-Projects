# AGENTS.md

Buffalo Projects helps Buffalo / WNY builders learn and ship together. The matched cohort is the product center; the record is the proof left behind, and work entries are the record's atomic unit.

## Authority

Code, tests, and rendered behavior own the current implementation. `MISSION.md` and `POSITIONING.md` own the product head; `STRATEGY.md` and `structure.md` own the model; `FORWARD.md` owns current decisions and order.
`DOMAIN.md` owns data and privacy rules, `WORK-SPEC.md` owns record vocabulary, `DESIGN.md` plus `PRIMITIVES.md` own UI direction, and `gtm-context.md` owns GTM.

## Commands

| Command | Use |
| --- | --- |
| `pnpm dev` | Run the web app. |
| `pnpm build` | Verify the basic environment, build, then generate the sitemap. |
| `pnpm typecheck` | Typecheck all workspaces; MCP generation runs first. |
| `pnpm test` | Run web unit tests with coverage. |
| `pnpm test:e2e` | Run Playwright. |
| `pnpm check:deep` | Run the local quality gate; this excludes Playwright. |
| `pnpm emulators` / `pnpm seed:emulator` | Run and seed local Firebase services. |

## Never

- Do not add an open feed, social graph, generic directory, passive event calendar, or templatable city/school surface.
- Do not make builder work public without the builder choosing it.
- Do not add a third owner API namespace beside `/api/builder/*`.
- Do not restore deferred browse or programs UI without a strategy change.

## Ask first

- Ask before adding an integration, a top-level route family, or a duplicate singular/plural API surface.
- Ask before changing onboarding or privacy defaults; builder and project creation paths currently disagree.
- Ask before extracting a shared Firebase adapter package; Firebase I/O belongs to the web app unless another runtime genuinely needs it.

## Invariants

- Lead with the cohort. The record is proof and substrate, not the headline.
- Recent grads are the product wedge; UB and campus builders are the first distribution door, not the product ceiling.
- Intake stays artifact-agnostic and GitHub remains optional.
- Use **Buffalo Projects** in product copy, not “Buffalo.”
- Owner operations live under `/api/builder/*`; public-safe reads live under `/api/builders/*`. `/api/opportunities` is canonical; `/api/targets` is legacy.
- Public serialization is explicit. Adding a field to `Builder` does not make it public.
- External and webhook writes are idempotent on stable provider references.
- Event surfaces must create participation and route builders into the room.
- For UI work, follow `DESIGN.md` and `PRIMITIVES.md`, then render the actual local route before calling the change done.

## Gotchas

- `createBuilder` defaults to public while `/api/auth/join` writes private.
- Project schema and service defaults are private while the owner API defaults omitted privacy to link.
- Discovery UI is deferred, but settings, APIs, indexing, and MCP substrate remain.
- Active legacy names include `NotificationPreference.email.coachDrafts` and `Builder.evidenceTrack`.
- Environment truth lives in `apps/web/.env.example` and `apps/web/scripts/verify-env.mjs`.
- A tool-resolution hook failure may be checked manually; a real lint, type, or test failure must not be bypassed.
