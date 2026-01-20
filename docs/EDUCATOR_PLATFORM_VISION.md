# Buffalo Projects: Educator Platform Vision

## The Deep Problem

Professors assigning project-based entrepreneurship courses face a fundamental visibility crisis:

**They're grading outputs, not learning.**

A student's final Business Model Canvas tells you nothing about:

- Whether they actually talked to customers or made it up
- If their thinking evolved through iteration or stayed static
- Where they got stuck and what helped them break through
- Whether they collaborated or worked in isolation
- If the work represents genuine learning or last-minute cramming

**The current state:** Professors rely on office hours, sporadic check-ins, and gut instinct. They catch struggling students too late. They can't scale their attention across 30-100 students. Peer learning happens accidentally, not systematically.

---

## Vision: The Educator Operating System for Project-Based Learning

Buffalo Projects becomes the **intelligence layer** between educators and student entrepreneurial journeys.

Not a grading tool. Not an LMS. An **insight engine** that gives educators X-ray vision into how students think, learn, and evolve.

---

## Core Value Propositions

### For Educators

1. **See progress, not just output** - Understand how students' thinking evolves
2. **Intervene early** - Get alerted before students fail, not after
3. **Scale personal attention** - AI does the reading, you do the mentoring
4. **Enable peer learning** - Structure collaboration without managing it
5. **Generate research data** - Aggregate insights for publications

### For Students

1. **Get feedback faster** - AI and peers, not just overworked professors
2. **Track your own growth** - See how your thinking has evolved
3. **Learn from peers** - Structured exposure to other approaches
4. **Build portfolio** - Export your journey for interviews

### For Institutions

1. **Outcome data** - Evidence of learning beyond grades
2. **Pedagogical insights** - What teaching methods actually work
3. **Accreditation support** - Documented competency development

---

## Feature Architecture

### Tier 1: Intelligence Layer (Highest Value)

#### 1.1 Canvas Intelligence Engine

**What it does:** AI reads every student's Business Model Canvas and provides structured analysis.

**Components:**

```typescript
interface CanvasIntelligence {
  // Logical Analysis
  coherenceScore: number; // 0-100: Do the 9 blocks tell a consistent story?
  contradictions: Contradiction[]; // "Your customer segment says B2B but channels say App Store"
  assumptions: Assumption[]; // Implicit assumptions that need validation

  // Depth Analysis
  customerUnderstanding: {
    score: number;
    evidence: string[]; // Quotes/specifics that show real insight
    surfaceLevel: string[]; // Generic statements that need deepening
  };

  // Evolution Analysis
  thinkingEvolution: {
    pivotCount: number;
    pivotQuality: "lateral" | "deeper" | "reactive";
    stagnationRisk: boolean;
  };

  // Red Flags
  concerns: {
    possibleCopying: boolean; // Similarity to templates or other students
    lastMinuteRush: boolean; // All changes in final 24 hours
    disconnectedThinking: boolean; // Blocks don't reference each other
  };
}
```

**Educator View:**

- Dashboard showing all students' intelligence scores
- Drill-down into any student for detailed analysis
- Trend lines showing class-wide patterns
- Export for research/grading support

**Why it's highest value:**

- Saves 10+ hours per week of reading student work
- Catches problems invisible to human review
- Provides objective scaffolding for subjective evaluation
- No competitor does this for entrepreneurship education

---

#### 1.2 Intervention Intelligence

**What it does:** Proactively identifies students who need help before they ask (or fail).

**Trigger System:**

```typescript
interface InterventionTrigger {
  studentId: string;
  triggerType:
    | "inactivity" // No edits in X days
    | "stagnation" // Same section edited repeatedly without progress
    | "quality_drop" // Recent work worse than earlier work
    | "isolation" // Not engaging with peer features
    | "confusion_signal" // Rapid contradictory changes
    | "scope_creep" // Adding too much without validation
    | "validation_gap"; // Claims without evidence

  severity: "watch" | "suggest" | "urgent";

  context: {
    lastActivity: Date;
    recentPattern: string;
    suggestedAction: string;
  };

  // AI-generated conversation starter
  icebreaker: string; // "I noticed your customer segment shifted - what prompted that?"
}
```

**Educator Interface:**

- Daily digest email with students needing attention
- In-app "Attention Queue" sorted by severity
- One-click "Schedule Check-in" that pre-populates context
- "I've addressed this" dismissal with optional notes

**Why it's highest value:**

- Transforms reactive teaching to proactive mentoring
- Catches the quiet struggling students who don't ask for help
- Provides conversation starters so check-ins are efficient
- Creates documentation of educator engagement

---

#### 1.3 Evidence Validation Engine

**What it does:** Analyzes student-uploaded evidence (interview notes, survey results, prototypes) to verify claims.

**Components:**

```typescript
interface EvidenceAnalysis {
  documentId: string;

  // Extraction
  extractedInsights: Insight[];
  customerQuotes: Quote[];
  dataPoints: DataPoint[];

  // Validation
  claimsSupported: {
    claim: string; // From their canvas
    evidence: string; // From uploaded doc
    strength: "strong" | "moderate" | "weak" | "contradicts";
  }[];

  // Gaps
  unsupportedClaims: string[]; // Canvas claims with no evidence
  unusedEvidence: string[]; // Evidence not reflected in canvas

  // Timeline
  validationJourney: {
    date: Date;
    milestone: string;
    evidenceCount: number;
  }[];
}
```

**Why it's highest value:**

- Proves students did actual customer discovery
- Connects evidence to specific canvas blocks
- Creates audit trail of learning
- Differentiates serious students from those gaming the system

---

### Tier 2: Peer Learning Engine

#### 2.1 Structured Peer Review Rounds

**What it does:** Educators set up peer feedback sessions with AI-guided review criteria.

**Flow:**

1. **Educator Creates Round**

   ```typescript
   interface PeerReviewRound {
     id: string;
     workspaceCode: string;
     title: string;
     dueDate: Date;

     // What to review
     focusBlocks: CanvasBlockId[]; // e.g., just "valuePropositions" and "customerSegments"

     // AI-generated rubric based on focus
     reviewGuide: {
       lookFor: string[];
       questionsToAsk: string[];
       redFlags: string[];
     };

     // Matching strategy
     matching:
       | "random"
       | "similar_stage"
       | "complementary_skills"
       | "different_ideas";
     reviewsPerStudent: number; // typically 2-3

     // Anonymity
     anonymous: boolean;
   }
   ```

2. **Students Complete Reviews**
   - See assigned peer's canvas (anonymized if configured)
   - AI provides inline hints: "This customer segment seems broad - what would make it more specific?"
   - Structured feedback form with required elements
   - Optional: AI suggests improvements to feedback before submission

3. **Students Receive Feedback**
   - Aggregated peer feedback with AI synthesis
   - Common themes highlighted
   - Actionable suggestions ranked by frequency
   - "Surprising perspective" callouts

4. **Educator Sees Meta-Analysis**
   - Quality of feedback given (are students engaging thoughtfully?)
   - Patterns in what peers notice
   - Students who gave/received particularly valuable feedback
   - Topics to address in class based on common misconceptions

**Why it's highest value:**

- Multiplies feedback capacity 3-5x without more educator time
- Teaches critical evaluation (learning by reviewing)
- Creates natural collaboration without forced group projects
- Generates rich data about where students struggle collectively

---

#### 2.2 Skill-Based Matching

**What it does:** Connects students who can help each other based on complementary strengths/needs.

```typescript
interface StudentProfile {
  // Self-reported
  skills: string[]; // "UX design", "financial modeling"
  needsHelpWith: string[]; // "customer interviews", "technical architecture"

  // AI-inferred from work
  strengths: {
    area: string;
    confidence: number;
    evidence: string; // Quote from their canvas
  }[];

  weaknesses: {
    area: string;
    confidence: number;
    suggestion: string; // What would help
  }[];
}

interface Match {
  student1: string;
  student2: string;
  matchReason: string; // "Alex's UX skills could help Jordan's usability gap"
  suggestedCollaboration: string;
  strength: number;
}
```

**Educator Controls:**

- Enable/disable matching
- Approve suggested matches before revealing to students
- Set boundaries (same project stage only, etc.)
- Track collaboration outcomes

---

### Tier 3: Cohort Intelligence

#### 3.1 Class-Wide Analytics Dashboard

**What it does:** Shows the cohort as a system, not just individual students.

**Visualizations:**

1. **Progress Distribution**
   - Histogram of stages (idea → research → prototype → etc.)
   - Expected vs actual distribution
   - Week-over-week movement

2. **Struggle Heat Map**
   - Which canvas blocks have lowest scores class-wide
   - Which blocks show most revision without improvement
   - Correlation between block struggles (students stuck on X also stuck on Y)

3. **Velocity Tracking**
   - Activity trends over the semester
   - Pre-deadline spikes (indicates procrastination culture)
   - Sustained engagement vs burst patterns

4. **Cluster Analysis**
   - Natural groupings by idea similarity
   - Network graph of peer interactions
   - Isolated students vs connected students

5. **Quality Trajectory**
   - Class-wide quality score over time
   - Identifying inflection points (what happened week 6?)
   - Comparison to previous cohorts

**Why it's highest value:**

- Informs curriculum adjustments in real-time
- Provides evidence for pedagogical research
- Identifies systemic issues vs individual struggles
- Creates accountability data for program evaluation

---

#### 3.2 Cohort Benchmarking

**What it does:** Compares current cohort to historical data.

```typescript
interface CohortBenchmark {
  currentCohort: {
    semester: string;
    studentCount: number;
    avgCanvasScore: number;
    avgPivotCount: number;
    evidenceUploadRate: number;
    peerReviewQuality: number;
  };

  historicalBenchmarks: {
    allTime: BenchmarkData;
    sameInstructor: BenchmarkData;
    sameInstitution: BenchmarkData;
    sameCourseLevel: BenchmarkData;
  };

  insights: {
    aboveAverage: string[];
    belowAverage: string[];
    suggestions: string[];
  };
}
```

**Grows more valuable over time** - Network effect as more educators use the platform.

---

### Tier 4: Educator Tools

#### 4.1 Office Hours Intelligence

**What it does:** Makes every office hour conversation more productive.

**Before Meeting:**

```typescript
interface OfficeHoursPrep {
  student: StudentSummary;

  projectState: {
    currentStage: string;
    recentChanges: Change[];
    stuckPoints: string[];
    aiSummary: string; // "Jordan has iterated on customer segment 4 times..."
  };

  suggestedAgenda: {
    priority: "high" | "medium" | "low";
    topic: string;
    context: string;
    questionToAsk: string;
  }[];

  previousMeetings: MeetingNote[];

  peerFeedback: string[]; // What peers noticed
}
```

**After Meeting:**

- Quick logging interface (what was discussed, action items)
- AI suggests follow-up triggers
- Links meeting notes to student's project

---

#### 4.2 Curriculum Response System

**What it does:** Suggests real-time curriculum adjustments based on cohort data.

```typescript
interface CurriculumSuggestion {
  trigger: string; // "65% of students struggling with customer segments"
  suggestion: string; // "Consider a workshop on customer interview techniques"
  urgency: "this_week" | "next_unit" | "next_semester";
  resources: Resource[]; // Templates, readings, activities
  expectedImpact: string;
}
```

---

#### 4.3 Research Export

**What it does:** Generates anonymized datasets for academic research.

- Export cohort data in standard formats
- Built-in anonymization
- Longitudinal tracking across semesters
- Co-authorship facilitation for students

---

## Implementation Prioritization

### Phase 1: Foundation (8 weeks)

**Goal:** Core intelligence that provides immediate value

1. **Canvas Intelligence Engine v1**
   - Coherence scoring
   - Basic contradiction detection
   - Evolution tracking

2. **Intervention System v1**
   - Inactivity triggers
   - Daily digest emails
   - Basic attention queue

3. **Educator Dashboard v1**
   - Student list with scores
   - Drill-down views
   - Basic filtering

### Phase 2: Peer Engine (6 weeks)

**Goal:** Multiply feedback capacity

1. **Peer Review Rounds**
   - Round creation
   - Anonymous matching
   - Feedback collection
   - Synthesis view

2. **Skill Matching v1**
   - Self-reported profiles
   - Manual matching by educator

### Phase 3: Cohort Intelligence (6 weeks)

**Goal:** Class-level insights

1. **Analytics Dashboard**
   - Progress distribution
   - Struggle heat map
   - Velocity tracking

2. **Benchmarking v1**
   - Same-instructor comparison
   - Basic recommendations

### Phase 4: Advanced Features (Ongoing)

**Goal:** Differentiation and depth

1. **Evidence Validation**
2. **Office Hours Intelligence**
3. **Curriculum Response**
4. **Research Export**

---

## Technical Architecture

### AI Infrastructure

```
┌─────────────────────────────────────────────────────────────┐
│                    Analysis Pipeline                         │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │   Document   │───▶│   Gemini     │───▶│   Insight    │  │
│  │   Ingestion  │    │   Analysis   │    │   Storage    │  │
│  └──────────────┘    └──────────────┘    └──────────────┘  │
│         │                   │                   │           │
│         ▼                   ▼                   ▼           │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐  │
│  │  Canvas Data │    │  Embeddings  │    │  Triggers    │  │
│  │  Extraction  │    │  for Matching│    │  & Alerts    │  │
│  └──────────────┘    └──────────────┘    └──────────────┘  │
│                                                              │
└─────────────────────────────────────────────────────────────┘
```

### Data Model Extensions

```typescript
// New collections
interface CanvasAnalysis {
  workspaceCode: string;
  analyzedAt: Timestamp;
  version: number; // Links to workspace version

  coherence: CoherenceAnalysis;
  depth: DepthAnalysis;
  evolution: EvolutionAnalysis;
  flags: FlagAnalysis;

  overallScore: number;
  trend: "improving" | "stable" | "declining";
}

interface InterventionQueue {
  edWorkspaceCode: string;
  triggers: InterventionTrigger[];
  lastUpdated: Timestamp;
}

interface PeerReviewRound {
  id: string;
  edWorkspaceCode: string;
  config: PeerReviewConfig;
  assignments: PeerAssignment[];
  submissions: PeerReviewSubmission[];
  synthesis: PeerReviewSynthesis[];
  status: "draft" | "active" | "reviewing" | "completed";
}

interface CohortAnalytics {
  edWorkspaceCode: string;
  computedAt: Timestamp;

  distribution: StageDistribution;
  heatmap: StruggleHeatmap;
  velocity: VelocityData;
  clusters: ClusterAnalysis;
  benchmarks: BenchmarkComparison;
}
```

### API Structure

```
/api/educator/
├── workspace/
│   ├── [code]/
│   │   ├── analytics/          # Cohort analytics
│   │   ├── interventions/      # Attention queue
│   │   ├── peer-rounds/        # Peer review management
│   │   └── export/             # Research exports
│   └── create/
│
├── student/
│   ├── [workspaceCode]/
│   │   ├── analysis/           # Individual analysis
│   │   ├── timeline/           # Activity timeline
│   │   └── prep/               # Office hours prep
│   └── compare/
│
├── ai/
│   ├── analyze-canvas/         # Run canvas analysis
│   ├── generate-triggers/      # Check for interventions
│   ├── match-peers/            # Generate peer matches
│   └── synthesize-feedback/    # Aggregate peer reviews
│
└── verify/
    ├── start/                  # Start .edu verification
    ├── confirm/                # Confirm code
    └── status/                 # Check status
```

---

## Competitive Moat

### Why This Is Defensible

1. **Data Network Effects**
   - Every cohort improves benchmarking
   - Historical comparisons get richer over time
   - AI models trained on entrepreneurship-specific data

2. **Workflow Lock-In**
   - Integrated into teaching process
   - Switching cost = rebuilding historical data
   - Students expect the tooling

3. **Domain Expertise**
   - Built specifically for entrepreneurship education
   - Not a generic LMS trying to adapt
   - Features that only make sense in this context

4. **Community**
   - Educators sharing best practices
   - Template library from successful cohorts
   - Research collaboration opportunities

---

## Pricing Model (Future)

### Freemium Structure

**Free Tier:**

- 1 workspace, up to 20 students
- Basic canvas view
- Manual progress tracking
- No AI features

**Educator Pro ($29/mo):**

- Unlimited workspaces
- Up to 50 students per workspace
- Canvas Intelligence Engine
- Intervention alerts
- Peer review rounds
- Basic analytics

**Department ($199/mo):**

- Up to 10 educators
- 100 students per workspace
- Full cohort analytics
- Benchmarking
- Research export
- API access

**Institution (Custom):**

- Unlimited educators
- SSO integration
- Custom benchmarks
- White labeling
- Priority support
- Data residency options

---

## Success Metrics

### Educator Adoption

- Workspaces created
- Students per workspace
- Daily active educators
- Feature utilization rates

### Intervention Effectiveness

- Time to intervention (how early do we catch problems?)
- Intervention → improvement correlation
- Student outcomes after flagging

### Peer Learning Impact

- Peer review completion rates
- Feedback quality scores
- Student improvement after peer rounds

### Platform Stickiness

- Semester-over-semester retention
- Referral rate
- Time spent in platform

---

## Open Questions for User Research

1. **What's the minimum viable intelligence?**
   - Would educators pay for coherence scoring alone?
   - Or do they need the full analysis suite?

2. **Peer review appetite**
   - Do educators trust peer feedback?
   - What level of anonymity do they want?

3. **Benchmark interest**
   - How valuable is comparison to other cohorts?
   - Privacy concerns about sharing aggregate data?

4. **Integration needs**
   - Must integrate with Canvas/Blackboard?
   - Or is standalone acceptable?

5. **Time investment**
   - How much setup time is acceptable?
   - Who configures - educators or TAs?

---

## Immediate Next Steps

1. **Educator Interviews**
   - 5-10 professors currently teaching entrepreneurship
   - Validate pain points and priorities
   - Gauge willingness to pay

2. **Canvas Intelligence Prototype**
   - Build analysis pipeline for single canvas
   - Test with real student work (anonymized)
   - Validate accuracy and usefulness

3. **Educator Dashboard Mockups**
   - Design the core educator experience
   - Get feedback before building

4. **Pricing Validation**
   - Survey on pricing sensitivity
   - Identify must-have vs nice-to-have features

---

_This document represents the north star vision. Implementation will be iterative based on user feedback and technical feasibility._
