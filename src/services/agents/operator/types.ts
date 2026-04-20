// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OPERATOR AGENT TYPES
// Per docs/specs/backend/08-operator-agent.md
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { Track } from "@/types/accelerator";

// ── Context Types ───────────────────────────────────────────────────

export interface CohortContextBuilder {
  uid: string;
  name: string;
  handle: string;
  track: Track;
  evidenceTrack?: "code" | "product" | "content" | "service" | "impact";
  targetRoles?: string[];
  aiTools?: string[];
  availability?: string;
  timezone?: string;
  priorPodMemberships?: string[];
  strengthsHint?: string;
}

export interface CohortContext {
  cohort: {
    id: string;
    name: string;
    slug: string;
    weeks: number;
    startDate: Date;
    endDate: Date;
    podSize: number;
    status: "upcoming" | "active" | "completed";
    currentWeek?: number;
  };
  chapter: {
    id: string;
    name: string;
    city: string;
  };
  builders: CohortContextBuilder[];
  pods?: Array<{
    id: string;
    name: string;
    leadUid: string | null;
    memberUids: string[];
  }>;
  priorCohortOutcomes?: Array<{
    cohortId: string;
    shipRate: number;
    completionRate: number;
  }>;
}

export interface ChapterContext {
  chapter: {
    id: string;
    name: string;
    city: string;
    website?: string;
  };
  activeSponsors: Array<{
    id: string;
    companyName: string;
    tier?: string;
    contactName: string;
  }>;
  activePartners: Array<{
    id: string;
    name: string;
    type: string;
  }>;
  currentCohort?: CohortContext;
}

export interface SponsorHistory {
  sponsor: {
    id: string;
    companyName: string;
    contactName: string;
    contactEmail: string;
    stage: string;
    tier?: string;
    amount: number;
    notes?: string;
    lastTouch?: Date;
  };
  chapter: {
    id: string;
    name: string;
    city: string;
  };
  priorEngagements: Array<{
    cohortName: string;
    sponsorshipAmount: number;
    demoDayAttended: boolean;
    hiresFromCohort: number;
  }>;
  chapterMetrics: {
    totalBuilders: number;
    totalAlumni: number;
    lastCohortShipRate?: number;
  };
}

// ── Pod Assignment Types ────────────────────────────────────────────

export interface PodProposalConstraints {
  honorPreviousPods?: boolean;
  minimumOverlapHours?: number;
  forcePairings?: [string, string][];
  separatePairs?: [string, string][];
}

export interface PodProposal {
  name: string;
  memberUids: string[];
  leadUid: string | null;
  accountabilityPairs: [string, string][];
  reasoning: string;
}

export interface PodProposalOutput {
  pods: PodProposal[];
  unplacedBuilders: string[];
  warnings: string[];
}

// ── Comms Types ─────────────────────────────────────────────────────

export type CommKind =
  | "weekKickoff"
  | "midWeekCheckin"
  | "demoReminder"
  | "postCohortThanks"
  | "kudos"
  | "driftNudge";

export type CommStatus = "pending" | "approved" | "sent" | "skipped" | "failed";

export interface CommRecipients {
  type: "all-cohort" | "pod" | "individual";
  ids: string[];
}

export interface CohortComm {
  id: string;
  cohortId: string;
  chapterId: string;
  kind: CommKind;
  subject: string;
  body: string;
  bodyHtml: string;
  recipients: CommRecipients;
  sendAt?: Date;
  status: CommStatus;
  agentActionId: string;
  draftedBy: "agent";
  approvedBy?: string;
  approvedAt?: Date;
  sentAt?: Date;
  editedBody?: string;
  editedSubject?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CommDraftInput {
  kind: CommKind;
  week?: number;
  recipients?: CommRecipients;
  builderUid?: string; // for drift nudges
  podId?: string; // for pod-specific comms
  highlightText?: string; // for kudos
}

export interface CommDraftOutput {
  subject: string;
  body: string;
  bodyHtml: string;
  recipients: CommRecipients;
  sendAt: string | null;
}

// ── Drift Nudge Types ───────────────────────────────────────────────

export interface DriftNudgeInput {
  builderUid: string;
  builderName: string;
  track: Track;
  cohortWeek: number;
  daysSinceLastPublishedMilestone: number;
  mostRecentWorkTitle?: string;
  podName?: string;
  partnerName?: string;
}

export interface DriftNudgeOutput {
  channel: "email" | "sms";
  subject: string | null;
  body: string;
  suggestedSendTime: string;
}

// ── Sponsor Follow-up Types ─────────────────────────────────────────

export type FollowupIntent =
  | "reminder"
  | "meeting-scheduling"
  | "close-asking"
  | "thank-you";

export interface SponsorFollowupOutput {
  subject: string;
  body: string;
  bodyHtml: string;
  suggestedSendTime: string;
}

// ── Demo Day Types ──────────────────────────────────────────────────

export interface DemoDayAgendaSlot {
  type: "intro" | "builder" | "break" | "qa" | "closing";
  builderId?: string;
  builderName?: string;
  durationMinutes: number;
  notes?: string;
}

export interface DemoDayAgendaOutput {
  slots: DemoDayAgendaSlot[];
  builderOrder: string[];
  builderOrderReasoning: Record<string, string>;
  totalDurationMinutes: number;
}

export type EmployerInviteTemplate =
  | "initial"
  | "reminder-1w"
  | "reminder-1d"
  | "thanks";

export interface EmployerInviteOutput {
  subject: string;
  body: string;
  bodyHtml: string;
  suggestedSendTime: string;
}

// ── Agent Action Cost Tracking ──────────────────────────────────────

export interface AgentCost {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens?: number;
  usd: number;
  model: string;
}

// ── Tone Guard Types ────────────────────────────────────────────────

export interface ToneCheckResult {
  isAppropriate: boolean;
  issues: string[];
}
