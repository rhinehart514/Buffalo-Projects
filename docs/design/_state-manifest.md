# _state-manifest.md — rendered-state grounding for the completion workflow

> Captured 2026-06-15/16 from the live local server at `http://localhost:3000`.
> **Important environment fact:** the running `:3000` server is pointed at
> **production data**, not the emulator (verified: `/b/jacobrhinehart/json` → 200
> with real founder data; `/b/dev-builder/json` and `/b/buffalo-projects/json` →
> 404 even after re-seeding the emulator with 20 builders). Therefore:
> - **Public surfaces** below are real live renders → screenshots are ground truth.
> - **Authenticated `/app*` surfaces** could NOT be live-rendered (prod data, no
>   creds, and the founder's server must not be disrupted). Their *intent* is
>   captured via the static prototype `/design/app-prototype`; their *current*
>   state must be judged from source (`page.tsx` + components).
> - `/b/[handle]` is grounded on the real `/b/jacobrhinehart` (founder's page —
>   public but projects are private, so it renders sparse/near-empty: that IS the
>   current honest state of the record surface).

Screenshots live in `docs/design/_state-shots/`. Read the PNG to judge the
rendered surface; read the `page.tsx` to judge the current code.

| # | Surface | Route | Screenshot (real render) | Code entry | Notes on current state |
|---|---------|-------|--------------------------|-----------|------------------------|
| 1 | Landing | `/` | `01-landing.png` | `apps/web/app/(public)/page.tsx` | Live. Editorial hero + composer. Judge against "what you could become". |
| 2 | Join (the wow) | `/join` | `02-join.png` | `apps/web/app/(auth)/join/page.tsx` | Live. Paste-first. The synthesis reveal is the #1 craft moment. |
| 3 | Agents | `/agents` | `03-agents.png` | `apps/web/app/(public)/agents/page.tsx` | Live. The machine reading your record. |
| 4 | Developers | `/developers` | `04-developers.png` | `apps/web/app/(public)/developers/page.tsx` | Live. CLI/MCP/JSON reference. |
| 5 | Record (you send) | `/b/[handle]` | `05-record-jacobrhinehart.png` | `apps/web/app/(public)/b/[handle]/page.tsx` | Live via real `/b/jacobrhinehart`. Renders SPARSE (founder projects private). The "stranger believes they ship in 3s" surface. |
| 6 | App (intent) | `/app` | `06-app-prototype.png` | `apps/web/app/(authenticated)/app/page.tsx` | **Prototype render** (`/design/app-prototype`). Current `/app` not live-renderable. Judge intent from shot, current state from code. Known: `RecordHero.tsx` ships a 30px header over a grid-cols-3 MetricTile band (the banned grid-of-equals). |
| 7 | Synthesis (intent) | `/join` reveal | `07-synthesis-prototype.png` | `apps/web/app/(public)/design/synthesis/page.tsx` | **Prototype render** of the synthesis reveal. The intended wow. |
| 8 | Design system | `/design` | `08-design-showcase.png` | `apps/web/app/(public)/design/page.tsx` | Live (heavy; nav timed out but rendered). The rendered proof of the primitive system. |
| 9 | Sign in | `/signin` | `09-signin.png` | `apps/web/app/(auth)/signin/page.tsx` | Live. Restraint anchor. |
| 10 | Sign up | `/signup` | `10-signup.png` | `apps/web/app/(auth)/signup/page.tsx` | Live. Restraint anchor. |
| 11 | Events | `/events` | `11-events.png` | `apps/web/app/(gtm)/events/page.tsx` | Live. Severed GTM asset (headerless). |
| 12 | Privacy | `/legal/privacy` | `12-privacy.png` | `apps/web/app/(public)/legal/privacy/page.tsx` | Live. Restraint anchor. |
| 13 | Targets | `/targets` | `13-targets.png` | `apps/web/app/(gtm)/targets/page.tsx` | Live. GTM opportunity-routing surface. |
| 14 | CLI login | `/cli/login` | `14-cli-login.png` | `apps/web/app/cli/login/page.tsx` | Live. Utility. |

## Surfaces grounded on CODE ONLY (no live shot — judge from source)

| Surface | Route | Code entry | Why no shot |
|---------|-------|-----------|-------------|
| Project page | `/b/[handle]/[project]` | `apps/web/app/(public)/b/[handle]/[project]/page.tsx` | Needs a published project; prod founder projects private. |
| App project | `/app/[projectId]` | `apps/web/app/(authenticated)/app/[projectId]/page.tsx` | Authed, prod data. Use `06-app-prototype.png` for intent. |
| New project | `/app/projects/new` | `apps/web/app/(authenticated)/app/projects/new/page.tsx` | Authed. |
| Opportunities | `/app/opportunities` | `apps/web/app/(authenticated)/app/opportunities/page.tsx` | Authed. BETA earned-match surface. |
| Settings | `/app/settings` | `apps/web/app/(authenticated)/app/settings/page.tsx` | Authed. Sources move OUT to /app per IA. |
| Admin | `/admin` | `apps/web/app/(authenticated)/admin/page.tsx` | Authed + role. |
| Terms | `/legal/terms` | `apps/web/app/(public)/legal/terms/page.tsx` | Restraint; mirror of privacy. |
| Offline | `/offline` | `apps/web/app/offline/page.tsx` | PWA fallback. |
| Vouch | `/vouch/[token]` | `apps/web/app/(public)/vouch/[token]/page.tsx` | Needs a token. Trust on-ramp. |
| Invite | `/invite/[token]` | `apps/web/app/(public)/invite/[token]/page.tsx` | Needs a token. |
| LinkedIn cb | `/linkedin-complete` | `apps/web/app/(auth)/linkedin-complete/page.tsx` | OAuth callback. |

## Agent-facing (judge by vocabulary coherence, not pixels)
- JSON twin: `/b/[handle]/json` — live, returns 200 for jacobrhinehart.
- MCP server (~23 tools): `apps/mcp/` — tool names ARE the IA.
- CLI (`buffalo`): `apps/cli/` — terminal door, same vocabulary.

## Shared primitives (the dependency roots)
- `apps/web/src/components/ui-next/` — Bento, Display, Card, Surface, RecordHero,
  Row, Composer (inline on landing today), DropField (WIP). **No `RecordCard`
  exists** (verified in `index.ts`) — the missing shared object the spine needs.
- Tokens: `apps/web/src/tokens/source/*.tokens.json` → `pnpm tokens:build`.
