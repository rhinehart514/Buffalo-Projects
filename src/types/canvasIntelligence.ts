/**
 * Canvas Intelligence Engine Types
 *
 * Type definitions for AI-powered analysis of Business Model Canvases.
 * Part of the Educator Platform (Jan 2026 Pivot).
 */

import type { CanvasBlockId, ProjectStage } from "./index";

// ============================================
// Coherence Analysis
// ============================================

export type CoherenceStatus = "strong" | "moderate" | "weak" | "contradictory";
export type IssueSeverity = "critical" | "warning" | "suggestion";

export interface CoherenceRelationship {
  blocks: [CanvasBlockId, CanvasBlockId];
  score: number;
  status: CoherenceStatus;
  issue?: string;
  suggestion?: string;
}

export interface CoherenceIssue {
  severity: IssueSeverity;
  message: string;
  affectedBlocks: CanvasBlockId[];
  suggestion?: string;
}

export interface CoherenceAnalysis {
  overallScore: number;
  relationships: CoherenceRelationship[];
  topIssues: CoherenceIssue[];
}

// ============================================
// Depth Analysis
// ============================================

export interface SpecificityDimension {
  score: number;
  evidence: string[];
  genericStatements: string[];
}

export interface CustomerEvidenceDimension {
  score: number;
  evidenceCited: string[];
  assumptionsMadeAsFact: string[];
}

export interface CompetitiveAwarenessDimension {
  score: number;
  competitorsMentioned: string[];
  blindSpots: string[];
}

export interface DeepeningAction {
  block: CanvasBlockId;
  currentState: string;
  suggestion: string;
  questionToAnswer: string;
}

export interface DepthAnalysis {
  overallScore: number;
  dimensions: {
    specificity: SpecificityDimension;
    customerEvidence: CustomerEvidenceDimension;
    competitiveAwareness: CompetitiveAwarenessDimension;
  };
  toDeepen: DeepeningAction[];
}

// ============================================
// Evolution Analysis
// ============================================

export type EditPattern = "steady" | "burst" | "declining" | "increasing";
export type ChangeDirection = "refined" | "pivoted" | "expanded" | "unchanged";
export type PivotType = "customer" | "value_prop" | "channel" | "model";
export type PivotMagnitude = "minor" | "major" | "complete";
export type QualityDirection = "improving" | "stable" | "declining";

export interface TimeSpan {
  first: Date;
  last: Date;
  activeDays: number;
}

export interface EditVelocity {
  editsPerDay: number;
  pattern: EditPattern;
}

export interface SignificantChange {
  from: string;
  to: string;
  date: Date;
  interpretation: string;
}

export interface BlockChangeHistory {
  block: CanvasBlockId;
  changeCount: number;
  netDirection: ChangeDirection;
  significantChanges: SignificantChange[];
}

export interface Pivot {
  date: Date;
  type: PivotType;
  magnitude: PivotMagnitude;
  interpretation: string;
  blocksAffected: CanvasBlockId[];
}

export interface QualityTrend {
  coherenceTrend: number[];
  depthTrend: number[];
  direction: QualityDirection;
}

export interface StagnationRisk {
  isStagnant: boolean;
  daysSinceSubstantiveEdit: number;
  stuckBlocks: CanvasBlockId[];
}

export interface LastMinuteRisk {
  percentEditsLast24h: number;
  percentEditsLastWeek: number;
  isRushed: boolean;
}

export interface EvolutionAnalysis {
  snapshotCount: number;
  timeSpan: TimeSpan;
  editVelocity: EditVelocity;
  blockChanges: BlockChangeHistory[];
  pivots: Pivot[];
  qualityTrend: QualityTrend;
  stagnationRisk: StagnationRisk;
  lastMinuteRisk: LastMinuteRisk;
}

// ============================================
// Flag Analysis
// ============================================

export type FlagType =
  | "possible_copying"
  | "last_minute_rush"
  | "disconnected_blocks"
  | "over_claiming"
  | "scope_creep"
  | "echo_chamber";

export type FlagSeverity = "critical" | "warning" | "info";
export type RiskLevel = "low" | "moderate" | "high";

export interface Flag {
  type: FlagType;
  severity: FlagSeverity;
  confidence: number;
  evidence: string;
  affectedBlocks: CanvasBlockId[];
  suggestion: string;
}

export interface FlagAnalysis {
  flags: Flag[];
  overallRiskLevel: RiskLevel;
}

// ============================================
// Composite Analysis Result
// ============================================

export type PriorityLevel = "on_track" | "monitor" | "intervene";

export interface AnalysisScores {
  overall: number;
  coherence: number;
  depth: number;
  evolution: number;
  trend: QualityDirection;
  percentile?: number;
}

export interface EducatorSummary {
  strengths: string[];
  concerns: string[];
  suggestedQuestions: string[];
  priorityLevel: PriorityLevel;
}

export interface CanvasIntelligenceResult {
  workspaceCode: string;
  analyzedAt: Date;
  canvasVersion: string;

  coherence: CoherenceAnalysis;
  depth: DepthAnalysis;
  evolution: EvolutionAnalysis | null;
  flags: FlagAnalysis;

  scores: AnalysisScores;
  summary: EducatorSummary;
}

// ============================================
// Cohort Analysis
// ============================================

export interface StudentAnalysisSummary {
  workspaceCode: string;
  studentName?: string;
  projectName: string;
  scores: AnalysisScores;
  topConcern?: string;
  topStrength?: string;
  lastActivity: Date;
  priorityLevel: PriorityLevel;
}

export interface StruggleHeatmapEntry {
  block: CanvasBlockId;
  strugglingPercent: number;
  commonIssues: string[];
}

export interface CohortAnalytics {
  edWorkspaceCode: string;
  computedAt: Date;
  studentCount: number;

  scoreDistribution: {
    min: number;
    max: number;
    mean: number;
    median: number;
    stdDev: number;
    histogram: { range: string; count: number }[];
  };

  stageDistribution: Record<ProjectStage, number>;
  struggleHeatmap: StruggleHeatmapEntry[];

  attentionQueue: {
    urgent: StudentAnalysisSummary[];
    watch: StudentAnalysisSummary[];
  };

  trends: {
    avgScoreOverTime: { date: Date; score: number }[];
    activeStudentsOverTime: { date: Date; count: number }[];
  };
}

// ============================================
// Intervention System
// ============================================

export type InterventionTriggerType =
  | "inactivity"
  | "stagnation"
  | "quality_drop"
  | "isolation"
  | "confusion_signal"
  | "scope_creep"
  | "validation_gap";

export type InterventionSeverity = "watch" | "suggest" | "urgent";

export interface InterventionContext {
  lastActivity: Date;
  recentPattern: string;
  suggestedAction: string;
}

export interface InterventionTrigger {
  studentId: string;
  workspaceCode: string;
  studentName?: string;
  projectName?: string;
  triggerType: InterventionTriggerType;
  severity: InterventionSeverity;
  context: InterventionContext;
  icebreaker: string;
  triggeredAt: Date;
  dismissedAt?: Date;
  dismissedReason?: string;
}

// ============================================
// Peer Review System
// ============================================

export type MatchingStrategy =
  | "random"
  | "similar_stage"
  | "complementary_skills"
  | "different_ideas";

export type PeerReviewStatus = "draft" | "active" | "reviewing" | "completed";

export interface PeerReviewGuide {
  lookFor: string[];
  questionsToAsk: string[];
  redFlags: string[];
}

export interface PeerReviewRound {
  id: string;
  edWorkspaceCode: string;
  title: string;
  dueDate: Date;
  focusBlocks: CanvasBlockId[];
  reviewGuide: PeerReviewGuide;
  matching: MatchingStrategy;
  reviewsPerStudent: number;
  anonymous: boolean;
  status: PeerReviewStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface PeerAssignment {
  reviewerId: string;
  revieweeId: string;
  roundId: string;
  assignedAt: Date;
  completedAt?: Date;
}

export interface PeerFeedbackItem {
  block: CanvasBlockId;
  comment: string;
  sentiment: "positive" | "constructive" | "question";
}

export interface PeerReviewSubmission {
  id: string;
  roundId: string;
  reviewerId: string;
  revieweeId: string;
  feedback: PeerFeedbackItem[];
  overallComments: string;
  submittedAt: Date;
}

export interface PeerReviewSynthesis {
  studentId: string;
  roundId: string;
  feedbackReceived: PeerReviewSubmission[];
  aiSummary: {
    commonThemes: string[];
    actionableItems: string[];
    surprisingPerspectives: string[];
  };
}

// ============================================
// Office Hours Support
// ============================================

export interface MeetingNote {
  id: string;
  studentId: string;
  educatorId: string;
  date: Date;
  topics: string[];
  actionItems: string[];
  notes: string;
  followUpDate?: Date;
}

export interface OfficeHoursPrep {
  student: StudentAnalysisSummary;
  projectState: {
    currentStage: ProjectStage;
    recentChanges: SignificantChange[];
    stuckPoints: string[];
    aiSummary: string;
  };
  suggestedAgenda: {
    priority: "high" | "medium" | "low";
    topic: string;
    context: string;
    questionToAsk: string;
  }[];
  previousMeetings: MeetingNote[];
  peerFeedback: string[];
}
