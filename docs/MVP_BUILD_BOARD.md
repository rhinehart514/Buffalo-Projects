# Buffalo Projects – 10-Day MVP Build Board

## MVP Goal & Guardrails

- Deliver wedge: public project page → mentor triage → qualified intro in under 10 minutes of builder effort.
- Preserve defaults: `visibility = private`, `license = ARR`, blueprinting opt-in only.
- Optimize for single builder or builder+mentor flows; cohorts expressed as groups, not separate silos.
- Async-first: artifact + structured feedback beats chat. No general chat, no leaderboards.
- Hard success criteria: publish flow <10 min, mentor leaves 3 notes <5 min, intro offer end-to-end <2 min, lead identifies top 5 at-risk <60 s.

## Track 0 – Platform Foundations (Day 0-1)

**Stories**

- Bootstrap Next.js App Router skeleton (or migrate from Vite) with shared layout shell (top bar + optional left rail).
- Stand up Firebase Auth + Firestore + Storage clients with env validation and local emulators.
- Implement TanStack Query + Zustand store integration for session/user context.
- Seed feature flags (mentor mode, blueprinting, digests) via remote config or local stub.

**API / Infra**

- `/api/auth/session` proxy to Firebase for SSR-side Auth context.
- `/api/projects` CRUD (thin pass-through to Firestore; enforce owner default visibility).
- Error logging wired to Sentry with DSN gating.

**Acceptance**

- New repo install runs `npm run dev` and serves authenticated + unauthenticated states.
- Visiting protected route redirects to `/signin` without flicker (SSR aware).
- Unit tests cover config guardrails (missing env throws actionable error).

**Dependencies**

- Decide migration path (Vite → Next.js) before Day 1 ends. If deferring migration, document rationale + compatibility plan.

## Track 1 – Builder Canvas & Autosave (Day 1-3)

**Stories**

- `/studio/new` creates draft project (ARR, private, owner = user).
- Canvas blocks: Title, One-liner, Problem, Solution, Audience (rich text), Asks (chips), Evidence strip (file/url paste), Updates micro-log (Append-only list).
- Right rail: publish gate checklist, comments preview (count + CTA), AI summary button (stub ok).
- Autosave every 10 s or on blur with optimistic “Saved” toast.

**API**

- `POST /api/projects` → create draft.
- `PATCH /api/projects/:id` → upsert canvas fields, manage evidence metadata, append updates.
- `POST /api/evidence` (storage upload broker) returns signed URL and Firestore doc stub.

**Acceptance**

- Builder completes required fields, adds featured evidence, and sees publish gate tick off.
- Autosave survives refresh (draft reloads with persisted data).
- Evidence upload handles image + Loom link; invalid file surfaces friendly error.

**Tests**

- Unit: publish gate validator (requires one-liner + featured evidence + ≥1 ask).
- Integration: autosave queue flushes on navigation; failed save retries with backoff.

## Track 2 – Public Project Profile & Publish Gate (Day 2-4)

**Stories**

- `/p/:slug` SSR page with copy-protected sections (Problem/Solution/Audience read-only, proof chips, updates timeline).
- Publish modal enforces gate, selects visibility + license toggle, surfaces blueprint opt-in.
- Snapshot download as PDF (placeholder acceptable; print-ready layout with header metadata).
- Intro request CTA sends masked message (store in Firestore, notify owner via email later).

**API**

- `POST /api/projects/:id/publish` → validates gate, sets slug, visibility, license, blueprint flag.
- `GET /api/public/projects/:slug` → SSR fetch; respects visibility.
- `POST /api/projects/:id/request-intro` → stores intro request (status `offered`).

**Acceptance**

- Private projects 404 on public route; published ones render SSR with og:image meta.
- Blueprint toggle hidden unless owner opts in; shows correct badge.
- Request intro form acknowledges submission, throttled per user/project.

**Tests**

- Integration: publish flow from draft → public route.
- Accessibility: tab order + aria labels on publish modal, intro form.

## Track 3 – Mentor Mode Discovery (Day 3-5)

**Stories**

- `/mentor` route gated by `isMentor` flag; displays filter panel (stage, asks, tags, proof, last updated buckets, Buffalo affiliation).
- Card grid with shortlist + leave note quick actions, time-to-skim indicator.
- Saved filter → digest subscription toggle (stub email).
- Empty states for no projects found and first-time mentors.

**API**

- `GET /api/mentor/feed?filters` → returns scored cards.
- `POST /api/mentor/shortlist` → persists shortlist entry.
- `POST /api/comments` with `promptTag` from mentor note composer.
- Ranking service scaffolding with `score = freshnessDecay ...`.

**Acceptance**

- Mentor toggles filters and sees results update without reload.
- Shortlisted project persists and surfaces in `/mentor?tab=shortlist`.
- 60-second note submission creates comment with mentor visibility defaulting to project owner.

**Tests**

- Unit: ranking helper respects freshness + staleness penalties.
- Integration: filter persistence, shortlist add/remove, note submission flow.

## Track 4 – Structured Comments & Intro Offers (Day 4-6)

**Stories**

- Project internal view supports comment threads with prompt tags (Risk/Next/Resource/Bug), resolve/pin controls, helpful counter.
- Review mode (`mode=review`) focused layout with comment composer defaults.
- Intro offers: mentor can offer intro from card or project page; builder can accept to reveal contact kit.
- Nudge log entry when intro accepted (future automation hook).

**API**

- `POST /api/comments`, `PATCH /api/comments/:id` (resolve/pin), `POST /api/comments/:id/helpful`.
- `POST /api/offers`, `POST /api/offers/:id/accept`.
- Notifications queued via Cloud Functions stub (log entry ok for MVP).

**Acceptance**

- Comment visibility respects role (private instructor notes hidden from mentors).
- Accepting intro shows masked email / link kit and writes audit trail.
- Helpful count increments once per user.

**Tests**

- Unit: role guard utility for comment visibility.
- Integration: intro offer flow from offer → accept.

## Track 5 – Groups, Lead Overview & Nudges (Day 5-8)

**Stories**

- `/groups` list with join/create (join code + invite).
- `/groups/:id/overview` lead table with key metrics (Last update, Has demo, Ask status, unresolved comments, stage, checkpoint progress).
- Checkpoints defined per cohort; lead can mark Pass/Needs with note.
- Bulk nudge composer (stale/noDemo/noAsk) logging events.
- Digest composer (`/groups/:id/digest`) drag-and-drop 3–5 projects, send preview.

**API**

- `POST /api/groups`, `POST /api/groups/:id/join`.
- `GET /api/groups/:id/overview` aggregated metrics.
- `POST /api/groups/:id/checkpoints`, `PATCH /api/groups/:id/checkpoints/:key/status`.
- `POST /api/groups/:id/nudge` → enqueues emails/logs `NudgeEvent`.
- `POST /api/digests` → stores digest content + marks sent.

**Acceptance**

- Lead sees at-risk ordering (<60 s to identify from table).
- Bulk nudge records events and surfaces confirmation banner.
- Digest publish generates sharable link + email log (stub).

**Tests**

- Unit: checkpoint status reducer.
- Integration: overview filters, bulk nudge path, digest creation happy path.

## Track 6 – Discovery Gallery & Collections (Day 7-9)

**Stories**

- `/projects` gallery with filters (stage, asks, tags, groups, time) and default sort using ranking helper.
- `/collections/:slug` curated lists with curator attribution; creation tool accessible via Create menu.
- Search modal `/search` with projects, people, groups results (fuzzy).
- Weekly digest public page `/digest/:id`.

**API**

- `GET /api/projects?filters` with ranking.
- `POST /api/collections`, `GET /api/collections/:slug`.
- `GET /api/search?q`.
- `POST /api/digests` reused (public flag for optional sharing).

**Acceptance**

- Gallery renders server-side for SEO, client hydrates filters without full reload.
- Collection updates immediately reflect added/removed projects.
- Search returns results with fuzzy match and tag boost.

**Tests**

- Unit: search scoring helper.
- Integration: filter + sort combination, collection CRUD, digest publish view.

## Track 7 – Integrations & Ops (Day 9-10)

**Stories**

- Slack webhook for newly public projects and mentor notes (stub to console if no key).
- Email templates for magic-link invites, mentor digest, intro offers, bulk nudge.
- OG image service stub (Next.js route handler generating static card).
- Admin flag toggles (mentor mode, blueprinting) with feature flag UI.
- Data retention + rate limiting checks (basic Firestore rules + Cloud Function guard).

**Acceptance**

- New public project triggers Slack webhook (or logged fallback).
- Magic-link invite emails render with correct scopes.
- Feature flag toggle updates client experience without redeploy.

**Tests**

- Unit: rate limit guard, OG image handler snapshot.
- Integration: email template smoke tests via render function.

## Data Model & Collections Checklist

- `users`: mentor flag, domains, createdAt.
- `projects`: ownerId/type, slug, oneLiner, stage, asks[], tags[], proof{}, featuredEvidenceId, visibility, license, allowBlueprint.
- `evidence`: projectId, kind, src, caption, featured.
- `updates`: projectId, kind, body, tag, createdAt.
- `comments`: projectId, authorId, body, promptTag, helpfulCount, pinned, resolved, visibility.
- `groups`: name, kind, joinMode, defaultVisibility, leadIds, memberIds.
- `checkpointStatus`, `introOffers`, `nudgeRules`, `nudgeEvents`, `collections`, `digests`.
- Rules: default visibility private/group; publish to public writes sanitized doc; blueprint flag required for clone endpoints (future).

## Testing Matrix

- **Unit (Vitest)**: publish gate validator, ranking helper, role guards, checkpoint reducers, rate limiting.
- **Component**: canvas autosave, evidence uploader, mentor card actions, overview table.
- **Integration (Vitest + MSW)**: publish flow, comment lifecycle, intro offer flow, bulk nudge pipeline, digest compose.
- **E2E (Playwright)**:
  - Builder: `/studio/new` → publish → `/p/:slug`.
  - Mentor: filter + shortlist + leave note.
  - Intro: offer → accept contact kit.
  - Lead: overview triage, bulk nudge, digest send.
  - Discovery: gallery filter + search + collection highlight.
- **Accessibility**: axe on publish modal, mentor filters, overview table, public profile.

## Observability & KPIs Wiring

- Log events: project_published, mentor_note_created, intro_offer_offered/accepted, bulk_nudge_sent, digest_published.
- Analytics timers: time_to_publish (draft start → publish), mentor_action_duration, lead_triage_time.
- Dashboard cards for TTFN, return update rate, stale suppression, nudge effectiveness, digest CTR.

## Daily Beat (Suggested)

- **Day 0-1**: Foundations, auth, data model scaffolding.
- **Day 1-3**: Builder canvas + autosave + evidence.
- **Day 2-4**: Publish gate + public profile.
- **Day 3-5**: Mentor mode filters + shortlist + notes.
- **Day 4-6**: Structured comments + intro offers.
- **Day 5-8**: Groups overview + nudges + digest.
- **Day 7-9**: Discovery gallery + collections + search.
- **Day 9-10**: Integrations, email/slack hooks, polish, test sweep.
