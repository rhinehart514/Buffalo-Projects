# Canvas Intelligence Engine - Technical Specification

## Overview

The Canvas Intelligence Engine is an AI-powered analysis system that reads student Business Model Canvases and provides structured insights for educators. It transforms the 9-block canvas from a static document into a living indicator of student understanding.

---

## Analysis Dimensions

### 1. Coherence Analysis

**Goal:** Detect if the 9 blocks tell a consistent, logical story.

**What We Check:**

| Relationship                        | Check                                  | Example Contradiction                              |
| ----------------------------------- | -------------------------------------- | -------------------------------------------------- |
| Customer Segments → Channels        | Do channels reach the segments?        | "Enterprise B2B" + "App Store distribution"        |
| Value Prop → Customer Segments      | Does value prop address segment needs? | "Time savings" for customers who prioritize cost   |
| Revenue Streams → Customer Segments | Can segments afford the pricing?       | "Subscription" for one-time-purchase customers     |
| Key Partners → Key Activities       | Do partners enable activities?         | Missing manufacturing partner for hardware product |
| Cost Structure → Key Resources      | Do costs reflect resources?            | "AI platform" with no compute costs                |
| Channels → Customer Relationships   | Does relationship type match channel?  | "Personal assistance" via "self-serve platform"    |

**Algorithm:**

```typescript
interface CoherenceCheck {
  relationship: [CanvasBlockId, CanvasBlockId];
  checkType: "alignment" | "completeness" | "feasibility";
  prompt: string;
  weight: number; // Importance of this check
}

const COHERENCE_CHECKS: CoherenceCheck[] = [
  {
    relationship: ["customerSegments", "channels"],
    checkType: "alignment",
    prompt: `Given these customer segments: "{customerSegments}"
             And these distribution channels: "{channels}"

             Analyze if the channels effectively reach the customer segments.
             Consider: geography, buying habits, media consumption, B2B vs B2C.

             Return JSON:
             {
               "aligned": boolean,
               "score": 0-100,
               "issues": string[],
               "suggestions": string[]
             }`,
    weight: 1.0,
  },
  // ... more checks
];
```

**Output:**

```typescript
interface CoherenceAnalysis {
  overallScore: number; // 0-100

  relationships: {
    blocks: [CanvasBlockId, CanvasBlockId];
    score: number;
    status: "strong" | "moderate" | "weak" | "contradictory";
    issue?: string;
    suggestion?: string;
  }[];

  // Most critical issues first
  topIssues: {
    severity: "critical" | "warning" | "suggestion";
    message: string;
    affectedBlocks: CanvasBlockId[];
  }[];
}
```

---

### 2. Depth Analysis

**Goal:** Assess how deeply the student understands their customer and market.

**Signals of Depth:**

| Signal                | Indicates Depth                                              | Indicates Surface-Level  |
| --------------------- | ------------------------------------------------------------ | ------------------------ |
| Specificity           | "Marketing managers at SaaS companies with 50-200 employees" | "Businesses"             |
| Quantification        | "Saves 3 hours per week on reporting"                        | "Saves time"             |
| Customer Voice        | "In interviews, users said..."                               | Generic assumptions      |
| Segmentation          | Multiple distinct segments with different needs              | Single generic segment   |
| Edge Cases            | Acknowledges limitations and non-customers                   | Claims everyone needs it |
| Competitive Awareness | Specific alternatives mentioned                              | "No competition"         |

**Analysis Prompt:**

```
Analyze this Business Model Canvas for depth of customer understanding:

Customer Segments: {customerSegments}
Value Propositions: {valuePropositions}
Customer Relationships: {customerRelationships}

Score each dimension 0-100:

1. SPECIFICITY: How specific and actionable are the segments?
   - 90-100: Named companies, exact titles, specific criteria
   - 70-89: Clear criteria, would know customer when you see them
   - 50-69: General industry/demographic, some criteria
   - 30-49: Broad categories, vague descriptions
   - 0-29: "Everyone", "businesses", undefined

2. EVIDENCE: How much customer evidence is present?
   - 90-100: Quotes, interview data, survey results cited
   - 70-89: References to customer conversations
   - 50-69: Some indication of customer contact
   - 30-49: Assumptions stated as assumptions
   - 0-29: Pure assumption presented as fact

3. DIFFERENTIATION: How well do they understand alternatives?
   - 90-100: Specific competitors named with positioning
   - 70-89: Category alternatives acknowledged
   - 50-69: Generic "competition exists"
   - 30-49: Dismissive of competition
   - 0-29: Claims no competition exists

Return JSON with scores, evidence quotes, and specific feedback.
```

**Output:**

```typescript
interface DepthAnalysis {
  overallScore: number;

  dimensions: {
    specificity: {
      score: number;
      evidence: string[]; // Quotes showing specificity
      genericStatements: string[]; // Statements to improve
    };
    customerEvidence: {
      score: number;
      evidenceCited: string[];
      assumptionsMadeAsFact: string[];
    };
    competitiveAwareness: {
      score: number;
      competitorsMentioned: string[];
      blindSpots: string[];
    };
  };

  // Actionable feedback
  toDeepen: {
    block: CanvasBlockId;
    currentState: string;
    suggestion: string;
    questionToAnswer: string;
  }[];
}
```

---

### 3. Evolution Analysis

**Goal:** Track how the student's thinking has changed over time.

**What We Track:**

```typescript
interface CanvasSnapshot {
  versionId: string;
  timestamp: Date;
  bmcData: CanvasState;

  // Computed at snapshot time
  coherenceScore: number;
  depthScore: number;
}

interface EvolutionAnalysis {
  // Version history
  snapshotCount: number;
  timeSpan: {
    first: Date;
    last: Date;
    activeDays: number;
  };

  // Change patterns
  editVelocity: {
    editsPerDay: number;
    pattern: "steady" | "burst" | "declining" | "increasing";
  };

  // Block-level changes
  blockChanges: {
    block: CanvasBlockId;
    changeCount: number;
    netDirection: "refined" | "pivoted" | "expanded" | "unchanged";
    significantChanges: {
      from: string;
      to: string;
      date: Date;
      interpretation: string; // AI explanation of what changed
    }[];
  }[];

  // Pivot detection
  pivots: {
    date: Date;
    type: "customer" | "value_prop" | "channel" | "model";
    magnitude: "minor" | "major" | "complete";
    interpretation: string;
    blocksAffected: CanvasBlockId[];
  }[];

  // Quality trajectory
  qualityTrend: {
    coherenceTrend: number[]; // Score over time
    depthTrend: number[];
    direction: "improving" | "stable" | "declining";
  };

  // Concerns
  stagnationRisk: {
    isStagnant: boolean;
    daysSinceSubstantiveEdit: number;
    stuckBlocks: CanvasBlockId[];
  };

  lastMinuteRisk: {
    percentEditsLast24h: number;
    percentEditsLastWeek: number;
    isRushed: boolean;
  };
}
```

**Pivot Detection Algorithm:**

```typescript
async function detectPivots(
  current: CanvasSnapshot,
  previous: CanvasSnapshot,
): Promise<Pivot | null> {
  const PIVOT_BLOCKS = [
    "customerSegments",
    "valuePropositions",
    "revenueStreams",
  ];

  const changes = PIVOT_BLOCKS.map((block) => ({
    block,
    similarity: await computeSemanticSimilarity(
      current.bmcData[block],
      previous.bmcData[block],
    ),
  }));

  const majorChanges = changes.filter((c) => c.similarity < 0.6);

  if (majorChanges.length === 0) return null;

  // Determine pivot type
  const pivotType = determinePivotType(majorChanges);
  const magnitude = majorChanges.length >= 2 ? "major" : "minor";

  return {
    date: current.timestamp,
    type: pivotType,
    magnitude,
    blocksAffected: majorChanges.map((c) => c.block),
    interpretation: await generatePivotInterpretation(
      current,
      previous,
      majorChanges,
    ),
  };
}
```

---

### 4. Red Flag Detection

**Goal:** Identify concerning patterns that need educator attention.

**Flags:**

| Flag                | Detection Method                                 | Severity |
| ------------------- | ------------------------------------------------ | -------- |
| Possible Copying    | Embedding similarity to templates/other students | High     |
| Last-Minute Rush    | >70% edits in final 24 hours                     | Medium   |
| Disconnected Blocks | No semantic links between related blocks         | Medium   |
| Over-Claiming       | Certainty without evidence                       | Low      |
| Scope Creep         | Adding segments/features without validation      | Low      |
| Echo Chamber        | Only references supporting evidence              | Low      |

**Implementation:**

```typescript
interface FlagAnalysis {
  flags: {
    type: FlagType;
    severity: "critical" | "warning" | "info";
    confidence: number;
    evidence: string;
    affectedBlocks: CanvasBlockId[];
    suggestion: string;
  }[];

  overallRiskLevel: "low" | "moderate" | "high";
}

// Copying detection
async function checkForCopying(
  canvas: CanvasState,
  templateEmbeddings: number[][],
  classmateEmbeddings: Map<string, number[][]>,
): Promise<CopyingFlag | null> {
  const canvasEmbedding = await embedCanvas(canvas);

  // Check against templates
  for (const template of templateEmbeddings) {
    const similarity = cosineSimilarity(canvasEmbedding, template);
    if (similarity > 0.92) {
      return {
        type: "possible_copying",
        severity: "critical",
        confidence: similarity,
        evidence: "High similarity to common template",
      };
    }
  }

  // Check against classmates
  for (const [studentId, embeddings] of classmateEmbeddings) {
    for (const embedding of embeddings) {
      const similarity = cosineSimilarity(canvasEmbedding, embedding);
      if (similarity > 0.88) {
        return {
          type: "possible_copying",
          severity: "warning",
          confidence: similarity,
          evidence: "High similarity to another student submission",
        };
      }
    }
  }

  return null;
}
```

---

## Full Analysis Pipeline

```typescript
interface CanvasIntelligenceResult {
  workspaceCode: string;
  analyzedAt: Date;
  canvasVersion: string;

  // Analysis results
  coherence: CoherenceAnalysis;
  depth: DepthAnalysis;
  evolution: EvolutionAnalysis;
  flags: FlagAnalysis;

  // Composite scores
  scores: {
    overall: number; // Weighted combination
    coherence: number;
    depth: number;
    evolution: number;

    trend: "improving" | "stable" | "declining";
    percentile?: number; // vs cohort
  };

  // Educator summary
  summary: {
    strengths: string[];
    concerns: string[];
    suggestedQuestions: string[]; // For office hours
    priorityLevel: "on_track" | "monitor" | "intervene";
  };
}

async function analyzeCanvas(
  workspaceCode: string,
  includeEvolution: boolean = true,
): Promise<CanvasIntelligenceResult> {
  // 1. Fetch current canvas
  const workspace = await getWorkspace(workspaceCode);

  // 2. Run parallel analyses
  const [coherence, depth, flags] = await Promise.all([
    analyzeCoherence(workspace.bmcData),
    analyzeDepth(workspace.bmcData),
    detectFlags(workspace.bmcData, workspaceCode),
  ]);

  // 3. Evolution analysis (requires history)
  let evolution: EvolutionAnalysis | null = null;
  if (includeEvolution) {
    const history = await getCanvasHistory(workspaceCode);
    evolution = await analyzeEvolution(workspace.bmcData, history);
  }

  // 4. Compute composite scores
  const scores = computeScores(coherence, depth, evolution, flags);

  // 5. Generate educator summary
  const summary = await generateSummary(coherence, depth, evolution, flags);

  return {
    workspaceCode,
    analyzedAt: new Date(),
    canvasVersion: workspace.versions[workspace.versions.length - 1].id,
    coherence,
    depth,
    evolution,
    flags,
    scores,
    summary,
  };
}
```

---

## Educator-Facing Views

### 1. Student Analysis Card

```
┌─────────────────────────────────────────────────────────────┐
│ Jordan Smith                                     Score: 72  │
│ "EcoTrack - Sustainability Tracking for SMBs"   ▲ improving │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ Coherence     ████████░░  78    Depth    ██████░░░░  62    │
│                                                             │
│ ⚠ 2 Concerns:                                              │
│   • Customer segment is broad - needs narrowing            │
│   • Revenue model doesn't match customer buying habits     │
│                                                             │
│ ✓ Strengths:                                               │
│   • Strong understanding of competitive landscape          │
│   • Evidence of 3 customer interviews                      │
│                                                             │
│ 📅 Last edit: 2 days ago  |  📈 4 versions  |  🔄 1 pivot  │
│                                                             │
│ [View Full Analysis]  [Schedule Check-in]  [Send Feedback] │
└─────────────────────────────────────────────────────────────┘
```

### 2. Cohort Overview

```
┌─────────────────────────────────────────────────────────────┐
│ ENT 301 - Spring 2026                      28 students     │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│ Attention Queue (5 students need intervention)             │
│ ┌─────────────────────────────────────────────────────────┐│
│ │ 🔴 Alex P.    - No activity for 9 days                 ││
│ │ 🔴 Sam K.     - Quality declining, stuck on channels   ││
│ │ 🟡 Jordan S.  - Customer segment needs narrowing       ││
│ │ 🟡 Chris M.   - Last-minute rush pattern detected      ││
│ │ 🟡 Taylor R.  - High template similarity               ││
│ └─────────────────────────────────────────────────────────┘│
│                                                             │
│ Class Struggle Points                                       │
│ ┌─────────────────────────────────────────────────────────┐│
│ │ Revenue Streams    ████████████████░░░░  35% struggling ││
│ │ Customer Segments  ██████████████░░░░░░  28% struggling ││
│ │ Key Partners       ████████░░░░░░░░░░░░  15% struggling ││
│ └─────────────────────────────────────────────────────────┘│
│                                                             │
│ Score Distribution                                          │
│ ┌─────────────────────────────────────────────────────────┐│
│ │     ▁▂▃▅▇▇▅▃▂▁                                         ││
│ │    40  50  60  70  80  90                              ││
│ │                 ↑ class average: 68                    ││
│ └─────────────────────────────────────────────────────────┘│
│                                                             │
│ [Export Report]  [Schedule Class Discussion]  [View All]   │
└─────────────────────────────────────────────────────────────┘
```

---

## API Endpoints

```typescript
// Run analysis on a single canvas
POST /api/ai/analyze-canvas
Body: { workspaceCode: string, includeEvolution?: boolean }
Response: CanvasIntelligenceResult

// Get analysis for educator's workspace
GET /api/educator/workspace/{code}/analysis
Response: {
  students: StudentAnalysisSummary[];
  cohortStats: CohortAnalytics;
  attentionQueue: InterventionTrigger[];
}

// Get detailed analysis for specific student
GET /api/educator/student/{workspaceCode}/analysis
Response: CanvasIntelligenceResult

// Trigger batch analysis for entire cohort
POST /api/educator/workspace/{code}/analyze-all
Response: { jobId: string, estimatedTime: number }

// Get analysis job status
GET /api/educator/jobs/{jobId}
Response: { status: 'pending' | 'processing' | 'complete', progress: number }
```

---

## Cost Considerations

**Per-Canvas Analysis Cost:**

- ~4 Gemini API calls per full analysis
- ~8,000 tokens input, ~2,000 tokens output
- Estimated cost: $0.02 - $0.05 per analysis

**Optimization Strategies:**

1. Cache analysis results, invalidate on canvas edit
2. Incremental analysis (only re-analyze changed blocks)
3. Batch processing during off-peak hours
4. Tiered analysis (quick scan vs deep dive)

---

## Privacy & Security

1. **Student Data:** Analysis stored per-workspace, only visible to workspace educator
2. **Cross-Student Comparison:** Embeddings stored without identifiers for copying detection
3. **Educator Access:** Only verified educators with workspace ownership can view analysis
4. **Retention:** Analysis deleted when workspace is deleted
5. **Export:** All exports anonymized by default

---

## Success Metrics

| Metric              | Target                  | Measurement                  |
| ------------------- | ----------------------- | ---------------------------- |
| Analysis Accuracy   | >85% educator agreement | Spot-check surveys           |
| False Positive Rate | <10% for flags          | Educator dismissal rate      |
| Time Saved          | 5+ hours/week           | Educator self-report         |
| Early Intervention  | 50% earlier detection   | Time to first flag vs manual |
| Student Outcomes    | Improved final scores   | Pre/post comparison          |

---

## Implementation Phases

### Phase 1: Core Analysis (Weeks 1-3)

- Coherence scoring (basic relationships)
- Depth scoring (specificity + evidence)
- Single-canvas analysis endpoint
- Basic educator view

### Phase 2: Evolution + Flags (Weeks 4-6)

- Version history tracking
- Pivot detection
- Flag system (copying, rushing)
- Attention queue

### Phase 3: Cohort Intelligence (Weeks 7-8)

- Batch analysis
- Cohort statistics
- Struggle heat map
- Class-wide recommendations

### Phase 4: Refinement (Ongoing)

- Accuracy improvements based on feedback
- Additional coherence checks
- Benchmark data collection
- Research export features
