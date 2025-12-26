/**
 * Programs System Types
 *
 * Standalone-first architecture for seasonal builder programs.
 * Designed to work independently of any external partnerships.
 *
 * @see /docs/architecture/STANDALONE_PROGRAMS.md
 */

import { z } from "zod";

// =============================================================================
// Base Types
// =============================================================================

export type ISODateString = string; // "2026-01-06T00:00:00Z"
export type EntityID = string;

// =============================================================================
// Program
// =============================================================================

export type ProgramStatus =
  | "draft"
  | "open"
  | "active"
  | "completed"
  | "archived";

export interface Phase {
  id: EntityID;
  programId: EntityID;
  order: number;
  name: string;
  description: string;
  startDate: ISODateString;
  endDate: ISODateString;
  milestones?: Milestone[];
}

export interface Program {
  id: EntityID;
  slug: string; // URL-friendly: "spring-builder-2026"
  name: string; // "Spring Builder Track"
  tagline: string; // "Jan – Apr 2026"
  description: string;
  status: ProgramStatus;
  startDate: ISODateString;
  endDate: ISODateString;
  enrollmentDeadline?: ISODateString;
  capacity?: number; // null = unlimited
  phases: Phase[];
  milestones: Milestone[]; // Program-level milestones
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// =============================================================================
// Enrollment
// =============================================================================

export type EnrollmentStatus =
  | "applied"
  | "accepted"
  | "active"
  | "withdrawn"
  | "completed";

export interface EnrollmentMetadata {
  applyingToCompetitions?: boolean;
  competitionNames?: string[]; // User-provided, optional
  referralSource?:
    | "organic"
    | "partner-link"
    | "club"
    | "class"
    | "friend"
    | "other";
  notes?: string;
}

export interface Enrollment {
  id: EntityID;
  programId: EntityID;
  workspaceCode: string;
  userId: string;
  status: EnrollmentStatus;
  enrolledAt: ISODateString;
  completedAt?: ISODateString;
  currentPhase?: EntityID;
  milestoneProgress: MilestoneProgress[];
  tags?: string[];
  metadata?: EnrollmentMetadata;
}

// =============================================================================
// Session (Mock Pitch Night, Office Hours, etc.)
// =============================================================================

export type SessionType =
  | "mock_pitch"
  | "office_hours"
  | "workshop"
  | "demo_day"
  | "other";

export type SessionStatus =
  | "scheduled"
  | "in_progress"
  | "completed"
  | "cancelled";

export interface Session {
  id: EntityID;
  programId: EntityID;
  phaseId?: EntityID;
  name: string; // "Mock Pitch Night #1"
  type: SessionType;
  scheduledAt: ISODateString;
  durationMinutes: number;
  location?: string; // Physical or virtual (Zoom link, etc.)
  capacity?: number;
  registeredProjects: string[]; // Workspace codes
  judges?: string[]; // User IDs
  rubricId?: EntityID;
  status: SessionStatus;
  notes?: string;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface SessionRegistration {
  sessionId: EntityID;
  workspaceCode: string;
  userId: string;
  registeredAt: ISODateString;
  pitchOrder?: number; // Order in the session
  notes?: string;
}

// =============================================================================
// Rubric & Scoring
// =============================================================================

export interface RubricCriterion {
  id: EntityID;
  name: string; // "Problem Clarity"
  description: string;
  weight: number; // 1-10 importance
  scoreLevels: {
    1: string;
    2: string;
    3: string;
    4: string;
    5: string;
  };
}

export interface Rubric {
  id: EntityID;
  name: string; // "Standard Pitch Rubric"
  description?: string;
  criteria: RubricCriterion[];
  createdBy: string; // User ID
  isPublic: boolean; // Can others use this rubric?
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

export interface CriterionScore {
  score: 1 | 2 | 3 | 4 | 5;
  note?: string;
}

export type ScorecardStatus = "draft" | "submitted";

export interface Scorecard {
  id: EntityID;
  sessionId: EntityID;
  workspaceCode: string;
  judgeId: string;
  rubricId: EntityID;
  scores: Record<EntityID, CriterionScore>; // criterionId -> score
  overallScore?: number; // Computed weighted average
  topStrengths: string[]; // Free-form
  topWeaknesses: string[];
  redTeamQuestions: string[]; // "Questions you can't dodge"
  nextSteps: string[]; // Actionable recommendations
  privateNotes?: string; // Judge-only notes
  submittedAt?: ISODateString;
  status: ScorecardStatus;
  createdAt: ISODateString;
  updatedAt: ISODateString;
}

// =============================================================================
// Pitch Report
// =============================================================================

export type ConsensusLevel = "strong" | "moderate" | "split";

export interface AggregatedScore {
  criterionId: EntityID;
  criterionName: string;
  average: number;
  min: number;
  max: number;
  consensus: ConsensusLevel;
  notes: string[]; // All judge notes for this criterion
}

export interface PitchReport {
  id: EntityID;
  sessionId: EntityID;
  workspaceCode: string;
  generatedAt: ISODateString;
  scorecardIds: string[];
  judgeCount: number;
  aggregatedScores: AggregatedScore[];
  overallScore: number;
  overallConsensus: ConsensusLevel;
  topStrengths: string[]; // Merged and deduplicated
  topWeaknesses: string[];
  questionBank: string[]; // All red-team questions
  topFixes: string[]; // Priority action items (AI-curated)
  nextSteps: string[];
  aiSummary?: string; // Optional AI-generated synthesis
}

// =============================================================================
// Milestones
// =============================================================================

export interface AlignedDeadline {
  date: ISODateString;
  label: string; // "Common deadline" - never name partners
}

export interface Milestone {
  id: EntityID;
  programId?: EntityID;
  phaseId?: EntityID;
  name: string; // "Deck v1 Complete"
  description?: string;
  order: number;
  alignedDeadline?: AlignedDeadline;
}

export type MilestoneStatus =
  | "not_started"
  | "in_progress"
  | "completed"
  | "skipped";

export interface MilestoneProgress {
  milestoneId: EntityID;
  status: MilestoneStatus;
  completedAt?: ISODateString;
  evidence?: string[]; // Document IDs proving completion
  notes?: string;
}

// =============================================================================
// Weekly Updates (Continuation Track)
// =============================================================================

export type UpdateVisibility = "public" | "program" | "private";

export interface WeeklyUpdate {
  id: EntityID;
  enrollmentId: EntityID;
  workspaceCode: string;
  weekNumber: number;
  submittedAt: ISODateString;
  progress: string; // What happened this week
  blockers: string; // What's blocking progress
  nextWeekGoals: string; // Commitments for next week
  metrics?: Record<string, number>; // "customers_interviewed": 5
  visibility: UpdateVisibility;
}

// =============================================================================
// Zod Schemas for Validation
// =============================================================================

export const PhaseSchema = z.object({
  id: z.string(),
  programId: z.string(),
  order: z.number().int().positive(),
  name: z.string().min(1).max(100),
  description: z.string().max(500),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

export const ProgramSchema = z.object({
  id: z.string(),
  slug: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(100),
  tagline: z.string().max(100),
  description: z.string().max(2000),
  status: z.enum(["draft", "open", "active", "completed", "archived"]),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  enrollmentDeadline: z.string().datetime().optional(),
  capacity: z.number().int().positive().optional(),
  phases: z.array(PhaseSchema),
  milestones: z.array(z.any()), // Defined below
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const EnrollmentMetadataSchema = z.object({
  applyingToCompetitions: z.boolean().optional(),
  competitionNames: z.array(z.string()).optional(),
  referralSource: z
    .enum(["organic", "partner-link", "club", "class", "friend", "other"])
    .optional(),
  notes: z.string().max(500).optional(),
});

export const EnrollmentSchema = z.object({
  id: z.string(),
  programId: z.string(),
  workspaceCode: z.string(),
  userId: z.string(),
  status: z.enum(["applied", "accepted", "active", "withdrawn", "completed"]),
  enrolledAt: z.string().datetime(),
  completedAt: z.string().datetime().optional(),
  currentPhase: z.string().optional(),
  milestoneProgress: z.array(z.any()),
  tags: z.array(z.string()).optional(),
  metadata: EnrollmentMetadataSchema.optional(),
});

export const SessionSchema = z.object({
  id: z.string(),
  programId: z.string(),
  phaseId: z.string().optional(),
  name: z.string().min(1).max(100),
  type: z.enum(["mock_pitch", "office_hours", "workshop", "demo_day", "other"]),
  scheduledAt: z.string().datetime(),
  durationMinutes: z.number().int().positive().max(480),
  location: z.string().max(500).optional(),
  capacity: z.number().int().positive().optional(),
  registeredProjects: z.array(z.string()),
  judges: z.array(z.string()).optional(),
  rubricId: z.string().optional(),
  status: z.enum(["scheduled", "in_progress", "completed", "cancelled"]),
  notes: z.string().max(1000).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const RubricCriterionSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  description: z.string().max(500),
  weight: z.number().int().min(1).max(10),
  scoreLevels: z.object({
    1: z.string(),
    2: z.string(),
    3: z.string(),
    4: z.string(),
    5: z.string(),
  }),
});

export const RubricSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  criteria: z.array(RubricCriterionSchema),
  createdBy: z.string(),
  isPublic: z.boolean(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const ScorecardSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  workspaceCode: z.string(),
  judgeId: z.string(),
  rubricId: z.string(),
  scores: z.record(
    z.string(),
    z.object({
      score: z.union([
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(4),
        z.literal(5),
      ]),
      note: z.string().max(500).optional(),
    }),
  ),
  overallScore: z.number().min(1).max(5).optional(),
  topStrengths: z.array(z.string().max(200)),
  topWeaknesses: z.array(z.string().max(200)),
  redTeamQuestions: z.array(z.string().max(300)),
  nextSteps: z.array(z.string().max(300)),
  privateNotes: z.string().max(1000).optional(),
  submittedAt: z.string().datetime().optional(),
  status: z.enum(["draft", "submitted"]),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export const WeeklyUpdateSchema = z.object({
  id: z.string(),
  enrollmentId: z.string(),
  workspaceCode: z.string(),
  weekNumber: z.number().int().positive().max(52),
  submittedAt: z.string().datetime(),
  progress: z.string().min(10).max(2000),
  blockers: z.string().max(1000),
  nextWeekGoals: z.string().min(10).max(1000),
  metrics: z.record(z.string(), z.number()).optional(),
  visibility: z.enum(["public", "program", "private"]),
});

// =============================================================================
// API Request/Response Types
// =============================================================================

export interface CreateEnrollmentRequest {
  programId: string;
  workspaceCode: string;
  metadata?: EnrollmentMetadata;
}

export interface CreateSessionRequest {
  programId: string;
  phaseId?: string;
  name: string;
  type: SessionType;
  scheduledAt: string;
  durationMinutes: number;
  location?: string;
  capacity?: number;
  rubricId?: string;
}

export interface RegisterForSessionRequest {
  sessionId: string;
  workspaceCode: string;
}

export interface SubmitScorecardRequest {
  sessionId: string;
  workspaceCode: string;
  rubricId: string;
  scores: Record<EntityID, CriterionScore>;
  topStrengths: string[];
  topWeaknesses: string[];
  redTeamQuestions: string[];
  nextSteps: string[];
  privateNotes?: string;
}

export interface GeneratePitchReportRequest {
  sessionId: string;
  workspaceCode: string;
}

export interface SubmitWeeklyUpdateRequest {
  enrollmentId: string;
  progress: string;
  blockers: string;
  nextWeekGoals: string;
  metrics?: Record<string, number>;
  visibility: UpdateVisibility;
}

export interface UpdateMilestoneProgressRequest {
  enrollmentId: string;
  milestoneId: string;
  status: MilestoneStatus;
  evidence?: string[];
  notes?: string;
}

// =============================================================================
// Utility Types
// =============================================================================

export interface ProgramSummary {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  status: ProgramStatus;
  enrollmentCount: number;
  startDate: string;
  endDate: string;
  isEnrollmentOpen: boolean;
}

export interface EnrollmentWithWorkspace extends Enrollment {
  workspaceName: string;
  workspaceOneLiner?: string;
  ownerName: string;
}

export interface SessionWithDetails extends Session {
  programName: string;
  phaseName?: string;
  registrationCount: number;
  judgeNames?: string[];
}

export interface PitchReportSummary {
  id: string;
  sessionName: string;
  workspaceName: string;
  overallScore: number;
  overallConsensus: ConsensusLevel;
  judgeCount: number;
  generatedAt: string;
}
