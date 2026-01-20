# Buffalo Projects: Capability Surface Pivot

> **The Thesis**: Products are no longer answers to predefined problems. They are capability surfaces that users project intent onto. We don't build features—we release bounded, powerful capability that absorbs cognitive labor and improves through use.

---

## 1. Product Vision & Positioning

### The Problem We Actually Solve

**Structured thinking is invisible labor.**

Students, founders, researchers, and builders do enormous cognitive work:

- Clarifying value propositions
- Mapping customer segments
- Identifying key activities and resources
- Documenting evidence and progress

This work happens in scattered docs, slides, and conversations. When it's time for feedback—from a professor, advisor, mentor, or investor—the person giving feedback has no visibility into:

- How the thinking evolved
- What evidence backs assertions
- Where the person is actually stuck
- What progress has been made

The result: **Feedback is generic, late, and often wrong** because the observer can't see the work.

### The Solution: Make Structured Thinking Legible

Buffalo Projects is a **capability surface for making structured thinking legible**.

- **For creators**: A substrate that absorbs the cognitive labor of organizing ideas, tracking progress, and documenting evolution—without requiring adherence to any particular framework.

- **For observers**: A window into how thinking evolved, what evidence exists, where someone is stuck, and what they need—without requiring the creator to prepare a presentation.

### Positioning Statement

**Buffalo Projects makes structured thinking legible.**

While tools like Notion give you a blank canvas, and tools like LivePlan force you into rigid templates, Buffalo Projects provides:

- **Structured enough** to surface patterns and enable observation
- **Flexible enough** to accommodate any framework or approach
- **Intelligent enough** to surface what matters without being asked

### What We Are NOT

- ❌ A public portfolio platform
- ❌ A social network for builders
- ❌ A business plan generator
- ❌ A grading/assessment tool
- ❌ A "startup in a box" with rigid stages

### What We ARE

- ✅ A substrate that makes thinking visible
- ✅ An observation layer that surfaces signals
- ✅ A feedback mechanism that improves through use
- ✅ A capability surface users project intent onto

---

## 2. Codebase Audit: Keep, Kill, Modify

### KILL (Remove Entirely)

These features embody the old vision and must be removed:

| Feature              | Location                                                        | Reason                                       |
| -------------------- | --------------------------------------------------------------- | -------------------------------------------- |
| Public Gallery       | `app/(public)/`, `app/(app)/dashboard/discover/`                | Core of old "portfolio platform" identity    |
| Public Project Pages | `app/(public)/p/[slug]/`                                        | Public visibility is not the goal            |
| Members Directory    | `app/(public)/members/`                                         | Social discovery is not the goal             |
| Collections          | `app/(public)/collections/`                                     | Curation is not the goal                     |
| Gives/Asks Matching  | `src/stores/galleryStore.ts`, `src/services/matchingService.ts` | Peer exchange was for portfolio platform     |
| Appreciations/Views  | `workspace.appreciations`, `workspace.views`                    | Vanity metrics for portfolio                 |
| Comments (public)    | `src/services/commentService.ts`                                | Public engagement not the goal               |
| Publish Flow         | `src/components/workspace/publishing/`                          | No publishing—all work is private by default |
| TwentySix Program    | `app/26/`, `src/services/twentySixService.ts`                   | Marketing program, not core product          |
| Waitlist             | `src/services/waitlistService.ts`                               | Launch artifact                              |

### KEEP (Core Infrastructure)

These provide the foundation for the new vision:

| Feature                    | Location                                                  | Why Keep                        |
| -------------------------- | --------------------------------------------------------- | ------------------------------- |
| Workspace Editor           | `app/(app)/edit/[code]/`                                  | Core creation experience        |
| Business Model Canvas      | `src/components/workspace/canvas/`                        | First framework instance        |
| Version History            | `src/components/workspace/common/VersionHistory.tsx`      | Evolution is core to legibility |
| Document/Evidence System   | `src/components/workspace/documents/`                     | Evidence is core to depth       |
| Offline-First Architecture | `src/services/localWorkspaceService.ts`, `syncService.ts` | Essential for reliability       |
| Firebase Infrastructure    | `src/services/firebase*.ts`                               | Database layer                  |
| Gemini Integration         | `src/services/geminiService.ts`                           | AI backbone                     |
| EdWorkspace Model          | `src/types/index.ts:EdWorkspace`                          | Educator observation model      |
| Canvas Intelligence Types  | `src/types/canvasIntelligence.ts`                         | Analysis infrastructure         |
| Educator Verification      | `src/services/educatorVerificationService.ts`             | Access control for observers    |

### MODIFY (Significant Refactoring)

| Feature                        | Current State                  | Target State                                                  |
| ------------------------------ | ------------------------------ | ------------------------------------------------------------- |
| `Workspace` type               | BMC-specific with 50+ fields   | Generic `Project` with framework-agnostic blocks              |
| `bmcData: CanvasState`         | Hardcoded 9 BMC blocks         | `content: Record<string, Block>` with `frameworkId` reference |
| `canvasIntelligenceService.ts` | BMC-specific analysis          | Framework-agnostic coherence/depth engine                     |
| Navigation                     | Gallery links, publish CTAs    | Workspace-first, observer dashboard                           |
| Dashboard                      | Projects + discover + activity | Projects + enrolled workspaces + attention surface            |
| Groups → EdWorkspace           | Partial implementation         | Complete workspace observation model                          |

---

## 3. Frozen Primitives & Data Model

> "Freeze the primitives. Define feedback signals. Set constraints. Walk away."

### Core Primitives (Frozen Schema)

These schemas should NOT change. All future features work within these boundaries.

```typescript
/**
 * Project - A unit of structured thinking
 * Framework-agnostic: can hold BMC, Lean Canvas, PRD, thesis, etc.
 */
interface Project {
  id: string;
  code: string; // BUF-XXXX
  ownerId: string;

  // Framework association (extensible, not hardcoded)
  frameworkId: string; // "bmc" | "lean" | "prd" | "thesis" | "custom"

  // Content - generic block storage
  content: Record<string, Block>; // keyed by block ID

  // Metadata
  name: string;
  description?: string;
  stage?: ProjectStage;

  // Evidence
  evidence: Evidence[];

  // Evolution (append-only)
  versions: Version[];

  // Observation context
  workspaceCode?: string; // EdWorkspace association

  // Timestamps
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

/**
 * Block - A unit of content within a framework
 */
interface Block {
  id: string;
  content: string;
  updatedAt: Timestamp;
  linkedEvidence?: string[]; // Evidence IDs
}

/**
 * Evidence - Supporting material for assertions
 */
interface Evidence {
  id: string;
  type: "document" | "link" | "note" | "image";
  title: string;
  content?: string; // Extracted/summarized
  source: string; // URL or storage path
  linkedBlocks: string[]; // Block IDs this supports
  addedAt: Timestamp;
}

/**
 * Version - A snapshot of project state (append-only)
 */
interface Version {
  id: string;
  timestamp: Timestamp;
  content: Record<string, string>; // Block ID → content snapshot
  trigger: "auto" | "manual" | "checkpoint";
  note?: string;
}

/**
 * Framework - Defines structure for a type of project
 * Initially we ship with BMC, but this enables extension
 */
interface Framework {
  id: string;
  name: string;
  description: string;
  blocks: BlockDefinition[];
  relationships: RelationshipDefinition[]; // Which blocks should cohere
  defaultStages?: string[];
}

interface BlockDefinition {
  id: string;
  name: string;
  description: string;
  hint?: string;
  order: number;
}

interface RelationshipDefinition {
  from: string; // Block ID
  to: string; // Block ID
  type: "supports" | "depends" | "validates" | "contradicts";
  description: string;
}

/**
 * EdWorkspace - Observation context for an educator
 * (Already exists, keep as-is with minor additions)
 */
interface EdWorkspace {
  // ... existing fields ...

  // ADD: Framework constraint
  defaultFramework?: string; // Framework all projects use
  allowCustomFramework?: boolean;
}

/**
 * Signal - A captured feedback event
 * This is how the system learns
 */
interface Signal {
  id: string;
  type: SignalType;
  sourceType: "system" | "educator" | "student";
  sourceId: string;
  targetType: "project" | "suggestion" | "insight" | "block";
  targetId: string;
  value: "positive" | "negative" | "neutral";
  context?: Record<string, unknown>;
  timestamp: Timestamp;
}

type SignalType =
  | "suggestion_accepted"
  | "suggestion_dismissed"
  | "intervention_acted"
  | "intervention_ignored"
  | "insight_useful"
  | "insight_wrong"
  | "feedback_given"
  | "edit_made"
  | "block_expanded"
  | "block_neglected";
```

### Framework: Business Model Canvas (First Instance)

```typescript
const BMC_FRAMEWORK: Framework = {
  id: "bmc",
  name: "Business Model Canvas",
  description: "Osterwalder's 9-block business model framework",
  blocks: [
    { id: "keyPartners", name: "Key Partners", order: 1, ... },
    { id: "keyActivities", name: "Key Activities", order: 2, ... },
    { id: "keyResources", name: "Key Resources", order: 3, ... },
    { id: "valuePropositions", name: "Value Propositions", order: 4, ... },
    { id: "customerRelationships", name: "Customer Relationships", order: 5, ... },
    { id: "channels", name: "Channels", order: 6, ... },
    { id: "customerSegments", name: "Customer Segments", order: 7, ... },
    { id: "costStructure", name: "Cost Structure", order: 8, ... },
    { id: "revenueStreams", name: "Revenue Streams", order: 9, ... },
  ],
  relationships: [
    { from: "valuePropositions", to: "customerSegments", type: "validates", ... },
    { from: "keyActivities", to: "valuePropositions", type: "supports", ... },
    { from: "keyResources", to: "keyActivities", type: "supports", ... },
    { from: "channels", to: "customerSegments", type: "validates", ... },
    { from: "revenueStreams", to: "valuePropositions", type: "validates", ... },
    { from: "costStructure", to: "keyResources", type: "depends", ... },
    { from: "costStructure", to: "keyActivities", type: "depends", ... },
    { from: "keyPartners", to: "keyActivities", type: "supports", ... },
  ]
}
```

---

## 4. MCP: Minimum Complete Product

> "The smallest autonomous system that removes a behavior users resent performing themselves."

### The Resented Behaviors

**For Educators/Observers:**

- Manually reviewing 30+ canvases to find who needs help
- Asking generic questions because they can't see the work
- Missing students who are stuck until it's too late
- Giving feedback that doesn't account for evolution

**For Students/Creators:**

- Preparing presentations of work-in-progress
- Explaining context repeatedly to different observers
- Not knowing if their thinking is coherent
- Working in isolation without feedback loops

### The MCP: Continuous Legibility

The smallest autonomous system that makes structured thinking continuously legible:

#### For Creators (Students)

1. **Canvas Editor** - Framework-aware editing with inline expansion
2. **Evidence Linking** - Attach documents/links to blocks
3. **Auto-versioning** - Snapshots without explicit action
4. **Coherence Hints** - Passive signals when blocks contradict (not gates)

#### For Observers (Educators)

1. **Workspace Dashboard** - All enrolled projects at a glance
2. **Attention Queue** - Who needs help right now, ranked
3. **Project Deep Dive** - See evolution, evidence, coherence without asking
4. **One-Click Context** - Prep for any conversation instantly

#### For The System (Learning)

1. **Signal Capture** - Log all feedback events (accepts, dismisses, edits)
2. **Adaptation Weights** - Adjust coherence thresholds, attention triggers
3. **No Code Changes** - The system improves through use, not deploys

### MCP Feature Matrix

| Feature                  | Creator  | Observer | System                | Phase |
| ------------------------ | -------- | -------- | --------------------- | ----- |
| Canvas Editor (BMC)      | ✅ Core  | View     | —                     | 1     |
| Evidence Linking         | ✅ Core  | View     | —                     | 1     |
| Auto-versioning          | ✅ Core  | View     | —                     | 1     |
| EdWorkspace Join         | ✅ Core  | ✅ Core  | —                     | 1     |
| Workspace Dashboard      | —        | ✅ Core  | —                     | 1     |
| Coherence Analysis       | Hint     | View     | Signal capture        | 1     |
| Depth Analysis           | —        | View     | Signal capture        | 1     |
| Attention Queue          | —        | ✅ Core  | Signal capture        | 1     |
| Evolution View           | View     | ✅ Core  | —                     | 1     |
| Passive Coherence Hints  | ✅ Core  | —        | Learn from dismissals | 2     |
| Suggested Questions      | —        | ✅ Core  | Learn from usage      | 2     |
| Intervention Alerts      | —        | ✅ Core  | Learn from actions    | 2     |
| Peer Visibility (opt-in) | Optional | Control  | —                     | 2     |
| Additional Frameworks    | ✅ Core  | —        | —                     | 3     |

---

## 5. Phased Feature Roadmap

### Phase 1: Foundation (Weeks 1-3)

**Goal**: Ship the MCP for BMC in classroom contexts

#### Kill Tasks

- [ ] Remove public routes (`/p/[slug]`, `/members`, `/collections`, `/dashboard/discover`)
- [ ] Remove gallery store and matching service
- [ ] Remove publish flow components
- [ ] Remove appreciations/views/comments
- [ ] Remove TwentySix program
- [ ] Update navigation to remove public links

#### Build Tasks

- [ ] Fix TypeScript errors in `canvasIntelligenceService.ts` (10 errors)
- [ ] Fix linting errors (19 errors)
- [ ] Complete EdWorkspace CRUD (service + store)
- [ ] Build workspace join flow (`/join/[code]`)
- [ ] Build educator dashboard (`/dashboard/workspaces/[code]`)
- [ ] Implement attention queue (basic: stagnation + low coherence)
- [ ] Wire coherence analysis to canvas editor (passive hints)
- [ ] Create signal logging infrastructure

#### Modify Tasks

- [ ] Simplify `Workspace` type (remove publish fields)
- [ ] Update Firestore rules for EdWorkspace model
- [ ] Refactor dashboard to workspace-first

**Exit Criteria**: An educator can create a workspace, students can join, educator can see who needs attention.

### Phase 2: Intelligence (Weeks 4-6)

**Goal**: The system observes and surfaces signals without being asked

#### Build Tasks

- [ ] Complete depth analysis (specificity, evidence, competitive awareness)
- [ ] Build evolution analysis (stagnation risk, pivot detection, velocity)
- [ ] Implement intervention triggers (inactivity, quality drop, isolation)
- [ ] Create educator suggested questions based on project state
- [ ] Build signal capture for all AI suggestions (accept/dismiss)
- [ ] Implement basic adaptation (weight adjustment based on signals)

#### Educator Experience

- [ ] Project deep-dive view (coherence + depth + evolution in one place)
- [ ] One-click meeting prep (context summary for any student)
- [ ] Workspace analytics (cohort-level patterns)

**Exit Criteria**: The attention queue is meaningfully ordered by actual need. Educators report spending less time figuring out who to help.

### Phase 3: Expansion (Weeks 7-10)

**Goal**: Prove the substrate works beyond BMC

#### Build Tasks

- [ ] Implement Framework system (schema, storage, rendering)
- [ ] Add Lean Canvas framework
- [ ] Add PRD framework (for product teams)
- [ ] Generalize coherence analysis to work across frameworks
- [ ] Build framework selection during project creation

#### Creator Experience

- [ ] Enhanced coherence hints (relationship-aware suggestions)
- [ ] Block-level insights ("This contradicts what you said in X")
- [ ] Evidence auto-suggestions based on gaps

**Exit Criteria**: Non-BMC frameworks work. The system proves it's a capability surface, not a BMC tool.

### Phase 4: Emergence (Weeks 11+)

**Goal**: Let usage patterns drive the product

#### Observe & Adapt

- [ ] Analyze signal data for patterns
- [ ] Identify which coherence relationships matter most (by framework)
- [ ] Surface new intervention types based on observed patterns
- [ ] Enable educator customization of attention thresholds

#### Optional Expansions (User-Driven)

- [ ] Peer review rounds (if educators request)
- [ ] Custom framework builder (if demand exists)
- [ ] API access for institutional integration
- [ ] Mobile view for quick status checks

---

## 6. Success Metrics & Validation

### Primary Metrics (System Health)

| Metric                       | Target                                           | Measurement                                          |
| ---------------------------- | ------------------------------------------------ | ---------------------------------------------------- |
| **Attention Queue Accuracy** | >70% of "intervene" projects get educator action | Signals: intervention_acted vs intervention_ignored  |
| **Coherence Hint Value**     | >50% accept rate on hints                        | Signals: suggestion_accepted vs suggestion_dismissed |
| **Stagnation Detection**     | <5 days between flag and educator check-in       | Time from stagnation_detected to educator_viewed     |
| **Zero-Prep Meetings**       | >80% of meetings use context view                | educator_meeting_prep_viewed before meeting          |

### Secondary Metrics (User Outcomes)

| Metric                     | Target                                 | Measurement                          |
| -------------------------- | -------------------------------------- | ------------------------------------ |
| **Educator Time Saved**    | 50% reduction in "who needs help" time | Survey + time-on-dashboard analytics |
| **Student Feedback Loops** | 2x increase in feedback per project    | Comments + meeting notes per project |
| **Project Evolution**      | >80% of projects have 5+ versions      | version_count distribution           |
| **Evidence Depth**         | >60% of projects have linked evidence  | evidence_count > 0                   |

### Validation Approach

**Phase 1 Validation (Week 3)**

- 3-5 educator pilot users (existing contacts)
- Focus: Does the attention queue surface the right students?
- Method: Compare AI queue to educator intuition

**Phase 2 Validation (Week 6)**

- 10-15 educators, 100+ students
- Focus: Does the system reduce "discovery" time?
- Method: Pre/post survey on time spent reviewing

**Phase 3 Validation (Week 10)**

- Test with non-entrepreneurship use case
- Focus: Does the framework system work?
- Method: Pilot with UX research or product management course

### Anti-Metrics (What We Don't Optimize)

- ❌ Number of public projects
- ❌ Social engagement (likes, follows, comments)
- ❌ Time spent in app (more is not better)
- ❌ Feature usage breadth (depth matters more)
- ❌ AI suggestion volume (quality over quantity)

---

## 7. Technical Implementation Notes

### Immediate Blockers to Fix

```bash
# TypeScript errors in canvasIntelligenceService.ts
# Lines 141, 215, 456, 542, 580: "Object is possibly 'undefined'"
# Fix: Add proper null checks with optional chaining

# Example fix pattern:
# Before: workspace.versions[workspace.versions.length - 1].id
# After:  workspace.versions.at(-1)?.id ?? ''
```

### Migration Strategy

1. **Data**: No migration needed for existing workspaces—they continue to work
2. **Schema**: Add `frameworkId: "bmc"` to existing workspaces via backfill script
3. **Routes**: 301 redirects from old public routes to dashboard
4. **Features**: Feature flags for gradual rollout of new educator features

### Signal Infrastructure

```typescript
// src/services/signalService.ts

async function captureSignal(signal: Omit<Signal, "id" | "timestamp">) {
  await addDoc(collection(db, "signals"), {
    ...signal,
    id: generateId(),
    timestamp: serverTimestamp(),
  });
}

// Usage in components:
await captureSignal({
  type: "suggestion_accepted",
  sourceType: "student",
  sourceId: userId,
  targetType: "suggestion",
  targetId: suggestionId,
  value: "positive",
  context: { block: "valuePropositions", coherenceScore: 65 },
});
```

---

## Summary: The Features to Focus On

### Must Build (Phase 1)

1. **EdWorkspace System** - The observation context
2. **Workspace Dashboard** - Where educators spend time
3. **Attention Queue** - Who needs help, ranked
4. **Coherence Analysis** - Is the thinking internally consistent?
5. **Signal Capture** - How the system learns

### Must Kill

1. **Public Gallery** - Not the product anymore
2. **Publish Flow** - No publishing, all private
3. **Social Features** - Comments, appreciations, follows
4. **Matching/Discovery** - Not peer exchange platform

### Must Not Build (Yet)

1. **Additional Frameworks** - Prove BMC first
2. **Peer Review System** - Only if educators request
3. **Grading Integration** - Not an assessment tool
4. **Mobile App** - Web-first, responsive

---

> **The North Star**: If an educator can glance at their dashboard and know exactly which 3 students need a conversation today—without reading a single canvas—we've succeeded.
