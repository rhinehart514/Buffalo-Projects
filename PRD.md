# Buffalo Projects — Product Requirements Document

**Version:** 1.0  
**Last updated:** 2026-05-01

---

## What It Is

Buffalo Projects is a proof-of-work platform for builders. Your work is the resume — the platform auto-generates a public project page from your GitHub commits, product launches, customer reviews, and other real evidence. No templated portfolios. No self-reported skills. Just shipped work.

---

## Who It's For

| User Type | What They Want | How They Use It |
|-----------|----------------|-----------------|
| **Solo builders** | A living portfolio that updates itself | Connect GitHub/Square/etc → projects auto-populate → share proof page |
| **Cohort builders** | Accountability + network + rapid shipping | Join 5-week program → weekly deliverables → pod feedback → demo day |
| **Operators** | Showcase automations and workflows | Build portfolio projects → document impact → prove modern ops skills |
| **Employers** | Find builders who ship, not claim | Browse directory → see verified work → reach out or post opportunities |
| **Partners** (universities, accelerators) | Source or support builders | Post opportunities → run cohorts → track outcomes |

---

## First Session (Solo Builder)

1. **Land on `/`** — Hero: "Your work is the resume." See a featured builder's live project page embedded.
2. **Click "Claim your project page"** → `/signup`
3. **Enter email, password, handle** (real-time availability check) → Account created
4. **Redirect to `/dashboard`** — Empty state: "Add your first project"
5. **Click "Add project"** → Modal: Title, description, optional GitHub repo
6. **Connect GitHub** (optional) → OAuth → Recent commits appear as work entries
7. **View `/b/[handle]`** — Public proof page is live. Share it.

Total time: under 90 seconds to a live page.

---

## Sitemap

```
/                           Home — hero + featured builders + proof stats + how it works
├── /signup                 Create account (email/password + handle)
├── /signin                 Sign in (email/password or LinkedIn)
├── /join/[token]           Cohort invite redemption
│
├── /b/[handle]             Public builder proof page
│   ├── Hero (avatar, name, one-liner, social links)
│   ├── Projects grid (live URLs, screenshots, metrics)
│   ├── Journey (milestones: shipped/learned/next)
│   ├── Work log (GitHub commits, releases, reviews)
│   ├── Vouches (testimonials with context)
│   └── Contact CTA
│
├── /b/[handle]/[project]   Single project deep-dive
│   ├── Cover image + live URL
│   ├── Description + metrics
│   ├── Linked work entries
│   ├── Collaborators
│   └── Evidence bindings (GitHub, Square, Instagram, etc.)
│
├── /b/[handle]/edit        Builder's public page preview/edit (auth required)
│
├── /opportunities          Public opportunity board
│   ├── Filter: type, tags
│   └── /opportunities/[id] Single opportunity + apply
│
├── /vouch/[token]          External vouch submission form
├── /invite/[token]         Cohort or project invite landing
│
├── /dashboard              Authenticated builder cockpit
│   ├── Overview (profile strength, recent activity, quick actions)
│   ├── /dashboard/projects
│   │   ├── Project list + add new
│   │   ├── /dashboard/projects/new
│   │   └── /dashboard/projects/[id] — Edit project details
│   ├── /dashboard/log      Work log (all entries, add manual)
│   ├── /dashboard/profile  Edit handle, bio, social links, privacy
│   ├── /dashboard/integrations  Connect GitHub, LinkedIn, Square, GBP
│   ├── /dashboard/opportunities  Saved opportunities, applications
│   ├── /dashboard/settings Account settings, API keys, notifications
│   └── /dashboard/cohort   (Cohort members only)
│       ├── Week view + deliverables
│       ├── Pod members + standups
│       └── Session schedule
│
├── /operator               Operator portal (partner universities)
├── /employer               Employer portal (job posters)
├── /university             University partner admin
│
├── /admin                  Platform admin
│   ├── Builders list + moderation
│   ├── Opportunities approval queue
│   ├── Cohort management
│   ├── Chapter management
│   └── Analytics dashboard
│
├── /legal/terms            Terms of service
├── /legal/privacy          Privacy policy
└── /offline                Offline fallback
```

---

## Core Objects

### Builder
The person. Has a handle (`@jacob-rhinehart`), profile info, and owns projects.

| Field | Type | Notes |
|-------|------|-------|
| `uid` | string | Firebase Auth UID |
| `handle` | string | Unique, URL-safe |
| `name` | string | Display name |
| `email` | string | Private |
| `mode` | `solo` \| `cohort` \| `alumni` | Enrollment status |
| `track` | `builder` \| `operator` \| `creator` \| `explorer` | Cohort track |
| `avatarUrl` | string? | Profile photo |
| `bio` | string? | One-liner |
| `oneLiner` | string? | Tagline for proof page |
| `privacy` | `public` \| `link` \| `private` | Page visibility |
| `githubStats` | object? | Synced GitHub data |
| `socialLinks` | object? | Twitter, LinkedIn, GitHub, website |
| `createdAt` | timestamp | |
| `lastActiveAt` | timestamp | |

### Project
A thing the builder shipped. Appears on their proof page.

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | Auto-generated |
| `builderId` | string | Owner UID |
| `title` | string | Project name |
| `description` | string | What it is |
| `projectUrl` | string? | Live URL |
| `githubRepoUrl` | string? | Source code |
| `coverImageUrl` | string? | Hero image |
| `metricLabel` | string? | "Users", "Revenue", etc. |
| `metricValue` | string? | "1,200", "$5k MRR" |
| `privacy` | `public` \| `link` \| `private` | |
| `evidenceBindings` | object? | GitHub repo, Square category, Instagram handle |
| `collaborators` | array? | Other builders on this project |
| `order` | number | Display order |
| `createdAt` | timestamp | |
| `lastActiveAt` | timestamp | |

### Milestone
Shipped/learned/next checkpoints. Feed the "Journey" section.

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | |
| `builderId` | string | |
| `projectId` | string? | Optional project link |
| `shipped` | string | What you shipped |
| `learned` | string | What you learned |
| `next` | string | What's next |
| `evidenceLinks` | string[]? | URLs to proof |
| `photoUrls` | string[]? | Attached images |
| `source` | string? | `manual`, `github`, `agent-draft` |
| `publishedAt` | timestamp? | When made public |
| `createdAt` | timestamp | |

### WorkEntry
Atomic evidence item. GitHub commit, release, review, manual log.

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | |
| `builderId` | string | |
| `projectId` | string? | Auto-linked via repo URL |
| `source` | enum | `github_commit`, `github_release`, `gbp_review`, `manual`, etc. |
| `title` | string | Commit message, release name, or note |
| `annotation` | string? | Builder's note |
| `visibility` | `public` \| `private` | |
| `dateKey` | string | `2026-05-01` for grouping |
| `occurredAt` | timestamp | When work happened |
| `createdAt` | timestamp | When logged |

### Vouch
Testimonial from someone who worked with the builder.

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | |
| `builderId` | string | |
| `projectId` | string? | Optional project link |
| `token` | string | For external submission URL |
| `authorName` | string? | Voucher's name |
| `authorRole` | string? | "Engineering Manager at X" |
| `relationship` | string? | "Mentor", "Client", "Teammate" |
| `contribution` | string? | What the builder did |
| `outcome` | string? | Why it mattered |
| `text` | string? | Free-form testimonial |
| `createdAt` | timestamp | |
| `completedAt` | timestamp? | When submitted |

### Opportunity
Jobs, internships, grants, events posted by partners.

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | |
| `title` | string | |
| `organization` | string | Company/org name |
| `type` | enum | `internship`, `job`, `grant`, `mentorship`, `event` |
| `description` | string | |
| `link` | string | Apply URL |
| `deadline` | string? | |
| `tags` | string[] | Skills, industries |
| `active` | boolean | |
| `featured` | boolean? | |
| `createdAt` | timestamp | |

### Cohort
5-week accelerator program.

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | |
| `chapterId` | string | Geographic chapter |
| `name` | string | "Spring 2026" |
| `slug` | string | `spring-2026` |
| `status` | `upcoming` \| `active` \| `completed` | |
| `startDate` | timestamp | |
| `endDate` | timestamp | |
| `weeks` | number | Usually 5 |
| `tracks` | array | `builder`, `operator` |
| `builderIds` | string[] | Enrolled builders |
| `podSize` | number | Target pod size (4) |

### Pod
Peer accountability group within a cohort.

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | |
| `name` | string | |
| `cohortId` | string | |
| `leadUid` | string? | Pod lead |
| `memberUids` | string[] | |
| `accountabilityPairs` | array | Paired members |

---

## Integrations

| Source | What It Pulls | How It Maps |
|--------|---------------|-------------|
| **GitHub** | Commits, releases, languages, stars | → WorkEntry (`github_commit`, `github_release`) |
| **LinkedIn** | Profile data (zip import) | → Builder fields, endorsements |
| **Square** | Orders, catalog, reviews | → WorkEntry (`square_order`) |
| **Google Business Profile** | Reviews, performance metrics | → WorkEntry (`gbp_review`), GBPStats |
| **Instagram** | Posts, metrics | → WorkEntry (`instagram_post`) |
| **Substack** | Posts, subscribers | → WorkEntry (`substack_post`) |

Bindings are configured per-project: "This project syncs from `user/repo` on GitHub."

---

## Cohort Program (5 Weeks)

| Week | Builder Track | Operator Track | Deliverable |
|------|---------------|----------------|-------------|
| 1 | Problem selection, pitch | Operator toolkit, portfolio direction | Validated problem + pitch video |
| 2 | Build sprint | Vibe coding, agent workflows | Live MVP / working tool |
| 3 | Distribution, first users | Automation, GEO, analysis | 10 real users / workflow + brief |
| 4 | Iterate, growth systems | Portfolio build sprint | Updated product / deployed project |
| 5 | Demo day prep + demo | Storytelling + showcase | Presentation + published showcase |

Pod standups, accountability pairs, mentor office hours throughout.

---

## Key Flows

### Connect GitHub
1. Dashboard → Integrations → "Connect GitHub"
2. OAuth redirect → GitHub authorizes
3. Callback → `/api/github/callback` stores encrypted token
4. Background sync → Fetches repos, commits, languages, releases
5. Work entries created for recent commits
6. Dashboard shows commit graph

### Request a Vouch
1. Dashboard → Vouches → "Request vouch"
2. Modal: Enter voucher's email
3. System sends email with `/vouch/[token]` link
4. Voucher fills form (relationship, contribution, outcome, text)
5. Vouch appears on builder's proof page

### Apply to Opportunity
1. `/opportunities` → Browse/filter
2. Click opportunity → `/opportunities/[id]`
3. Click "Apply" → Requires auth
4. Modal: Optional message
5. Application submitted → Org sees in their portal

### Join Cohort
1. Receive invite email with `/join/[token]`
2. Sign up or sign in
3. Token redeemed → Builder added to cohort
4. Dashboard shows cohort view: week, pod, deliverables, sessions

---

## Privacy Model

| Setting | What It Means |
|---------|---------------|
| `public` | Appears in directory, indexed by search |
| `link` | Accessible via URL, not in directory |
| `private` | Only visible to owner |
| `encrypted` | (Future) End-to-end encrypted |

Builders control: page visibility, directory listing, work log visibility, individual project privacy.

---

## Scoring & Signals

### Profile Strength
Checklist of completeness:
- [ ] Avatar uploaded
- [ ] Bio filled
- [ ] At least one project
- [ ] GitHub connected
- [ ] At least one vouch
- [ ] At least one milestone

### Evidence Scoring (Future)
Weight different evidence types by verifiability:
- GitHub commits (highest — cryptographic proof)
- Releases, reviews
- Manual entries (lowest — self-reported)

---

## Admin Capabilities

- **Builder moderation:** Suspend, unsuspend, view any profile
- **Opportunity queue:** Approve/reject community-submitted opportunities
- **Cohort management:** Create cohorts, assign pods, manage curriculum
- **Chapter management:** Create chapters, assign chapter leads
- **Vouch moderation:** Flag/remove abusive vouches
- **Analytics:** Active builders, cohort completion rates, opportunity engagement

---

## API Surface (Server Routes)

```
/api/builder                POST create, GET me
/api/builder/me/*           Profile, projects, milestones, vouches, work entries
/api/builder/scores         Profile strength calculation
/api/builders/[uid]         Public builder data
/api/github/connect         OAuth initiate
/api/github/callback        OAuth complete
/api/github/sync            Manual sync trigger
/api/opportunities          CRUD, apply, flag
/api/vouch                  Create link, submit vouch
/api/admin/*                Moderation endpoints
/api/cohort/*               Cohort management
/api/cron/*                 Scheduled jobs (sync, notifications)
```

---

## Technical Stack

- **Framework:** Next.js 15 (App Router)
- **Database:** Firebase Firestore
- **Auth:** Firebase Auth + LinkedIn OAuth
- **Storage:** Firebase Storage (avatars, screenshots)
- **Hosting:** Vercel
- **Email:** Resend
- **Rate limiting:** Upstash Redis
- **Analytics:** PostHog
- **Design system:** Custom (dark glassmorphism, Geist/Inter, tokens in `@/tokens`)

---

## Success Metrics

| Metric | Target | Why It Matters |
|--------|--------|----------------|
| Time to live page | < 90s | Activation speed |
| Profiles with ≥1 project | > 80% | Core value delivery |
| GitHub connection rate | > 60% | Evidence quality |
| Vouches per builder (avg) | ≥ 2 | Social proof |
| Cohort completion rate | > 75% | Program effectiveness |
| Opportunity applications | Growing weekly | Network value |
| Profile shares | Tracking | Distribution signal |

---

## What's Not Built

- **Chat/messaging** — Not a social network. Use LinkedIn/email.
- **Job board search for employers** — v2. Currently invite-only employer access.
- **AI-generated content** — Milestones can be agent-drafted but must be human-approved.
- **Resume export** — The page IS the resume. Share the URL.
- **Skill assessments** — Work is the assessment. No quizzes.

---

## Design Principles

1. **Work is the resume.** Every feature should surface real work, not claims.
2. **Proof page is the product.** Everything else serves that page.
3. **Builders come first.** Platform exists to make builders look good.
4. **Automatic > manual.** Integrations beat self-reporting.
5. **Dense over sparse.** Show more signal, less chrome.
6. **Dark, professional, confident.** Not playful. Not startup-cute.
