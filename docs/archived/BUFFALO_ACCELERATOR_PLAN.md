# Buffalo Accelerator — Master Plan

> Synthesized from 10 parallel research agents, Feb 2026
> Status: Active — all decisions locked

---

## The Product in One Sentence

**Buffalo is a free, open-source builder accelerator — a 10-week program for anyone who wants to differentiate their career by building something real. Two tracks. Unlimited enrollment. A community you never leave.**

---

## How "Unlimited" Works

Seasonal cohorts. 4x per year (Jan/Apr/Jul/Oct). Anyone can join. No cap.

The experience stays personal through **auto-assigned pods of 4-6 builders** matched by track, timezone, and project type. Pods are the accountability unit. The cohort is the identity. The community is forever.

```
INDIVIDUAL → POD (4-6) → COHORT (unlimited) → COMMUNITY (forever)
```

- **Pod:** Your accountability group. Weekly check-ins, peer feedback, shared milestones.
- **Cohort:** Everyone in "Spring 2026." Shared timeline, rituals, Demo Day.
- **Community:** All alumni + active builders. Never expires.

---

## Two Tracks

### Startup Builder Track

**"Build your company in 10 weeks."**

- Canvas: Business Model Canvas (9 blocks) — exists in codebase
- Focus: Customer validation, market testing, revenue model
- Deliverables: Weekly reflections, evidence uploads, canvas iterations
- Demo Day format: Pitch — Problem → Solution → Traction → Ask

### Operator Builder Track

**"Build something that creates impact where you are."**

Not starting a company — solving a real problem at work or in your community. A nurse improving patient flow. A marketer launching a new system. A manager creating a process that saves the team hours. A teacher redesigning curriculum.

- Canvas: **Impact Canvas (6 blocks)** — NEW
- Focus: Identify a real problem, build a solution, measure the impact
- Deliverables: Weekly build logs, evidence of progress, impact metrics
- Demo Day format: Case study — Challenge → Approach → Result → Learnings

### Impact Canvas (Operator Track)

```
┌──────────────────┬───────────────────┐
│  CURRENT STATE   │  DESIRED STATE    │
│  What's broken   │  What better      │
│  today?          │  looks like       │
├──────────────────┼───────────────────┤
│  ROOT CAUSES     │  YOUR SOLUTION    │
│  Why hasn't this │  What you built   │
│  been solved?    │  (the tool)       │
├──────────────────┼───────────────────┤
│  STAKEHOLDERS    │  IMPACT METRICS   │
│  Who's affected? │  How you prove    │
│  Who buys in?    │  it worked        │
└──────────────────┴───────────────────┘
```

---

## 10-Week Arc

### Phase 1: Foundation (Weeks 1-3)

| Week              | Startup Track                        | Operator Track                       | Shared                           |
| ----------------- | ------------------------------------ | ------------------------------------ | -------------------------------- |
| **1: Define**     | Customer Segments + Value Props      | Current State + Stakeholders         | Pod intros, workspace setup      |
| **2: Validate**   | 5 customer conversations             | 5 stakeholder interviews             | Monday kickoff ritual begins     |
| **3: Checkpoint** | Upload evidence, first canvas review | Upload evidence, first canvas review | **Milestone 1:** Pod peer review |

### Phase 2: Build (Weeks 4-7)

| Week              | Startup Track                        | Operator Track                           | Shared                              |
| ----------------- | ------------------------------------ | ---------------------------------------- | ----------------------------------- |
| **4: Channels**   | How customers find you               | Root causes deep dive                    | Mentor office hours begin           |
| **5: Prototype**  | MVP/landing page                     | First working prototype                  | Friday Ship-It ritual               |
| **6: Checkpoint** | Full canvas filled, pivot or persist | Full canvas filled, demo to stakeholders | **Milestone 2:** Cross-pod feedback |
| **7: Iterate**    | Ship to real users                   | Deploy to real users                     | Community-wide "Unstuck Hour"       |

### Phase 3: Ship (Weeks 8-10)

| Week             | Startup Track                  | Operator Track                  | Shared                   |
| ---------------- | ------------------------------ | ------------------------------- | ------------------------ |
| **8: Scale**     | Revenue/growth experiments     | Impact measurement              | Demo Day prep begins     |
| **9: Polish**    | Pitch prep, metrics collection | Case study writing, screenshots | Practice pitches in pods |
| **10: Demo Day** | Pitch to community + public    | Showcase to community + public  | **Demo Day event**       |

### Weekly Rituals (Both Tracks)

- **Monday:** Platform sends weekly focus prompt + unlocks week's guided questions
- **Wednesday:** "Unstuck Hour" — post blockers, get help from peers/mentors
- **Friday:** "Ship-It Wall" — post project of what you built this week (screenshot, link, metric)
- **Sunday 11:59pm:** Weekly reflection/build log due, auto-snapshot captured

---

## Community Layer

### How It Scales

| Layer         | Size                | Purpose                                   | Automated?                |
| ------------- | ------------------- | ----------------------------------------- | ------------------------- |
| **Pod**       | 4-6                 | Accountability, deep feedback             | Auto-matched by algorithm |
| **Track**     | ~half cohort        | Shared workspace type, relevant peers     | Auto-filtered             |
| **Cohort**    | Unlimited           | Identity, shared timeline, Demo Day       | Platform-managed          |
| **Community** | All alumni + active | Network effects, mentoring, ongoing tools | Self-sustaining           |

### Community Feed

- Chronological, filterable by: My Pod / My Track / Full Cohort / Alumni
- Post types: Ship-It updates, milestone completions, help requests, shoutouts
- No algorithm. No engagement optimization. Human-curated highlights weekly.

### Recognition System

- **Builder Profile:** Public page showing cohort badges, projects, journey timeline
- **Contribution Graph:** GitHub-style activity visualization (canvas edits, evidence uploads, feedback given)
- **Cohort Badge:** "Spring 2026 Builder" — permanent, shareable
- **Track Badge:** "Startup Builder" or "Operator Builder"
- **Streak Counter:** Consecutive weeks with completed reflections
- **Community Awards:** "Most Helpful Reviewer," "Best Pivot," "Biggest Impact" (Demo Day)

### Alumni Experience

After 10 weeks, graduates keep:

- Full workspace access (keep building, start new projects)
- Community access (feed, peer matching, events)
- Builder profile (permanent portfolio)
- Mentor eligibility (after 1 cohort, can mentor next cohort's pod)
- Future cohort access (join again with a new project)

---

## Mentor System

### Design Principle

Small pool (10-30 from founder's network), high leverage, low time commitment.

### Engagement Model: 1-to-Many

| Format                | Frequency                   | Time/Mentor    | Builders Served   |
| --------------------- | --------------------------- | -------------- | ----------------- |
| **Office Hours**      | Weekly, 45min               | 45 min/week    | 10-15 per session |
| **Fireside AMA**      | Biweekly                    | 30 min/session | Entire cohort     |
| **Async Q&A**         | Ongoing                     | 10 min/day     | Unlimited         |
| **Milestone Reviews** | 3x per cohort (W3, W6, W10) | 2 hrs each     | Assigned pod      |

### Mentor Profiles (Content in Codebase)

```typescript
// src/content/mentors.ts — founder updates directly
export const mentors: Mentor[] = [
  {
    slug: "jane-doe",
    name: "Jane Doe",
    title: "VP Engineering @ Acme",
    expertise: ["technical architecture", "team building", "fundraising"],
    bio: "15 years building products...",
    availability: "office-hours", // or "async" or "milestone-review"
    photoUrl: "/mentors/jane-doe.jpg",
    calendlyUrl: "https://calendly.com/jane-doe/buffalo", // optional
  },
];
```

### Mentor Dashboard (Minimal)

- Upcoming office hours with RSVP count
- Async Q&A queue (unanswered questions in their expertise area)
- Assigned pods for milestone reviews (if opted in)
- Total impact: "You've helped 47 builders this cohort"

### Alumni → Mentor Progression

```
Builder (Cohort 1) → Alumni → Pod Mentor (Cohort 2) → Community Mentor (Cohort 3+)
```

No formal application. Founder invites based on Cohort 1 performance.

---

## Demo Day

### Format: Async Showcase Week + Live Finale

**Days 1-4 (Async):**

- All projects publish to public Demo Day gallery (no auth required)
- Each project gets a public page with: journey timeline, final deliverable, impact metrics, peer endorsements
- Community + public voting opens (upvote projects)
- Shareable project cards with OG images auto-generated

**Day 5 (Live):**

- Top 10 projects (community-voted) pitch live (3 min each)
- Category awards announced: Most Impactful, Best Pivot, People's Choice, Biggest Hustle
- Track-specific: Best Startup, Best Operator Tool
- Recorded and published as content

### Public Project Pages

```
buffalo.dev/demo-day/spring-2026/[project-slug]

┌─────────────────────────────────────────┐
│ [Cover Image / Demo Video]              │
│                                         │
│ PROJECT NAME                            │
│ One-line pitch                          │
│ By [Builder Name] · Spring 2026 Cohort  │
│ Track: Startup Builder                  │
│                                         │
│ ─── THE JOURNEY ───                     │
│ Week 1: Started with...                 │
│ Week 3: Pivoted when...                 │
│ Week 7: First real users...             │
│ Week 10: Demo Day                       │
│                                         │
│ ─── THE RESULT ───                      │
│ [Metrics / Screenshots / Live Demo]     │
│                                         │
│ ─── PEER ENDORSEMENTS ───               │
│ "This project changed how I think..."   │
│ — Fellow builder, Spring 2026           │
│                                         │
│ [♥ 47 upvotes] [Share] [Apply to join]  │
└─────────────────────────────────────────┘
```

### Viral Loop

```
Builder shares Demo Day project on LinkedIn/Twitter
→ Friend sees public project page (no auth needed)
→ Page has "Join the next cohort" CTA
→ Friend applies for Summer 2026
→ Repeat
```

**Shareable Artifacts:**

- Auto-generated OG image: Project name + builder photo + "Buffalo Spring 2026"
- "I built this at Buffalo" badge (embeddable)
- Journey infographic (10-week visual timeline)
- Cohort highlight reel (auto-compiled from Friday Ship-It posts)

---

## Virality & Growth Mechanics

### 1. Builder Profiles (Public)

Every builder gets `buffalo.dev/@username` with:

- Cohort badges, track badges
- Contribution graph (activity heatmap)
- Projects portfolio (all Demo Day submissions)
- "Currently building: [project name]" status
- Shareable — works as a builder resume/portfolio

### 2. Friday Ship-It Wall (Weekly Content Engine)

Every Friday, builders post project of work. These auto-generate:

- Shareable cards with project screenshot + week number
- "Week 5 of building [project] at Buffalo" social post template
- Cohort-wide compilation: "This week, Buffalo builders shipped..."

### 3. Referral Mechanic

- Each builder gets a referral link: `buffalo.dev/join?ref=username`
- Referral badge on profile: "Invited 3 builders"
- Pod priority: Referred builders can request to be in referrer's pod
- No financial incentives — social capital only

### 4. Demo Day as Marketing Event

- Public gallery page (no auth) drives SEO and social traffic
- "Buffalo Demo Day Spring 2026" becomes a seasonal tech event
- Newsletter to local WNY tech community, universities, meetups
- Past cohort showcase on landing page creates FOMO for next cohort

### 5. Contribution Graph

GitHub-style heatmap on builder profiles showing:

- Days with canvas edits
- Evidence uploaded
- Peer feedback given
- Reflections submitted

Creates "I want that green graph" aspirational effect.

---

## Landing Page & Onboarding

### Landing Page Structure

```
HERO
"Build something that sets you apart."
[Apply for Summer 2026 →]  [Starts July 1]

SOCIAL PROJECT BAR
"127 builders · 89 projects completed · 12 mentors · Spring 2026 Demo Day: [link]"

HOW IT WORKS
[Visual: 10-week timeline with milestones]
Week 1: Define → Week 5: Build → Week 10: Present

TWO TRACKS
┌─────────────────┬──────────────────┐
│ Startup Builder  │ Operator Builder │
│ Build your       │ Build something  │
│ company          │ where you are    │
│ [Learn more →]   │ [Learn more →]   │
└─────────────────┴──────────────────┘

DEMO DAY SHOWCASE
[Grid of past project cards from latest cohort]
"See what people built →"

THE COMMUNITY
"You never leave Buffalo."
- Workspace tools forever
- Alumni network
- Mentor access
- Future cohorts

MENTORS
[Grid of mentor headshots + titles]
"Office hours with people who've built it"

FAQ
- Is it free?
- Do I need to be technical?
- What if I'm a beginner?
- Do I need to be in Buffalo, NY?
- What happens after 10 weeks?

FINAL CTA
"The next cohort starts [date]. What will you build?"
[Apply now →]
```

### Application Flow (Not Sign-Up)

Even though unlimited, use an "application" to:

1. Create perceived value
2. Collect useful data for pod matching
3. Force commitment signal

**Fields:**

- Name, email
- Track: Startup or Operator
- "What are you building?" (1-2 sentences)
- "Why now?" (1 sentence)
- Experience level: First-time builder / Some experience / Experienced
- Timezone
- How'd you hear about Buffalo?

**Acceptance:** Instant. Everyone gets in. But the application creates the feeling of commitment.

### Onboarding (Post-Application)

```
Day 0: "Welcome to Buffalo" email + account creation
       → Choose track (confirmed from application)
       → Create first workspace (name your project)
       → Join community feed

Pre-Cohort: Access to community + workspace immediately
            Platform shows: "Your cohort starts [date]. Here's how to prepare."
            Optional: Start filling out canvas, upload first evidence

Day 1: Cohort officially starts
       → Pod assignment revealed
       → Week 1 focus prompt appears in workspace
       → Monday kickoff post in community feed
       → "Introduce yourself to your pod" first action
```

---

## Codebase Reuse Assessment

Based on thorough exploration of the existing codebase:

### KEEP AS-IS (Works for new product)

| Component        | Location                                                  | Why It Works          |
| ---------------- | --------------------------------------------------------- | --------------------- |
| Firebase Auth    | `src/services/firebaseAuth.ts`                            | Auth flow unchanged   |
| BMC Canvas       | `src/components/workspace/canvas/BusinessModelCanvas.tsx` | Startup track core    |
| Evidence uploads | `src/services/mediaUploadService.ts`                      | Upload pipeline works |
| Version history  | `src/domain/services/VersionService.ts`                   | Weekly snapshots      |
| Pivot detection  | `src/domain/services/PivotDetectionService.ts`            | Startup track insight |
| Image cropping   | `src/components/workspace/publishing/ImageCropModal.tsx`  | Cover images          |
| Design tokens    | `src/tokens/`                                             | Brand colors, spacing |
| Zustand patterns | `src/stores/authStore.ts`                                 | Store architecture    |

### RESHAPE (Core logic useful, needs modification)

| Component           | Location                                    | What Changes                             |
| ------------------- | ------------------------------------------- | ---------------------------------------- |
| Workspace editor    | `src/components/workspace/`                 | Add track switching, weekly tab          |
| Publishing flow     | `src/components/workspace/publishing/`      | Becomes Demo Day publish                 |
| Profile system      | `src/types/index.ts:PublicProfile`          | Becomes builder profile                  |
| Give/Ask matching   | `src/types/index.ts:gives/asks`             | Becomes pod peer matching                |
| Gallery/discover    | `app/(app)/dashboard/discover/`             | Becomes Demo Day gallery                 |
| TwentySix types     | `src/types/twentySix.ts`                    | Mentor/resource system                   |
| Canvas Intelligence | `src/services/canvasIntelligenceService.ts` | Repurpose AI analysis for weekly prompts |
| Group store         | `src/stores/groupStore.ts`                  | Becomes pod/cohort store                 |
| Onboarding store    | `src/stores/onboardingStore.ts`             | Cohort onboarding flow                   |

### CUT (Not relevant)

| Component                             | Reason                                                  |
| ------------------------------------- | ------------------------------------------------------- |
| EdWorkspace (Jan pivot)               | Educator features don't fit                             |
| Current landing page                  | Complete rebuild                                        |
| Studio routes `(studio)/`             | Legacy, already redirecting                             |
| Canvas Intelligence educator features | Repurpose for builder prompts, cut educator scaffolding |
| 47 markdown docs in root              | Most are stale audit/pivot docs                         |

### BUILD NEW

| Feature                       | Complexity | Description                                   |
| ----------------------------- | ---------- | --------------------------------------------- |
| Cohort engine                 | L          | Cohort model, week calculator, pod assignment |
| Impact Canvas                 | M          | 6-block canvas for operator track             |
| Weekly reflections/build logs | M          | Tab in workspace editor                       |
| Community feed                | L          | Activity feed with filters                    |
| Pod system                    | M          | Auto-matching, pod dashboard                  |
| Demo Day gallery              | M          | Public showcase with voting                   |
| Builder profiles              | M          | Public pages with badges/graph                |
| Mentor dashboard              | S          | Office hours, Q&A queue                       |
| Landing page                  | M          | Complete rebuild                              |
| Curriculum delivery           | M          | Week-aware prompts, milestone gates           |

---

## Implementation Phases

### Phase 1: Cohort 1 MVP (6-8 weeks to build)

**Goal:** Run first real cohort with minimum viable feature set.

| Feature                | Complexity | Reuses              | Description                                   |
| ---------------------- | ---------- | ------------------- | --------------------------------------------- |
| New landing page       | M          | —                   | Hero, how it works, tracks, CTA               |
| Application flow       | S          | Auth store          | Form → instant accept → account creation      |
| Cohort data model      | M          | Group store         | Cohort entity in Firestore, week calculator   |
| Track selection        | S          | Workspace store     | Startup/Operator choice at workspace creation |
| Impact Canvas          | M          | BMC Canvas patterns | 6-block canvas component for operators        |
| Weekly reflections tab | M          | —                   | New tab in workspace editor                   |
| Pod assignment         | M          | —                   | Algorithm matches pods on cohort start        |
| Community feed (basic) | M          | —                   | Chronological posts, pod/cohort filtering     |
| Week-aware workspace   | S          | Existing workspace  | Show current week, focus prompts              |
| Mentor profiles page   | S          | —                   | Static content from codebase config           |
| Email notifications    | S          | —                   | Weekly reminders, cohort start, Demo Day      |

**Content in Codebase (founder manages):**

```
src/content/
├── mentors.ts          # Mentor bios, expertise, photos
├── curriculum/
│   ├── startup.ts      # Week-by-week prompts for startup track
│   └── operator.ts     # Week-by-week prompts for operator track
├── cohorts.ts          # Cohort dates, names, status
└── faq.ts              # Landing page FAQ content
```

### Phase 2: Community + Polish (During/after Cohort 1)

| Feature                     | Complexity | Description                               |
| --------------------------- | ---------- | ----------------------------------------- |
| Demo Day gallery            | M          | Public showcase, voting, OG images        |
| Builder profiles            | M          | Public pages, cohort badges               |
| Peer feedback on workspaces | M          | Cohort-scoped comments on canvas blocks   |
| Pod dashboard               | S          | See pod members, their progress           |
| Friday Ship-It Wall         | S          | Weekly project-of-work posts              |
| Mentor office hours booking | S          | Calendly integration or in-app scheduling |
| Async Q&A                   | S          | Question threads tagged by expertise      |
| Alumni role                 | S          | Post-cohort access + badge                |

### Phase 3: Growth (After Cohort 1 proves format)

| Feature                  | Complexity | Description                               |
| ------------------------ | ---------- | ----------------------------------------- |
| Contribution graph       | M          | Activity heatmap on profiles              |
| Shareable project cards  | S          | OG images, social previews                |
| Referral system          | S          | Referral links, badges                    |
| Multi-cohort support     | M          | Past cohort archives, alumni network      |
| Mentor → Alumni pipeline | S          | Graduated builders become pod mentors     |
| Public Demo Day archive  | M          | SEO-friendly showcase of all past cohorts |
| Newsletter integration   | S          | Weekly cohort highlights                  |
| Search/discovery         | M          | Find builders by skill, track, cohort     |

### Phase 4: Platform Scale (500+ builders)

| Feature                    | Complexity | Description                              |
| -------------------------- | ---------- | ---------------------------------------- |
| Advanced pod matching      | L          | ML-based matching on skills, personality |
| Content library            | M          | Recorded mentor sessions, searchable     |
| Analytics dashboard        | L          | Cohort-level metrics, completion rates   |
| Cross-cohort networking    | M          | Alumni ↔ active builder connections     |
| API for external tools     | L          | Webhook integrations, Zapier             |
| Self-serve cohort creation | XL         | Others can run Buffalo-format cohorts    |

---

## Data Model (Core Entities)

```typescript
// NEW: Cohort
interface Cohort {
  id: string;
  code: string; // "spring-2026"
  name: string; // "Spring 2026"
  season: "winter" | "spring" | "summer" | "fall";
  year: number;
  startDate: string; // ISO date
  endDate: string; // ISO date
  currentWeek: number; // 1-10, computed
  status: "upcoming" | "active" | "completed";
  memberCount: number;
  demoDayDate?: string;
}

// NEW: Pod
interface Pod {
  id: string;
  cohortCode: string;
  name: string; // Auto-generated: "Pod Alpha"
  track: "startup" | "operator";
  members: string[]; // User IDs (4-6)
  mentorId?: string; // Assigned mentor for milestone reviews
}

// NEW: Builder Profile (extends existing User)
interface BuilderProfile {
  userId: string;
  slug: string; // buffalo.dev/@slug
  displayName: string;
  bio: string;
  track: "startup" | "operator";
  cohorts: string[]; // Cohort codes participated in
  badges: Badge[];
  isAlumni: boolean;
  isMentor: boolean;
  referralCode: string;
  contributionGraph: Record<string, number>; // date → activity count
}

// NEW: Weekly Reflection (Startup Track)
interface WeeklyReflection {
  id: string;
  workspaceCode: string;
  cohortCode: string;
  weekNumber: number; // 1-10
  shipped: string;
  learned: string;
  pivotOrPersist: string;
  nextWeek: string;
  blockers: string;
  linkedVersionId: string; // Canvas snapshot
  submittedAt: string;
}

// NEW: Weekly Build Log (Operator Track)
interface WeeklyBuildLog {
  id: string;
  workspaceCode: string;
  cohortCode: string;
  weekNumber: number;
  shipped: string;
  technicalChallenge: string;
  userFeedback: string;
  nextWeek: string;
  blockers: string;
  linkedVersionId: string;
  attachedEvidence: string[];
  submittedAt: string;
}

// NEW: Impact Canvas (Operator Track)
type ImpactCanvasBlockId =
  | "currentState"
  | "rootCauses"
  | "stakeholders"
  | "desiredState"
  | "yourSolution"
  | "impactMetrics";

// EXTENDED: Workspace (add to existing)
interface Workspace {
  // ... existing fields ...
  cohortCode?: string;
  trackType?: "startup" | "operator";
  podId?: string;
  impactCanvasData?: Record<ImpactCanvasBlockId, string>;
}

// NEW: Community Post
interface CommunityPost {
  id: string;
  authorId: string;
  cohortCode: string;
  podId?: string;
  type: "ship-it" | "help" | "shoutout" | "milestone" | "general";
  content: string;
  attachments?: string[];
  reactions: Record<string, number>;
  createdAt: string;
}
```

---

## Route Structure (New)

```
app/
├── (public)/
│   ├── page.tsx                    # NEW: Landing page (rebuilt)
│   ├── apply/                      # NEW: Application flow
│   ├── demo-day/
│   │   ├── [cohort-code]/         # NEW: Public Demo Day gallery
│   │   └── [cohort-code]/[slug]   # NEW: Public project showcase
│   ├── @[username]/               # NEW: Public builder profile
│   └── mentors/                   # NEW: Mentor directory
│
├── (app)/
│   ├── dashboard/
│   │   ├── page.tsx               # RESHAPE: Cohort-aware dashboard
│   │   ├── cohort/               # NEW: Cohort dashboard (pod, progress)
│   │   ├── community/            # NEW: Community feed
│   │   └── settings/             # KEEP
│   ├── edit/[code]/
│   │   ├── page.tsx              # RESHAPE: Track-aware workspace editor
│   │   ├── canvas/               # KEEP: BMC for startup
│   │   ├── impact-canvas/        # NEW: Impact Canvas for operator
│   │   ├── weekly/               # NEW: Reflections / Build logs
│   │   ├── evidence/             # KEEP: Evidence uploads
│   │   └── feedback/             # NEW: Peer feedback tab
│   └── workspace/new             # RESHAPE: Track selection added
│
├── (mentor)/                      # NEW: Mentor-only routes
│   ├── dashboard/                # Mentor dashboard
│   └── review/[pod-id]/         # Milestone review interface
│
└── api/
    ├── cohort/                   # NEW: Cohort management
    ├── pods/                     # NEW: Pod assignment
    ├── community/                # NEW: Feed posts
    └── demo-day/                 # NEW: Voting, showcase
```

---

## Decisions Locked

1. **Revenue Model** → **Free. Always.** Open-source accelerator. No paid tiers, no freemium.
2. **Application Filter** → **Minimal.** Everyone gets in. Application collects data for pod matching + creates commitment signal.
3. **Docs** → **Rewritten.** MISSION.md and GOVERNANCE.md updated for accelerator direction.

---

## Next Steps

All decisions locked. See `TODO.md` for phased implementation plan.

1. **Phase 0** — Codebase cleanup, remove dead code, split god objects
2. **Phase 1A-F** — Build Cohort 1 MVP (data model, services, landing, workspaces, pods, community)
3. **Content** — Founder writes curriculum, collects mentor bios, sets cohort dates
4. **Recruit Cohort 1** — WNY community, university channels, personal network
5. **Target:** Spring 2026 cohort (April start)
