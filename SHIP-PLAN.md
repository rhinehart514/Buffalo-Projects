# Ship Plan — UI/UX/IA/VA

Synthesized from 10-agent stochastic audit + 4-agent, 3-round debate.

## Verdict

Cut dead weight, install an ESLint hex-literal guardrail, fix Opportunity Detail (cold-entry point), then touch each core-loop screen exactly once: data → boundaries → tokens/forms/icons. Landing polish last. No separate token-audit pass — the ESLint rule plus one-pass-per-screen replaces it.

## Sequence

### 1. Cut dead routes and stubs (one commit)

- [ ] Delete `app/(employer)/` route group
- [ ] Delete `app/(university)/` route group
- [ ] Delete `app/(authenticated)/dashboard/cohort/`
- [ ] Delete `app/(authenticated)/dashboard/log/` (only linked from `OwnerToolbar.tsx:91` — remove link)
- [ ] Delete `app/(authenticated)/dashboard/notifications/` — remove from `sidebar-dock.tsx` NAV_ITEMS
- [ ] In `app/(authenticated)/dashboard/integrations/IntegrationsScreen.tsx`: remove the 9–10 "coming soon" provider cards (Vercel, Linear, Discord, LinkedIn, Calendly, Notion, Slack configure, Portfolio). Keep GitHub only.
- [ ] Remove `DEMO_PROJECTS` const from `app/(authenticated)/dashboard/projects/ProjectsScreen.tsx:65-127`
- [ ] Remove any orphan references in `app/sitemap.ts`, `AdaptiveNav`, `PublicNav`
- [ ] `grep` for `/employer`, `/university`, `/dashboard/cohort`, `/dashboard/log`, `/dashboard/notifications` across the repo — remove residual links

### 2. Install ESLint token guardrail

- [ ] Add rule to `eslint.config.mjs` that errors on bare hex literals (`#[0-9a-fA-F]{3,8}`) and `rgba(...)` inside `className`/`style` in `app/**` and `src/components/**`
- [ ] Allow-list: `src/tokens/**`, `tailwind.config.ts`, `globals.css`
- [ ] Check `eslint-color-audit.mjs` — may already exist, just not wired into config
- [ ] Run once, confirm it catches current violations (don't fix yet — just confirm detection)
- [ ] Add as pre-commit check via lefthook

### 3. Opportunity Detail — full pass (cold-entry)

File: `app/(public)/opportunities/[id]/page.tsx`

External shared links land here before users hit the dashboard. First impression.

- [ ] Wire real Firestore data (remove shadcn `bg-card`/`border-border` scaffolding)
- [ ] Glass treatment: `rgba(255,255,255,0.024)` fill, `rgba(255,255,255,0.063)` border, 56px blur, 20px radius (per DESIGN.md)
- [ ] Type chips: replace raw Tailwind (`bg-blue-500/10`, `emerald-500/10`, `rose-500/10`) with `@/tokens` semantic
- [ ] Loading state (`loading.tsx`) and error boundary (`error.tsx`) in same folder
- [ ] `not-found.tsx` for invalid IDs
- [ ] Wire "Notify me" email input from `OpportunitiesScreen.tsx:497-503` to a real endpoint (or remove the button until backed)
- [ ] Replace all hex literals with `@/tokens` — ESLint rule verifies

### 4. Core loop — one pass per screen

**Order within each pass:** data → boundaries → tokens/forms/icons. Don't split these into separate sprints.

#### 4a. Dashboard (`app/(authenticated)/dashboard/`)

- [ ] Verify all widgets wire to real data (no fake arrays)
- [ ] Loading/error boundaries
- [ ] Replace hex with `@/tokens`
- [ ] Tabler → Lucide (1.5px stroke)
- [ ] Retire `GRADIENT_BG` copy-paste; move to token

#### 4b. Projects (list + detail)

- [ ] `ProjectsScreen.tsx`: confirm `DEMO_PROJECTS` is gone; real empty state
- [ ] Fix `/dashboard/projects/new` — route doesn't exist (referenced at `ProjectsScreen.tsx:533`); either build it or change the link
- [ ] Project detail: loading/error/not-found
- [ ] Replace hex with `@/tokens`
- [ ] Lucide

#### 4c. Profile (`/b/[handle]` + edit)

- [ ] Resolve the TODO at `app/(public)/b/[handle]/page.tsx:289` — Activity section is half-done (GitHub-only)
- [ ] Edit surface visual parity with dashboard glass
- [ ] Loading/error/not-found
- [ ] Tokens + Lucide

#### 4d. Vouches (`/vouch/[token]`)

- [ ] Retire `--pen-*` CSS vars — unify to one form idiom (shadcn + `@/tokens`)
- [ ] Loading/error
- [ ] Tokens + Lucide

### 5. Residual forms and icons

- [ ] `app/(auth)/signin/screen.tsx` + `signup/screen.tsx` — retire `--pen-*` vars, apply glass + `@/tokens`
- [ ] Settings: persist 2FA + login-notification toggles; flesh out Billing tab or cut it
- [ ] Settings: fix duplicate `/dashboard/integrations` vs settings `integrations` tab — pick one canonical
- [ ] Messages: remove or wire Video/Pencil/Attachment button handlers
- [ ] Admin: apply glass treatment to `AdminDashboard.tsx` count cards (currently bare `text-yellow-400`/`-green-400`/`-red-400`)
- [ ] Full `grep @tabler/icons-react` → replace with `lucide-react` (1.5px stroke)
- [ ] Full `grep` for `IconSparkles` → delete per global no-AI-slop rule

### 6. Landing polish

- [ ] `app/(public)/home/HomeScreen.tsx`: unify to `#0A0D14` background (currently `#050505` + emerald/indigo/purple gradients)
- [ ] Align typography + radii with DESIGN.md (cards 20px, buttons 12px, rows 14px)
- [ ] Tokens + Lucide

### 7. Verification

- [ ] `npm run check:deep` clean
- [ ] ESLint hex rule reports zero violations across survivors
- [ ] Playwright smoke: cold-link into Opportunity Detail → land on Profile → browse Projects → sign in → Dashboard → all screens render without demo data or dead links
- [ ] Sitemap (`app/sitemap.ts`) reflects actual surfaces

## Remaining tradeoffs

**Order within each per-screen pass: data-first vs boundaries-first.**
Data first. Real data surfaces the real loading/empty/error states. Boundaries built against demo data get redone.

**Dashboard before Projects?**
Yes. Dashboard is authenticated-user daily path. Establish the pattern there first, then expand outward to shared URLs.

## Out of scope (defer)

- Feature flags for Notifications / Cohort / full Integrations — ship them when real, not as stubs
- `/employer` + `/university` B2B surfaces — revisit when there's a revenue path
- Mobile responsive audit
