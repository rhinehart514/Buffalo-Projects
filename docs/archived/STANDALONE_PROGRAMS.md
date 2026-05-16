# Standalone Programs Architecture

> **Design Principle**: Build Buffalo Projects as a self-sufficient seasonal program platform. If partnerships happen later, they're routing improvements—not oxygen.

## Philosophy: Partnership-Optional Design

Buffalo Projects must work **standalone**. The platform provides value whether or not any external organization (Panasci, accelerators, competitions) ever affiliates.

### The Three Loops That Must Work Independently

```
┌─────────────────────────────────────────────────────────────────┐
│  Loop A: Teams Want Readiness + Accountability                  │
│  ─────────────────────────────────────────────────────────────  │
│  • Mock pitches under real pressure                             │
│  • Structured feedback they can act on                          │
│  • Checklists that show what's missing                          │
│  • Weekly progress that keeps momentum                          │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  Loop B: Mentors/Judges Want Leverage                           │
│  ─────────────────────────────────────────────────────────────  │
│  • One night, many teams (efficient use of time)                │
│  • Clean rubric (no guessing what to evaluate)                  │
│  • Exportable notes (their feedback has permanence)             │
│  • No chaos (structured sessions, not ad-hoc)                   │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│  Loop C: Community Wants Project-of-Work                          │
│  ─────────────────────────────────────────────────────────────  │
│  • Public updates (projects don't die in private)               │
│  • Visible progress ("who's actually building" is clear)        │
│  • Continuation narrative (pitch season doesn't kill teams)     │
└─────────────────────────────────────────────────────────────────┘
```

If these three loops work, Buffalo Projects is independent.

---

## Naming: Generic, Not Affiliated

### ❌ Avoid

- "Panasci Prep"
- "Competition Track"
- Any external logos or implied endorsement

### ✅ Use

- "Spring Builder Track (Jan–Apr)"
- "Mock Pitch Night"
- "Pitch Season Track"
- "Builder Sprint"

### Acceptable Messaging

- "Aligned with common campus competition deadlines (Jan–Apr)"
- "Useful whether you're applying to competitions or not"
- "Practice under pressure before any high-stakes pitch"

---

## Data Architecture

### Core Entities

```
┌──────────────────────────────────────────────────────────────────┐
│                         PROGRAM                                   │
│  The top-level container. A seasonal track with phases.          │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  slug: string              // "spring-builder-2026"               │
│  name: string              // "Spring Builder Track"              │
│  tagline: string           // "Jan–Apr 2026"                      │
│  description: string                                              │
│  status: "draft"|"open"|"active"|"completed"|"archived"           │
│  startDate: ISODateString                                         │
│  endDate: ISODateString                                           │
│  enrollmentDeadline?: ISODateString                               │
│  capacity?: number         // Max enrollments (null = unlimited)  │
│  phases: Phase[]           // Ordered list of phases              │
│  milestones: Milestone[]   // Generic milestones                  │
│  createdAt: ISODateString                                         │
│  updatedAt: ISODateString                                         │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                          PHASE                                    │
│  A time-bounded chunk of a program with specific goals.          │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  programId: string                                                │
│  order: number             // 1, 2, 3...                          │
│  name: string              // "Readiness", "Mock Pitch", "Cont."  │
│  description: string                                              │
│  startDate: ISODateString                                         │
│  endDate: ISODateString                                           │
│  milestones: Milestone[]   // Phase-specific milestones           │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                        ENROLLMENT                                 │
│  A project's registration in a program.                          │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  programId: string                                                │
│  workspaceCode: string     // Links to Workspace                  │
│  userId: string            // Who enrolled                        │
│  status: "applied"|"accepted"|"active"|"withdrawn"|"completed"    │
│  enrolledAt: ISODateString                                        │
│  completedAt?: ISODateString                                      │
│  currentPhase?: string     // Phase ID                            │
│  milestoneProgress: MilestoneProgress[]                           │
│  tags?: string[]           // "competition-aligned", etc.         │
│  metadata?: {                                                     │
│    applyingToCompetitions?: boolean                               │
│    competitionNames?: string[]  // Optional, user-provided        │
│  }                                                                │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                         SESSION                                   │
│  A scheduled event (Mock Pitch Night, Office Hours, etc.)        │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  programId: string                                                │
│  phaseId?: string          // Optional phase association          │
│  name: string              // "Mock Pitch Night #1"               │
│  type: "mock_pitch"|"office_hours"|"workshop"|"demo_day"|"other"  │
│  scheduledAt: ISODateString                                       │
│  durationMinutes: number                                          │
│  location?: string         // Physical or virtual location        │
│  capacity?: number                                                │
│  registeredProjects: string[]  // Workspace codes                 │
│  judges?: string[]         // User IDs of judges/mentors          │
│  rubricId?: string         // Which rubric to use                 │
│  status: "scheduled"|"in_progress"|"completed"|"cancelled"        │
│  notes?: string                                                   │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                          RUBRIC                                   │
│  A reusable evaluation framework.                                │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  name: string              // "Standard Pitch Rubric"             │
│  description?: string                                             │
│  criteria: RubricCriterion[]                                      │
│  createdBy: string         // User ID                             │
│  isPublic: boolean         // Can others use this rubric?         │
│  createdAt: ISODateString                                         │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                      RUBRIC_CRITERION                             │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  name: string              // "Problem Clarity"                   │
│  description: string       // What this measures                  │
│  weight: number            // 1-10 importance                     │
│  scoreLevels: {                                                   │
│    1: string               // "Not articulated"                   │
│    2: string               // "Vague"                             │
│    3: string               // "Clear"                             │
│    4: string               // "Compelling"                        │
│    5: string               // "Exceptional"                       │
│  }                                                                │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                        SCORECARD                                  │
│  A judge's evaluation of a project in a session.                 │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  sessionId: string                                                │
│  workspaceCode: string                                            │
│  judgeId: string           // User ID                             │
│  rubricId: string                                                 │
│  scores: {                                                        │
│    [criterionId: string]: {                                       │
│      score: 1|2|3|4|5                                             │
│      note?: string                                                │
│    }                                                              │
│  }                                                                │
│  overallScore?: number     // Computed weighted average           │
│  topStrengths: string[]    // Free-form                           │
│  topWeaknesses: string[]                                          │
│  redTeamQuestions: string[] // "Questions you can't dodge"        │
│  nextSteps: string[]       // Actionable recommendations          │
│  privateNotes?: string     // Judge-only notes                    │
│  submittedAt: ISODateString                                       │
│  status: "draft"|"submitted"                                      │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                       PITCH_REPORT                                │
│  Aggregated feedback for a project from a session.               │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  sessionId: string                                                │
│  workspaceCode: string                                            │
│  generatedAt: ISODateString                                       │
│  scorecardIds: string[]    // Source scorecards                   │
│  aggregatedScores: {                                              │
│    [criterionId: string]: {                                       │
│      average: number                                              │
│      min: number                                                  │
│      max: number                                                  │
│      consensus: "strong"|"moderate"|"split"                       │
│    }                                                              │
│  }                                                                │
│  overallScore: number                                             │
│  topStrengths: string[]    // Merged from scorecards              │
│  topWeaknesses: string[]                                          │
│  questionBank: string[]    // All red-team questions              │
│  topFixes: string[]        // Priority action items               │
│  nextSteps: string[]                                              │
│  aiSummary?: string        // Optional AI-generated synthesis     │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                        MILESTONE                                  │
│  A generic checkpoint with optional deadline alignment.          │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  programId?: string        // Program-level milestone             │
│  phaseId?: string          // Phase-level milestone               │
│  name: string              // "Deck v1 Complete"                  │
│  description?: string                                             │
│  order: number                                                    │
│  alignedDeadline?: {       // Optional competition alignment      │
│    date: ISODateString                                            │
│    label: string           // "Common deadline" (no names!)       │
│  }                                                                │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                    MILESTONE_PROGRESS                             │
│  A project's progress on a milestone.                            │
├──────────────────────────────────────────────────────────────────┤
│  milestoneId: string                                              │
│  status: "not_started"|"in_progress"|"completed"|"skipped"        │
│  completedAt?: ISODateString                                      │
│  evidence?: string[]       // Document IDs proving completion     │
│  notes?: string                                                   │
└──────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────┐
│                      WEEKLY_UPDATE                                │
│  A builder's progress update (continuation track).               │
├──────────────────────────────────────────────────────────────────┤
│  id: string                                                       │
│  enrollmentId: string                                             │
│  workspaceCode: string                                            │
│  weekNumber: number        // Week of the program                 │
│  submittedAt: ISODateString                                       │
│  progress: string          // What happened this week             │
│  blockers: string          // What's blocking progress            │
│  nextWeekGoals: string     // Commitments for next week           │
│  metrics?: {               // Optional quantitative progress      │
│    [key: string]: number   // "customers_interviewed": 5          │
│  }                                                                │
│  visibility: "public"|"program"|"private"                         │
└──────────────────────────────────────────────────────────────────┘
```

### Firestore Collections

```
/programs
  /{programId}
    /phases/{phaseId}
    /milestones/{milestoneId}
    /sessions/{sessionId}

/enrollments
  /{enrollmentId}
    /milestoneProgress/{milestoneId}
    /weeklyUpdates/{updateId}

/rubrics
  /{rubricId}

/scorecards
  /{scorecardId}

/pitchReports
  /{reportId}
```

---

## V1 Implementation Order

### Phase 1: Programs System (Week 1-2)

**Goal**: Programs exist as database objects; projects can enroll.

```
1. Types & Validation
   └── src/types/programs.ts
       - Program, Phase, Enrollment, Milestone types
       - Zod schemas for validation

2. Firebase Service
   └── src/services/programService.ts
       - createProgram(), getProgram(), updateProgram()
       - enrollProject(), getEnrollment()
       - listProgramEnrollments()

3. Store
   └── src/stores/programStore.ts
       - currentProgram, enrollments
       - enroll(), withdraw()

4. API Routes
   └── app/api/programs/
       - GET /api/programs (list active)
       - GET /api/programs/[slug] (program details)
       - POST /api/programs/[slug]/enroll (enroll project)

5. UI
   └── app/(public)/programs/
       - ProgramCard component
       - ProgramDetailPage
       - EnrollmentFlow component
```

### Phase 2: Sessions (Week 3)

**Goal**: Create and register for Mock Pitch Nights.

```
1. Types
   └── Session type in programs.ts

2. Service
   └── programService.ts additions
       - createSession(), getSession()
       - registerForSession(), unregister()

3. API
   └── app/api/programs/[slug]/sessions/
       - GET (list sessions)
       - POST (create session - admin)
       - POST /[sessionId]/register

4. UI
   └── SessionCard, SessionRegistration
       - Calendar view of upcoming sessions
       - Registration flow
```

### Phase 3: Rubrics & Scorecards (Week 4-5)

**Goal**: Judges can evaluate projects with structured rubrics.

```
1. Types
   └── Rubric, RubricCriterion, Scorecard types

2. Service
   └── src/services/scoringService.ts
       - createRubric(), getRubric()
       - createScorecard(), submitScorecard()
       - getScorecardsBySession()

3. Default Rubric
   └── src/constants/defaultRubric.ts
       - Standard pitch evaluation criteria
       - 5-6 criteria with level descriptions

4. API
   └── app/api/rubrics/, app/api/scorecards/

5. UI
   └── src/components/programs/scoring/
       - RubricBuilder (admin)
       - ScorecardForm (judge view)
       - ScorecardSummary
```

### Phase 4: Pitch Report Generator (Week 6)

**Goal**: Aggregate scorecards into actionable Pitch Reports.

```
1. Types
   └── PitchReport type

2. Service
   └── src/services/pitchReportService.ts
       - generatePitchReport(sessionId, workspaceCode)
       - Aggregation logic (averages, consensus detection)
       - AI summary generation (optional)

3. API
   └── app/api/pitch-reports/
       - POST /generate
       - GET /[reportId]

4. UI
   └── src/components/programs/PitchReport/
       - PitchReportDisplay
       - ScoreBreakdown
       - QuestionBank
       - ActionItems
```

### Phase 5: Milestones Checklist (Week 7)

**Goal**: Track project progress through program milestones.

```
1. Types
   └── Milestone, MilestoneProgress (already defined)

2. Service
   └── programService.ts additions
       - updateMilestoneProgress()
       - getMilestoneProgress()

3. UI
   └── src/components/programs/milestones/
       - MilestoneChecklist
       - MilestoneItem (with evidence linking)
       - ProgressBar
```

### Phase 6: Continuation Track + Weekly Updates (Week 8)

**Goal**: Post-pitch-night continuation with weekly accountability.

```
1. Types
   └── WeeklyUpdate type

2. Service
   └── src/services/continuationService.ts
       - submitWeeklyUpdate()
       - getUpdateHistory()

3. API
   └── app/api/updates/

4. UI
   └── src/components/programs/continuation/
       - WeeklyUpdateForm
       - UpdateHistory
       - ContinuationDashboard
```

---

## API Structure

```
/api/programs
├── GET     /                           # List active programs
├── GET     /[slug]                     # Program details
├── POST    /[slug]/enroll              # Enroll a project
├── DELETE  /[slug]/enroll/[code]       # Withdraw enrollment
├── GET     /[slug]/enrollments         # List enrollments (admin)
├── GET     /[slug]/sessions            # List sessions
├── POST    /[slug]/sessions            # Create session (admin)
├── GET     /[slug]/sessions/[id]       # Session details
├── POST    /[slug]/sessions/[id]/register    # Register project
├── DELETE  /[slug]/sessions/[id]/register    # Unregister

/api/rubrics
├── GET     /                           # List public rubrics
├── POST    /                           # Create rubric
├── GET     /[id]                       # Rubric details

/api/scorecards
├── POST    /                           # Create/submit scorecard
├── GET     /session/[sessionId]        # Scorecards for session
├── GET     /project/[code]             # Scorecards for project

/api/pitch-reports
├── POST    /generate                   # Generate report
├── GET     /[id]                       # Get report
├── GET     /project/[code]             # Reports for project

/api/updates
├── POST    /                           # Submit weekly update
├── GET     /enrollment/[id]            # Updates for enrollment
```

---

## UI Components

### Program Pages

```
app/(public)/programs/
├── page.tsx                    # Programs landing
├── [slug]/
│   ├── page.tsx               # Program detail
│   ├── enroll/page.tsx        # Enrollment flow
│   ├── sessions/page.tsx      # Session calendar
│   └── leaderboard/page.tsx   # Progress visibility

app/(app)/program/
├── dashboard/page.tsx         # Enrolled project view
├── milestones/page.tsx        # Checklist
├── updates/page.tsx           # Weekly updates
└── reports/page.tsx           # Pitch reports
```

### Component Library

```
src/components/programs/
├── ProgramCard.tsx            # Program summary card
├── EnrollmentFlow.tsx         # Multi-step enrollment
├── SessionCard.tsx            # Session display
├── SessionCalendar.tsx        # Calendar view
├── scoring/
│   ├── RubricBuilder.tsx      # Admin: create rubrics
│   ├── ScorecardForm.tsx      # Judge: fill scorecard
│   └── ScoreDisplay.tsx       # Score visualization
├── pitchReport/
│   ├── PitchReportDisplay.tsx # Full report view
│   ├── ScoreBreakdown.tsx     # Criteria scores
│   ├── QuestionBank.tsx       # Red-team questions
│   └── ActionItems.tsx        # Next steps
├── milestones/
│   ├── MilestoneChecklist.tsx # Progress tracker
│   ├── MilestoneItem.tsx      # Single milestone
│   └── ProgressRing.tsx       # Visual progress
└── continuation/
    ├── WeeklyUpdateForm.tsx   # Submit update
    ├── UpdateHistory.tsx      # Past updates
    └── ContinuationDashboard.tsx
```

---

## Partnership Plug-in Points

If external partnerships happen later, they're just routing improvements:

### Without Partnership

```
┌─────────────────────────────────────────────────────────┐
│  Teams self-identify "Applying to competitions" (tag)  │
│  Program runs independently                             │
│  Outcome: better teams + continuation cohort            │
└─────────────────────────────────────────────────────────┘
```

### With Partnership (Future)

```
┌─────────────────────────────────────────────────────────┐
│  Add opt-in referral link from partner comms            │
│  Add "Partner Participant" badge (if allowed)           │
│  Export judge ops data for partner staff                │
│  Product doesn't change—just routing                    │
└─────────────────────────────────────────────────────────┘
```

### Implementation

```typescript
// Enrollment metadata supports optional competition alignment
interface EnrollmentMetadata {
  applyingToCompetitions?: boolean;
  competitionNames?: string[]; // User-provided, optional
  referralSource?: string; // "organic" | "partner-link" | etc.
}

// Milestones can have optional aligned deadlines
interface AlignedDeadline {
  date: ISODateString;
  label: string; // "Common deadline" - never name partners
}
```

---

## Default Spring Builder Track

### Program Definition

```typescript
const springBuilderTrack: Program = {
  id: "spring-builder-2026",
  slug: "spring-builder-2026",
  name: "Spring Builder Track",
  tagline: "Jan – Apr 2026",
  description:
    "A 16-week program to get your project pitch-ready, practice under pressure, and continue building regardless of outcomes.",
  status: "open",
  startDate: "2026-01-06",
  endDate: "2026-04-30",
  enrollmentDeadline: "2026-01-20",
  phases: [
    {
      id: "readiness",
      order: 1,
      name: "Readiness",
      description: "Get your deck and story tight",
      startDate: "2026-01-06",
      endDate: "2026-02-14",
    },
    {
      id: "mock-pitch",
      order: 2,
      name: "Mock Pitch",
      description: "Practice under pressure with real feedback",
      startDate: "2026-02-17",
      endDate: "2026-03-14",
    },
    {
      id: "continuation",
      order: 3,
      name: "Continuation",
      description: "Keep building regardless of competition outcomes",
      startDate: "2026-03-17",
      endDate: "2026-04-30",
    },
  ],
};
```

### Default Milestones

```typescript
const defaultMilestones: Milestone[] = [
  { id: "deck-v1", name: "Deck v1 Complete", order: 1 },
  {
    id: "problem-validated",
    name: "Problem Validated (10+ interviews)",
    order: 2,
  },
  { id: "demo-usable", name: "Demo Usable", order: 3 },
  { id: "pricing-hypothesis", name: "Pricing Hypothesis Documented", order: 4 },
  {
    id: "distribution-experiment",
    name: "Distribution Experiment Shipped",
    order: 5,
  },
  { id: "cap-table", name: "Cap Table Complete", order: 6 },
  { id: "pitch-practiced", name: "Pitch Practiced (3+ times)", order: 7 },
];
```

### Default Pitch Rubric

```typescript
const defaultPitchRubric: Rubric = {
  id: "standard-pitch",
  name: "Standard Pitch Rubric",
  criteria: [
    {
      id: "problem",
      name: "Problem Clarity",
      weight: 8,
      scoreLevels: {
        1: "Problem not articulated",
        2: "Vague problem statement",
        3: "Clear problem, unclear severity",
        4: "Clear, validated problem",
        5: "Compelling, urgent problem with evidence",
      },
    },
    {
      id: "solution",
      name: "Solution Fit",
      weight: 7,
      scoreLevels: {
        1: "No clear solution",
        2: "Solution doesn't address problem",
        3: "Plausible solution",
        4: "Strong solution with differentiation",
        5: "Elegant solution with clear moat",
      },
    },
    {
      id: "market",
      name: "Market Understanding",
      weight: 6,
      scoreLevels: {
        1: "No market analysis",
        2: "Generic market claims",
        3: "Basic market sizing",
        4: "Specific market with beachhead",
        5: "Deep market insight with wedge strategy",
      },
    },
    {
      id: "traction",
      name: "Traction & Validation",
      weight: 8,
      scoreLevels: {
        1: "No traction",
        2: "Vanity metrics only",
        3: "Early signals",
        4: "Meaningful traction",
        5: "Strong validation with growth",
      },
    },
    {
      id: "team",
      name: "Team Credibility",
      weight: 5,
      scoreLevels: {
        1: "Team not introduced",
        2: "Generic backgrounds",
        3: "Relevant experience",
        4: "Strong founder-market fit",
        5: "Exceptional team with unfair advantage",
      },
    },
    {
      id: "ask",
      name: "Clear Ask",
      weight: 6,
      scoreLevels: {
        1: "No ask",
        2: "Vague ask",
        3: "Clear ask, unclear use",
        4: "Specific ask with milestones",
        5: "Compelling ask with clear ROI",
      },
    },
  ],
};
```

---

## Migration from Current State

### Current State

- `isForTwentySix` boolean on Workspace
- Hardcoded programs page
- No enrollment tracking
- No sessions or scorecards

### Migration Steps

1. **Create programs collection** with Spring Builder Track
2. **Create enrollments collection**
3. **Migrate `isForTwentySix: true` workspaces** to enrollments
4. **Update programs page** to read from database
5. **Deprecate `isForTwentySix` flag** (keep for backwards compat)

```typescript
// Migration script
async function migrateToEnrollments() {
  const workspaces = await queryWorkspaces({ isForTwentySix: true });

  for (const workspace of workspaces) {
    await createEnrollment({
      programId: "spring-builder-2026",
      workspaceCode: workspace.code,
      userId: workspace.ownerId,
      status: "active",
      enrolledAt: workspace.createdAt,
    });
  }
}
```

---

## Success Metrics

### Loop A: Teams

- Enrollment count
- Milestone completion rate
- Session attendance rate
- Pitch Report views

### Loop B: Mentors/Judges

- Judge participation rate
- Scorecard completion time
- Return judge rate

### Loop C: Community

- Public update count
- Continuation rate (post-elimination)
- Cross-project engagement (comments, gives/asks matches)

---

## The "Unauthorized Partnership" Rulebook

To maintain independence:

- ❌ Never use external logos
- ❌ Never say "partnered with"
- ❌ Never imply endorsement
- ❌ Don't call it "[Partner] prep"
- ✅ Do say "aligned with pitch season deadlines"
- ✅ Build as a public utility, not a fan page

---

## Bottom Line

Build Buffalo Projects as the **Spring Builder OS**:

```
Readiness → Pitch Practice → Continuation → Accelerator
```

If partnerships happen later, great. If not, you still become **the place where builders don't disappear**—and that's the actual asset.
