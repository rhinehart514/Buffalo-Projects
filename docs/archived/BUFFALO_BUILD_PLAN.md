# Buffalo Projects — Build Plan

> Created: March 23, 2026
> Target: Cohort 1 launch in ~2 weeks (~April 7, 2026)
> Source: 9 research threads consolidated

## The Product in One Sentence

Buffalo is a living project page that auto-updates from your actual work — the 5-week cohort manufactures the artifact, then the platform keeps it alive.

## Design Principles

1. **You build, we prove.** Zero manual work after initial setup. The platform generates project automatically.
2. **The project page is the product.** Everything else (cohort, dashboard, opportunities) exists to make the project page better.
3. **No empty states for visitors.** Sections with no data are invisible to external viewers. The builder sees guidance.
4. **3.2 seconds.** Recruiters decide in 3.2 seconds. Identity → tags → first project must be visible in that window.
5. **Works for everyone.** A nurse's before/after photo is as valid as a developer's deployed app.

---

## Information Architecture

### Public Pages (indexed, schema markup)

| Route                   | Purpose                     | Status                                 | Schema                 |
| ----------------------- | --------------------------- | -------------------------------------- | ---------------------- |
| `/`                     | Landing page                | RESHAPE — project-page-forward framing | WebSite + Organization |
| `/program`              | 5-week overview             | RESHAPE — update dates/copy            | —                      |
| `/curriculum/builder`   | Builder track week-by-week  | KEEP — update dates                    | —                      |
| `/curriculum/operator`  | Operator track week-by-week | KEEP — update dates                    | —                      |
| `/apply`                | Application form            | RESHAPE — update dates, copy           | —                      |
| `/opportunities`        | Opportunity feed            | KEEP                                   | JobPosting per item    |
| `/builders`             | Builder directory           | RESHAPE — add activity pulse, filters  | ItemList               |
| `/b/[handle]`           | Project page hub            | RESHAPE — major layout revision        | ProfilePage + Person   |
| `/b/[handle]/[project]` | Individual project page     | **NEW**                                | CreativeWork           |
| `/cohorts/[id]`         | Cohort showcase             | **NEW**                                | ItemList               |
| `/mentor`               | Mentor profiles             | KEEP                                   | —                      |

### Auth Pages

| Route     | Purpose                          | Status                                            |
| --------- | -------------------------------- | ------------------------------------------------- |
| `/signin` | Sign in                          | KEEP                                              |
| `/signup` | Sign up                          | KEEP                                              |
| `/join`   | Post-acceptance account creation | RESHAPE — add handle claim, GitHub connect, photo |

### Authenticated Pages (not indexed)

| Route                 | Purpose                 | Status                                      |
| --------------------- | ----------------------- | ------------------------------------------- |
| `/dashboard`          | Builder home (3 states) | RESHAPE — pre-launch / active / post-cohort |
| `/dashboard/pod`      | Pod view                | RESHAPE — add effort signals                |
| `/dashboard/settings` | Profile + integrations  | **NEW**                                     |
| `/edit/[code]`        | Workspace editor        | KEEP                                        |
| `/admin`              | Admin panel             | KEEP                                        |

### New API Routes

| Route                      | Purpose                            | Priority      |
| -------------------------- | ---------------------------------- | ------------- |
| `/api/github/connect`      | GitHub OAuth flow                  | During cohort |
| `/api/github/webhook`      | Receive push events                | During cohort |
| `/api/monitor/check`       | CRON: ping builder URLs            | During cohort |
| `/api/builder/metric`      | Update single metric field         | During cohort |
| `/api/builder/testimonial` | Generate vouch link, receive vouch | During cohort |
| `/api/cohorts/[id]`        | Public cohort data                 | Launch        |
| `/api/analytics/views`     | Track project page views           | Post-launch   |
| `/api/builder/projects`    | CRUD for individual projects       | Launch        |

---

## Project Page Layout Spec (`/b/[handle]`)

Single scroll. Sections hide when empty (external viewers). Owner sees guidance for empty sections.

### Section 1: Identity (above the fold)

```
[Photo]  Name
"Building [one-liner]"
[Cohort 1 · Spring 2026] [Builder Track]
Tags: Next.js · Firebase · Healthcare · Operations
Active 3 days ago                          [See live project ↗]
```

- Photo: 80px circle
- Name: text-2xl font-bold
- One-liner: text-sm text-white/55, editable
- Cohort badge: small pill, expandable on hover/click to show "Completed 5 milestones, Demo Day presenter"
- Tags: auto-detected from GitHub repo OR manually added (for operators). Blue pills, max 6 visible + "+N more"
- Activity indicator: small muted text. Derived from last commit, last milestone, last metric update.
- Primary CTA: "See live project ↗" (if URL exists) OR "View milestones" (if no URL). Single button, visually dominant.
- Mobile: photo + name + one-liner + badge + tags. CTA sticky at bottom.

### Section 2: Live Project / Impact Evidence

**For code builders (has URL):**

```
┌──────────────────────────────────┐
│  [Auto-screenshot of live site]  │  🟢 Live
│  last deploy: 2 days ago         │
└──────────────────────────────────┘
Tech stack: Next.js · Firebase · Tailwind
[Try it ↗]  [View on GitHub]
```

**For operators (no URL):**

```
┌────────────────┐  ┌────────────────┐
│  [Before photo] │  │  [After photo]  │
│  Week 1         │  │  Week 5         │
└────────────────┘  └────────────────┘
Impact: Wait times reduced 40% · 45 min saved/nurse/shift
```

- Auto-screenshot: weekly refresh via headless browser or screenshot API
- Site status: green/yellow/red dot from UptimeRobot API
- Tech stack: auto-detected from GitHub repo (specfy/stack-analyser)
- Before/after: pulled from Week 1 and Week 5 milestone evidence uploads
- Evidence displayed INLINE, never in modals

### Section 3: Vouches (contextual endorsement)

```
"Watched them go from zero to 50 users in 4 weeks."
— Jane D., Cohort 1 Mentor

"This onboarding redesign saved our team 10 hours a week."
— Dr. Smith, Department Head
```

- Max 2 visible. If more, "See all N vouches" link.
- Each vouch: quote text + name + role/relationship
- Positioned AFTER live project (endorses the work above)
- Vouch creation: builder sends a link, recipient writes 1-2 sentences. No auth required to vouch.

### Section 4: The Journey (milestones)

```
WEEK 1 · Orientation + Problem Selection
  Shipped: Validated problem statement with 5 user interviews
  Learned: The pain point is scheduling, not communication
  Evidence: [interview notes screenshot] [pitch video]

WEEK 2 · Build Sprint
  Shipped: Live MVP at scheduler.app
  Learned: Users want weekly view, not daily
  Evidence: [screenshot] [URL]

... through Week 5
```

- Chronological, Week 1→5
- Each milestone: shipped/learned/next + inline evidence
- Evidence: photos, screenshots, links rendered inline (not behind clicks)
- Collapsible: show shipped line + evidence thumbnails by default, expand for learned/next
- For solo builders: numbered milestones without week labels

### Section 5: Metrics (verified only)

```
METRICS
Users: 120      Hours saved: 47/month      Revenue: $2,400 MRR
```

- Only shown if builder has set at least one metric
- Single number fields, updatable in 10 seconds
- If connected to Stripe (future): verified badge next to revenue
- Hide entirely if no metrics set

### Section 6: Body of Work (accomplished builders)

```
ALSO BUILT
┌──────────────────────────────────┐
│  Company A · CEO · Acquired 2020 │  → /b/[handle]/company-a
│  Company B · CTO · $2M ARR      │  → /b/[handle]/company-b
│  Company C · Advisor             │  → /b/[handle]/company-c
└──────────────────────────────────┘
```

- Each venture: name, role, outcome, link to project sub-page
- Reverse chronological
- Collapsible if 5+ ventures
- Hidden entirely for new builders with one project

### Section 7: Mentored (ecosystem leaders)

```
MENTORED
8 builders · 5 shipped · Cohort 1
[View mentee project pages →]
```

- Auto-generated from platform data
- Links to mentee project pages
- Hidden if not a mentor

### Footer

```
[Buffalo Projects · Spring 2026 · View cohort →]
```

- Cohort link to /cohorts/spring-2026
- Embeddable badge code available to builder (in settings)

### OG Image (auto-generated)

1200x630px. Contents:

- Builder photo (left)
- Name + one-liner (center)
- Cohort badge (top right)
- Top 3 skill tags
- Buffalo Projects branding (bottom)
- Dark background matching site theme

---

## Project Sub-Page Spec (`/b/[handle]/[project-slug]`)

Deeper dive into a single project. Linked from the project page hub.

```
← Back to [Name]'s project page

[Project Name]
[One-paragraph description]
[Tags: Next.js · Firebase · etc.]

[Live site screenshot — full width]
🟢 Live · [Try it ↗] · [GitHub ↗]

THE STORY
[Milestone 1: what was shipped, what was learned]
[Milestone 2: ...]
[Evidence gallery: screenshots, photos, links — inline]

METRICS
[Project-specific numbers]

BUILT BY
[Builder name + photo → link to project page hub]
[Collaborator names → links to their project pages]

VOUCHES
[Testimonials specific to this project]
```

- Schema: CreativeWork with datePublished, creator, description
- OG image: project screenshot + name + builder name

---

## Dashboard Spec (3 States)

### State 1: Pre-Launch (accepted, cohort not started)

```
Welcome, [Name]. Cohort 1 starts [date].

SET UP YOUR PROJECT PAGE
[ ] Claim your handle: buffaloprojects.com/b/________
[ ] Upload a photo
[ ] Connect GitHub (optional)
[ ] Write your one-liner

PREVIEW YOUR CURRICULUM
Week 1: Orientation + Problem Selection → [peek]
Week 2: Build Sprint → [peek]
...

YOUR POD
You'll be matched with 4-5 builders working on similar things.
Pod assignments go out [date].

[Countdown: 12 days until kickoff]
```

### State 2: Active (during cohort, Weeks 1-5)

```
WEEK 2 · Build Sprint                    [2 of 5]
Ship the smallest useful MVP with fast, practical tooling.

What will you ship this week, and when?
[Implementation intention prompt]

[Submit milestone]  or  [Open your project →]

YOUR POD
3 of 5 submitted this week              [View pod →]

PROJECT PAGE PREVIEW
[Mini preview of /b/[handle] as it currently looks]
[View your project page →]

TIMELINE (right sidebar or below on mobile)
✓ Week 1: Orientation
● Week 2: Build Sprint ← You are here
○ Week 3: Distribution
○ Week 4: Iterate
○ Week 5: Demo Day
1 milestone to go until halfway          [Goal gradient]
```

### State 3: Post-Cohort (completed)

```
YOUR PROJECT PAGE IS LIVE
[Large preview card of /b/[handle]]
[Share →]  [Edit →]  [Get embed code]

Your project page was viewed 14 times this week.
2 people from [Company] visited.

KEEP IT ALIVE
[Connect GitHub] — auto-updates your tech stack and activity
[Set a URL to monitor] — we'll check if your site is still live
[Update your metric] — Hours saved: ___

OPPORTUNITIES MATCHED TO YOU
[3 matched opportunities based on tags]

COMMUNITY
[This week: 4 milestones shipped across builders]
```

---

## Navigation Spec

### Public (not signed in)

```
[Buffalo]   Program   Builders   Opportunities   [Sign in]   [Apply →]
```

### Authenticated (during cohort)

```
[Buffalo]   Dashboard   Builders   Opportunities   [/b/handle]   [▾ User]
```

### Authenticated (post-cohort)

```
[Buffalo]   Project Page   Builders   Opportunities   [▾ User]
```

### Editor mode

```
[← Dashboard]   [Sign out]     (floating pill)
```

---

## Build Phases

### PHASE 1: Pre-Launch (before Cohort 1 starts) — ~2 weeks

**Must-have for launch:**

1. [ ] Update `/apply` — fix dates, copy for Spring 2026 cohort
2. [ ] Build pre-launch dashboard state — curriculum preview, setup prompts, countdown
3. [ ] Reshape `/join` — add handle claim, photo upload, GitHub connect prompt
4. [ ] Reshape `/b/[handle]` project page — new layout order (identity → project → vouches → journey → metrics)
5. [ ] Add skill/domain tags to project page hero
6. [ ] Add cohort badge as trust signal (expandable)
7. [ ] Build `/cohorts/[id]` showcase page
8. [ ] Build `/dashboard/settings` — handle, photo, one-liner, connect GitHub, URL field, metric field
9. [ ] Update AdaptiveNav — keep Builders + Opportunities visible for authenticated users
10. [ ] Add schema markup to `/b/[handle]`, `/builders`, `/opportunities`
11. [ ] Dynamic OG image for `/b/[handle]` (Vercel/OG — existing `/api/og/builder/[handle]` route may just need update)
12. [ ] Adaptive section hiding — empty sections invisible to external viewers
13. [ ] Update landing page — project-page-forward framing
14. [ ] Update `/program` — current dates, project-page-as-product framing

**Nice-to-have for launch:**

15. [ ] Build `/b/[handle]/[project-slug]` sub-pages
16. [ ] QR code on project page
17. [ ] "You shipped" celebration moment on milestone submit
18. [ ] Before/after transformation card (auto from Week 1 vs Week 5)

### PHASE 2: During Cohort 1 (Weeks 1-5)

19. [ ] GitHub OAuth integration (`/api/github/connect`)
20. [ ] GitHub webhook receiver — auto-detect stack, last commit
21. [ ] URL health monitor — UptimeRobot API integration
22. [ ] Auto-screenshot of live project URLs
23. [ ] Vouch system — generate link, receive testimonial
24. [ ] Single metric field — updatable on dashboard
25. [ ] Pod effort signals — "3 of 5 submitted this week"
26. [ ] Weekly digest email — top milestones + opportunities
27. [ ] Active dashboard state — implementation intention prompt ("what + when")

### PHASE 3: Post-Cohort 1

28. [ ] Post-cohort dashboard state
29. [ ] Project page view tracking + notifications
30. [ ] Embeddable "Buffalo Builder" badge (SVG)
31. [ ] "Built with Buffalo" badge for live sites
32. [ ] Cohort showcase page populated with real data
33. [ ] Body of Work section for accomplished builders
34. [ ] Mentor impact section (auto from platform data)
35. [ ] Opportunity tag matching from auto-detected skills
36. [ ] Builder Wrapped — end-of-cohort shareable card

---

## Data Model Changes Needed

### Builder (existing — extend)

```
+ handle: string (unique, URL-safe)
+ oneLiner: string
+ tags: string[] (auto-detected + manual)
+ githubUsername: string?
+ githubRepoUrl: string?
+ projectUrl: string?
+ projectUrlStatus: 'live' | 'down' | 'unknown'
+ projectUrlLastChecked: timestamp?
+ projectScreenshotUrl: string?
+ metricLabel: string? (e.g., "Hours saved")
+ metricValue: string? (e.g., "47/month")
+ metricUpdatedAt: timestamp?
+ cohortId: string
+ cohortRole: 'builder' | 'mentor'
+ profileViews: number
+ lastActivityAt: timestamp (derived)
```

### Project (new collection)

```
id: string
builderId: string
slug: string (URL-safe)
name: string
description: string
url: string?
githubUrl: string?
techStack: string[] (auto-detected)
milestones: reference[] (linked from weekly milestones)
metrics: { label: string, value: string }[]
collaborators: string[] (builder IDs)
status: 'active' | 'completed' | 'archived'
createdAt: timestamp
updatedAt: timestamp
```

### Vouch (new collection)

```
id: string
builderId: string (who receives the vouch)
projectId: string? (optional, can be general)
authorName: string
authorRole: string (e.g., "Cohort 1 Mentor", "Department Head")
text: string (1-3 sentences)
token: string (unique link token for submission)
createdAt: timestamp
```

### Cohort (new or extend existing)

```
id: string
name: string (e.g., "Spring 2026")
slug: string
startDate: date
endDate: date
currentWeek: number (0-5, 0 = pre-launch)
builders: string[] (builder IDs)
mentors: string[] (builder IDs with cohortRole=mentor)
status: 'upcoming' | 'active' | 'completed'
```

---

## Key Metrics (How We Know It's Working)

- **Project page creation rate**: % of accepted applicants who claim a handle before Week 1
- **Milestone completion rate**: % of builders who submit each week's milestone
- **Week 2 retention**: % of builders who submit Week 2 milestone (the danger zone)
- **Project page share rate**: % of builders who share their /b/[handle] URL externally
- **Post-cohort return rate**: % of builders who visit the platform in Week 6+
- **Project page view count**: total external views across all project pages
- **GitHub connection rate**: % of code builders who connect their repo
