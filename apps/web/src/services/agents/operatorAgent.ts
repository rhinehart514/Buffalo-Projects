// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OPERATOR AGENT SERVICE
// Per docs/specs/backend/08-operator-agent.md
// Organizer-facing LLM agent for pod assignments, comms, drift nudges
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import Anthropic from "@anthropic-ai/sdk";
import { FieldValue } from "firebase-admin/firestore";

import {
  readCohortContext,
  readSponsorHistory,
  readBuilderSignalsForCohort,
} from "./operator/context";
import {
  validatePodProposal,
  validateCommDraft,
  validateDriftNudge,
  validateSponsorFollowup,
  validateDemoDayAgenda,
  validateEmployerInvite,
  validateToneCheck,
  validatePodReferences,
  validatePodCoverage,
  validatePodSizes,
  sanitizeCohortContext,
} from "./operator/guards";
import {
  buildPodAssignmentPrompt,
  buildWeekKickoffPrompt,
  buildMidWeekCheckinPrompt,
  buildDemoReminderPrompt,
  buildPostCohortThanksPrompt,
  buildKudosPrompt,
  buildDriftNudgePrompt,
  buildSponsorFollowupPrompt,
  buildDemoDayAgendaPrompt,
  buildEmployerInvitePrompt,
  buildToneCheckPrompt,
} from "./operator/prompts";
import type {
  CohortContext,
  PodProposalOutput,
  PodProposalConstraints,
  CommKind,
  CommDraftInput,
  CohortComm,
  DriftNudgeOutput,
  FollowupIntent,
  SponsorFollowupOutput,
  DemoDayAgendaOutput,
  EmployerInviteTemplate,
  EmployerInviteOutput,
  ToneCheckResult,
  AgentCost,
} from "./operator/types";

import { adminDb } from "@/services/firebaseAdmin";
import {
  send as sendNotification,
  type Channel,
  type TemplateKey,
} from "@/services/outboundNotificationService";
import type { AgentAction } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ── Constants ───────────────────────────────────────────────────────

const MODEL_SONNET = "claude-sonnet-4-6";
const MODEL_HAIKU = "claude-haiku-4-5-20251001";

// Pricing per 1M tokens (as of spec)
const PRICING = {
  [MODEL_SONNET]: { input: 3.0, output: 15.0, cachedInput: 0.3 },
  [MODEL_HAIKU]: { input: 0.25, output: 1.25, cachedInput: 0.025 },
} as const;

// ── Client ──────────────────────────────────────────────────────────

function getClient(): Anthropic {
  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY not set");
  }
  return new Anthropic({ apiKey });
}

// ── Cost Tracking ───────────────────────────────────────────────────

function computeCost(
  model: string,
  inputTokens: number,
  outputTokens: number,
  cachedInputTokens = 0,
): AgentCost {
  const pricing =
    PRICING[model as keyof typeof PRICING] ?? PRICING[MODEL_SONNET];
  const inputCost =
    ((inputTokens - cachedInputTokens) * pricing.input) / 1_000_000;
  const cachedCost = (cachedInputTokens * pricing.cachedInput) / 1_000_000;
  const outputCost = (outputTokens * pricing.output) / 1_000_000;

  return {
    inputTokens,
    outputTokens,
    cachedInputTokens: cachedInputTokens > 0 ? cachedInputTokens : undefined,
    usd: inputCost + cachedCost + outputCost,
    model,
  };
}

// ── Agent Action Recording ──────────────────────────────────────────

interface RecordAgentActionInput {
  agentType: AgentAction["agentType"];
  invokedBy?: string;
  invokedFor: AgentAction["invokedFor"];
  action: string;
  input: Record<string, unknown>;
  output: Record<string, unknown>;
  approved: boolean | null;
  cost: AgentCost;
  latencyMs: number;
}

async function recordAgentAction(
  action: RecordAgentActionInput,
): Promise<string> {
  const ref = await adminDb.collection("agentActions").add({
    ...action,
    createdAt: FieldValue.serverTimestamp(),
  });
  return ref.id;
}

// ── LLM Invocation ──────────────────────────────────────────────────

interface InvokeResult<T> {
  data: T;
  cost: AgentCost;
  latencyMs: number;
}

async function invokeLLM<T>(
  model: string,
  systemPrompt: string,
  validator: (
    raw: unknown,
  ) => { success: true; data: T } | { success: false; error: string },
  maxRetries = 2,
): Promise<InvokeResult<T>> {
  const client = getClient();
  const start = Date.now();

  let lastError: string | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await client.messages.create({
        model,
        max_tokens: 4096,
        messages: [
          {
            role: "user",
            content: systemPrompt,
          },
        ],
      });

      const latencyMs = Date.now() - start;

      // Extract text content
      const textBlock = response.content.find((c) => c.type === "text");
      if (!textBlock || textBlock.type !== "text") {
        lastError = "No text response from model";
        continue;
      }

      // Parse JSON from response
      let parsed: unknown;
      try {
        // Extract JSON from potential markdown code blocks
        const text = textBlock.text;
        const jsonMatch = text.match(/```(?:json)?\s*([\s\S]*?)```/) ?? [
          null,
          text,
        ];
        parsed = JSON.parse(jsonMatch[1]?.trim() ?? text);
      } catch (e) {
        lastError = `JSON parse failed: ${e instanceof Error ? e.message : String(e)}`;
        continue;
      }

      // Validate schema
      const validation = validator(parsed);
      if (!validation.success) {
        lastError = `Schema validation failed: ${validation.error}`;
        continue;
      }

      const cost = computeCost(
        model,
        response.usage.input_tokens,
        response.usage.output_tokens,
        (response.usage as { cache_read_input_tokens?: number })
          .cache_read_input_tokens ?? 0,
      );

      return {
        data: validation.data,
        cost,
        latencyMs,
      };
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
      logger.error("LLM invocation failed", {
        model,
        attempt,
        error: lastError,
      });
    }
  }

  throw new Error(
    `LLM invocation failed after ${maxRetries + 1} attempts: ${lastError}`,
  );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// POD ASSIGNMENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface ProposePodAssignmentResult {
  proposal: PodProposalOutput;
  agentActionId: string;
  cost: AgentCost;
}

export async function proposePodAssignment(
  cohortId: string,
  chapterId: string,
  invokedBy: string,
  constraints?: PodProposalConstraints,
): Promise<ProposePodAssignmentResult> {
  const ctx = await readCohortContext(cohortId, chapterId);
  if (!ctx) {
    throw new Error("Cohort not found or does not belong to chapter");
  }

  if (ctx.builders.length === 0) {
    throw new Error("No builders in cohort");
  }

  const sanitizedCtx = sanitizeCohortContext(ctx);
  const prompt = buildPodAssignmentPrompt(sanitizedCtx, constraints);

  const result = await invokeLLM(MODEL_SONNET, prompt, validatePodProposal);

  // Additional validation
  const refCheck = validatePodReferences(result.data, ctx);
  if (!refCheck.valid) {
    throw new Error(
      `Pod proposal contains invalid builder UIDs: ${refCheck.invalidUids.join(", ")}`,
    );
  }

  const coverageCheck = validatePodCoverage(result.data, ctx);
  if (coverageCheck.duplicates.length > 0) {
    throw new Error(
      `Pod proposal has duplicate assignments: ${coverageCheck.duplicates.join(", ")}`,
    );
  }

  const sizeCheck = validatePodSizes(result.data, ctx);
  if (!sizeCheck.valid) {
    result.data.warnings.push(...sizeCheck.issues);
  }

  // Record agent action
  const agentActionId = await recordAgentAction({
    agentType: "operator",
    invokedBy,
    invokedFor: { cohortId, chapterId },
    action: "proposePodAssignment",
    input: { constraints },
    output: result.data as unknown as Record<string, unknown>,
    approved: null,
    cost: result.cost,
    latencyMs: result.latencyMs,
  });

  return {
    proposal: result.data,
    agentActionId,
    cost: result.cost,
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WEEKLY COMMS
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface DraftCommResult {
  comm: CohortComm;
  cost: AgentCost;
}

export async function draftComm(
  cohortId: string,
  chapterId: string,
  invokedBy: string,
  input: CommDraftInput,
): Promise<DraftCommResult> {
  const ctx = await readCohortContext(cohortId, chapterId);
  if (!ctx) {
    throw new Error("Cohort not found or does not belong to chapter");
  }

  const sanitizedCtx = sanitizeCohortContext(ctx);
  let prompt: string;

  switch (input.kind) {
    case "weekKickoff":
      prompt = buildWeekKickoffPrompt(
        sanitizedCtx,
        input.week ?? ctx.cohort.currentWeek ?? 1,
      );
      break;
    case "midWeekCheckin":
      prompt = buildMidWeekCheckinPrompt(
        sanitizedCtx,
        input.week ?? ctx.cohort.currentWeek ?? 1,
      );
      break;
    case "demoReminder": {
      const demoDate = ctx.cohort.endDate;
      const daysUntil = Math.ceil(
        (demoDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24),
      );
      prompt = buildDemoReminderPrompt(sanitizedCtx, daysUntil);
      break;
    }
    case "postCohortThanks":
      prompt = buildPostCohortThanksPrompt(sanitizedCtx);
      break;
    case "kudos": {
      const builder = ctx.builders.find((b) => b.uid === input.builderUid);
      prompt = buildKudosPrompt(
        sanitizedCtx,
        builder?.name ?? "Team",
        input.highlightText ?? "Great work!",
        !!input.podId,
        input.podId,
      );
      break;
    }
    default:
      throw new Error(`Unknown comm kind: ${input.kind}`);
  }

  const result = await invokeLLM(MODEL_SONNET, prompt, validateCommDraft);

  // Record agent action
  const agentActionId = await recordAgentAction({
    agentType: "operator",
    invokedBy,
    invokedFor: { cohortId, chapterId },
    action: "draftComm",
    input: { kind: input.kind, week: input.week },
    output: result.data as unknown as Record<string, unknown>,
    approved: null,
    cost: result.cost,
    latencyMs: result.latencyMs,
  });

  // Create comm document
  const commRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("comms")
    .doc();

  const comm: CohortComm = {
    id: commRef.id,
    cohortId,
    chapterId,
    kind: input.kind,
    subject: result.data.subject,
    body: result.data.body,
    bodyHtml: result.data.bodyHtml,
    recipients: result.data.recipients,
    sendAt: result.data.sendAt ? new Date(result.data.sendAt) : undefined,
    status: "pending",
    agentActionId,
    draftedBy: "agent",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  await commRef.set({
    ...comm,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  return {
    comm,
    cost: result.cost,
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DRIFT NUDGES
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface DriftNudge {
  id: string;
  builderId: string;
  builderName: string;
  channel: "email" | "sms";
  subject: string | null;
  body: string;
  suggestedSendTime: Date;
  status: "pending" | "approved" | "sent" | "skipped";
  agentActionId: string;
  toneIssues?: string[];
  createdAt: Date;
}

export interface GenerateDriftNudgesResult {
  nudges: DriftNudge[];
  totalCost: AgentCost;
}

export async function generateDriftNudges(
  cohortId: string,
  chapterId: string,
  invokedBy: string,
): Promise<GenerateDriftNudgesResult> {
  const ctx = await readCohortContext(cohortId, chapterId);
  if (!ctx) {
    throw new Error("Cohort not found or does not belong to chapter");
  }

  const signals = await readBuilderSignalsForCohort(cohortId, chapterId);
  if (signals.length === 0) {
    return {
      nudges: [],
      totalCost: {
        inputTokens: 0,
        outputTokens: 0,
        usd: 0,
        model: MODEL_HAIKU,
      },
    };
  }

  const nudges: DriftNudge[] = [];
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalUsd = 0;

  for (const signal of signals) {
    try {
      const prompt = buildDriftNudgePrompt({
        name: signal.name,
        track: signal.track,
        cohortWeek: ctx.cohort.currentWeek ?? 1,
        daysSinceLastPublishedMilestone: signal.daysSinceLastPublishedMilestone,
        mostRecentWorkTitle: signal.mostRecentWorkTitle,
        podName: signal.podName,
        partnerName: signal.accountabilityPartnerName,
      });

      const result = await invokeLLM(MODEL_HAIKU, prompt, validateDriftNudge);

      // Check tone
      let toneIssues: string[] | undefined;
      try {
        const tonePrompt = buildToneCheckPrompt(result.data.body);
        const toneResult = await invokeLLM(
          MODEL_HAIKU,
          tonePrompt,
          validateToneCheck,
        );
        if (!toneResult.data.isAppropriate) {
          toneIssues = toneResult.data.issues;
        }
        totalInputTokens += toneResult.cost.inputTokens;
        totalOutputTokens += toneResult.cost.outputTokens;
        totalUsd += toneResult.cost.usd;
      } catch (e) {
        logger.warn("Tone check failed, proceeding without", { error: e });
      }

      // Record agent action
      const agentActionId = await recordAgentAction({
        agentType: "operator",
        invokedBy,
        invokedFor: { builderId: signal.uid, cohortId, chapterId },
        action: "draftDriftNudge",
        input: {
          driftLevel: signal.driftLevel,
          daysSince: signal.daysSinceLastPublishedMilestone,
        },
        output: result.data as unknown as Record<string, unknown>,
        approved: null,
        cost: result.cost,
        latencyMs: result.latencyMs,
      });

      // Store nudge
      const nudgeRef = adminDb
        .collection("cohorts")
        .doc(cohortId)
        .collection("driftNudges")
        .doc();

      const nudge: DriftNudge = {
        id: nudgeRef.id,
        builderId: signal.uid,
        builderName: signal.name,
        channel: result.data.channel,
        subject: result.data.subject,
        body: result.data.body,
        suggestedSendTime: new Date(result.data.suggestedSendTime),
        status: "pending",
        agentActionId,
        toneIssues,
        createdAt: new Date(),
      };

      await nudgeRef.set({
        ...nudge,
        createdAt: FieldValue.serverTimestamp(),
      });

      nudges.push(nudge);

      totalInputTokens += result.cost.inputTokens;
      totalOutputTokens += result.cost.outputTokens;
      totalUsd += result.cost.usd;
    } catch (e) {
      logger.error("Failed to generate drift nudge", {
        builderId: signal.uid,
        error: e,
      });
    }
  }

  return {
    nudges,
    totalCost: {
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
      usd: totalUsd,
      model: MODEL_HAIKU,
    },
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SPONSOR FOLLOW-UP
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface DraftSponsorFollowupResult {
  draft: SponsorFollowupOutput;
  agentActionId: string;
  cost: AgentCost;
}

export async function draftSponsorFollowup(
  sponsorId: string,
  chapterId: string,
  invokedBy: string,
  intent: FollowupIntent,
): Promise<DraftSponsorFollowupResult> {
  const history = await readSponsorHistory(sponsorId, chapterId);
  if (!history) {
    throw new Error("Sponsor not found");
  }

  const prompt = buildSponsorFollowupPrompt(history, intent);
  const result = await invokeLLM(MODEL_SONNET, prompt, validateSponsorFollowup);

  // Record agent action
  const agentActionId = await recordAgentAction({
    agentType: "operator",
    invokedBy,
    invokedFor: { chapterId },
    action: "draftSponsorFollowup",
    input: { sponsorId, intent },
    output: result.data as unknown as Record<string, unknown>,
    approved: null,
    cost: result.cost,
    latencyMs: result.latencyMs,
  });

  // Store in comms queue
  const commRef = adminDb
    .collection("chapters")
    .doc(chapterId)
    .collection("sponsorComms")
    .doc();

  await commRef.set({
    sponsorId,
    intent,
    subject: result.data.subject,
    body: result.data.body,
    bodyHtml: result.data.bodyHtml,
    suggestedSendTime: new Date(result.data.suggestedSendTime),
    status: "pending",
    agentActionId,
    createdAt: FieldValue.serverTimestamp(),
  });

  return {
    draft: result.data,
    agentActionId,
    cost: result.cost,
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DEMO DAY
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export interface DraftDemoDayAgendaResult {
  agenda: DemoDayAgendaOutput;
  agentActionId: string;
  cost: AgentCost;
}

export async function draftDemoDayAgenda(
  cohortId: string,
  chapterId: string,
  invokedBy: string,
  eventDurationMinutes = 120,
): Promise<DraftDemoDayAgendaResult> {
  const ctx = await readCohortContext(cohortId, chapterId);
  if (!ctx) {
    throw new Error("Cohort not found or does not belong to chapter");
  }

  const sanitizedCtx = sanitizeCohortContext(ctx);
  const prompt = buildDemoDayAgendaPrompt(sanitizedCtx, eventDurationMinutes);
  const result = await invokeLLM(MODEL_SONNET, prompt, validateDemoDayAgenda);

  // Record agent action
  const agentActionId = await recordAgentAction({
    agentType: "operator",
    invokedBy,
    invokedFor: { cohortId, chapterId },
    action: "draftDemoDayAgenda",
    input: { eventDurationMinutes },
    output: result.data as unknown as Record<string, unknown>,
    approved: null,
    cost: result.cost,
    latencyMs: result.latencyMs,
  });

  return {
    agenda: result.data,
    agentActionId,
    cost: result.cost,
  };
}

export interface DraftEmployerInviteResult {
  invite: EmployerInviteOutput;
  agentActionId: string;
  cost: AgentCost;
}

export async function draftEmployerInvite(
  cohortId: string,
  chapterId: string,
  invokedBy: string,
  templateKey: EmployerInviteTemplate,
  employerId?: string,
): Promise<DraftEmployerInviteResult> {
  const ctx = await readCohortContext(cohortId, chapterId);
  if (!ctx) {
    throw new Error("Cohort not found or does not belong to chapter");
  }

  let employerName: string | undefined;
  let pastEngagement:
    | { hiresFromPriorCohorts: number; attendedPreviously: boolean }
    | undefined;

  if (employerId) {
    const orgSnap = await adminDb
      .collection("organizations")
      .doc(employerId)
      .get();
    if (orgSnap.exists) {
      employerName = (orgSnap.data() as Record<string, unknown>)[
        "name"
      ] as string;
    }

    // Look up past engagement history from employerMatches
    const matchesSnap = await adminDb
      .collection("employerMatches")
      .where("partnerId", "==", employerId)
      .get();

    if (!matchesSnap.empty) {
      let hiresFromPriorCohorts = 0;
      let attendedPreviously = false;

      for (const doc of matchesSnap.docs) {
        const data = doc.data() as Record<string, unknown>;
        const status = data["status"] as string;

        // Count hires from previous cohorts
        if (status === "hired") {
          hiresFromPriorCohorts++;
        }

        // Check if employer attended any demo day or event
        if (
          status === "meeting-booked" ||
          status === "responded" ||
          status === "hired"
        ) {
          attendedPreviously = true;
        }
      }

      if (hiresFromPriorCohorts > 0 || attendedPreviously) {
        pastEngagement = { hiresFromPriorCohorts, attendedPreviously };
      }
    }
  }

  const sanitizedCtx = sanitizeCohortContext(ctx);
  const prompt = buildEmployerInvitePrompt(
    sanitizedCtx,
    templateKey,
    employerName,
    pastEngagement,
  );
  const result = await invokeLLM(MODEL_SONNET, prompt, validateEmployerInvite);

  // Record agent action
  const agentActionId = await recordAgentAction({
    agentType: "operator",
    invokedBy,
    invokedFor: { cohortId, chapterId },
    action: "draftEmployerInvite",
    input: { templateKey, employerId },
    output: result.data as unknown as Record<string, unknown>,
    approved: null,
    cost: result.cost,
    latencyMs: result.latencyMs,
  });

  return {
    invite: result.data,
    agentActionId,
    cost: result.cost,
  };
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COMMS QUEUE MANAGEMENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export async function listPendingComms(
  cohortId: string,
  chapterId: string,
): Promise<CohortComm[]> {
  const ctx = await readCohortContext(cohortId, chapterId);
  if (!ctx) {
    throw new Error("Cohort not found");
  }

  const snap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("comms")
    .where("status", "in", ["pending", "approved"])
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();

  return snap.docs.map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      cohortId,
      chapterId,
      kind: data["kind"] as CommKind,
      subject: data["subject"] as string,
      body: data["body"] as string,
      bodyHtml: data["bodyHtml"] as string,
      recipients: data["recipients"] as CohortComm["recipients"],
      sendAt: data["sendAt"]
        ? (data["sendAt"] as { toDate: () => Date }).toDate()
        : undefined,
      status: data["status"] as CohortComm["status"],
      agentActionId: data["agentActionId"] as string,
      draftedBy: "agent" as const,
      approvedBy: data["approvedBy"] as string | undefined,
      approvedAt: data["approvedAt"]
        ? (data["approvedAt"] as { toDate: () => Date }).toDate()
        : undefined,
      editedSubject: data["editedSubject"] as string | undefined,
      editedBody: data["editedBody"] as string | undefined,
      createdAt: (data["createdAt"] as { toDate: () => Date }).toDate(),
      updatedAt: (data["updatedAt"] as { toDate: () => Date }).toDate(),
    };
  });
}

export async function approveAndSendComm(
  cohortId: string,
  commId: string,
  approvedBy: string,
  editedSubject?: string,
  editedBody?: string,
): Promise<void> {
  const commRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("comms")
    .doc(commId);

  const commSnap = await commRef.get();
  if (!commSnap.exists) {
    throw new Error("Comm not found");
  }

  const commData = commSnap.data() as Record<string, unknown>;
  if (commData["status"] !== "pending") {
    throw new Error("Comm is not pending");
  }

  // Calculate edit diff if applicable
  let editDiffPct: number | undefined;
  if (editedBody) {
    const originalBody = commData["body"] as string;
    const originalLen = originalBody.length;
    const editedLen = editedBody.length;
    // Simple diff: character change ratio
    editDiffPct = Math.abs(editedLen - originalLen) / Math.max(originalLen, 1);
  }

  // Update comm status
  await commRef.update({
    status: "approved",
    approvedBy,
    approvedAt: FieldValue.serverTimestamp(),
    ...(editedSubject ? { editedSubject } : {}),
    ...(editedBody ? { editedBody } : {}),
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Update agent action with edit diff
  if (editDiffPct !== undefined) {
    const agentActionId = commData["agentActionId"] as string;
    if (agentActionId) {
      await adminDb.collection("agentActions").doc(agentActionId).update({
        approved: true,
        approvedBy,
        approvedAt: FieldValue.serverTimestamp(),
        editDiffPct,
        outcome: "edited",
      });
    }
  }

  // Map comm kind to notification template
  const kind = commData["kind"] as CommKind;
  const templateMap: Record<CommKind, TemplateKey> = {
    weekKickoff: "cohortComm.weekKickoff",
    midWeekCheckin: "cohortComm.midWeekCheckin",
    demoReminder: "cohortComm.demoReminder",
    postCohortThanks: "cohortComm.postCohortThanks",
    kudos: "cohortComm.weekKickoff", // kudos uses weekKickoff template as base
    driftNudge: "drift.nudgeBuilder",
  };
  const template = templateMap[kind] || "cohortComm.weekKickoff";

  // Resolve recipients
  const recipients = commData["recipients"] as { type: string; ids: string[] };
  const finalBody = editedBody ?? (commData["body"] as string);
  const finalSubject = editedSubject ?? (commData["subject"] as string);
  const cohortIdStr = commData["cohortId"] as string;
  const chapterId = commData["chapterId"] as string;

  // Determine recipient type for notification service
  let recipientType: "builder" | "cohort" | "pod" = "builder";
  let recipientIds: string[] = recipients.ids;
  if (recipients.type === "all-cohort") {
    recipientType = "cohort";
    recipientIds = [cohortIdStr];
  } else if (recipients.type === "pod") {
    recipientType = "pod";
  }

  // Send via notification service
  try {
    const sendResult = await sendNotification({
      channel: "email" as Channel,
      template,
      recipients: { type: recipientType, ids: recipientIds },
      data: {
        subject: finalSubject,
        body: finalBody,
        bodyHtml: commData["bodyHtml"] as string,
        cohortId: cohortIdStr,
        chapterId,
        commId,
      },
      triggerSource: {
        kind: "cohortComm",
        agentActionId: commData["agentActionId"] as string,
        organizerUid: approvedBy,
      },
      respectQuietHours: true,
      bypassPreferences: false,
    });

    if (sendResult.queued > 0) {
      await commRef.update({
        status: "sent",
        sentAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        deliveryIds: sendResult.deliveryIds,
        skippedRecipients: sendResult.skipped,
      });
    } else {
      await commRef.update({
        status: "failed",
        failedAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        skippedRecipients: sendResult.skipped,
      });
      logger.warn("Comm send failed - all recipients skipped", {
        cohortId,
        commId,
        skipped: sendResult.skipped,
      });
    }
  } catch (err) {
    logger.error("Failed to send comm via notification service", {
      cohortId,
      commId,
      error: err,
    });
    await commRef.update({
      status: "failed",
      failedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      error: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function skipComm(
  cohortId: string,
  commId: string,
  skippedBy: string,
): Promise<void> {
  const commRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("comms")
    .doc(commId);

  const commSnap = await commRef.get();
  if (!commSnap.exists) {
    throw new Error("Comm not found");
  }

  await commRef.update({
    status: "skipped",
    approvedBy: skippedBy,
    approvedAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  // Update agent action
  const agentActionId = (commSnap.data() as Record<string, unknown>)[
    "agentActionId"
  ] as string;
  if (agentActionId) {
    await adminDb.collection("agentActions").doc(agentActionId).update({
      approved: false,
      approvedBy: skippedBy,
      approvedAt: FieldValue.serverTimestamp(),
      outcome: "rejected",
    });
  }
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// DRIFT NUDGE MANAGEMENT
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export async function listPendingDriftNudges(
  cohortId: string,
  chapterId: string,
): Promise<DriftNudge[]> {
  const ctx = await readCohortContext(cohortId, chapterId);
  if (!ctx) {
    throw new Error("Cohort not found");
  }

  const snap = await adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("driftNudges")
    .where("status", "==", "pending")
    .orderBy("createdAt", "desc")
    .limit(50)
    .get();

  return snap.docs.map((doc) => {
    const data = doc.data() as Record<string, unknown>;
    return {
      id: doc.id,
      builderId: data["builderId"] as string,
      builderName: data["builderName"] as string,
      channel: data["channel"] as "email" | "sms",
      subject: data["subject"] as string | null,
      body: data["body"] as string,
      suggestedSendTime: (
        data["suggestedSendTime"] as { toDate: () => Date }
      ).toDate(),
      status: data["status"] as DriftNudge["status"],
      agentActionId: data["agentActionId"] as string,
      toneIssues: data["toneIssues"] as string[] | undefined,
      createdAt: (data["createdAt"] as { toDate: () => Date }).toDate(),
    };
  });
}

export async function approveAndSendDriftNudge(
  cohortId: string,
  nudgeId: string,
  approvedBy: string,
): Promise<void> {
  const nudgeRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("driftNudges")
    .doc(nudgeId);

  const nudgeSnap = await nudgeRef.get();
  if (!nudgeSnap.exists) {
    throw new Error("Nudge not found");
  }

  const nudgeData = nudgeSnap.data() as Record<string, unknown>;
  if (nudgeData["status"] !== "pending") {
    throw new Error("Nudge is not pending");
  }

  await nudgeRef.update({
    status: "approved",
    approvedBy,
    approvedAt: FieldValue.serverTimestamp(),
  });

  // Update agent action
  const agentActionId = nudgeData["agentActionId"] as string;
  if (agentActionId) {
    await adminDb.collection("agentActions").doc(agentActionId).update({
      approved: true,
      approvedBy,
      approvedAt: FieldValue.serverTimestamp(),
      outcome: "sent",
    });
  }

  // Send via notification service (email or SMS based on nudge channel)
  const builderId = nudgeData["builderId"] as string;
  const channel = (nudgeData["channel"] as "email" | "sms") || "email";
  const subject = nudgeData["subject"] as string | null;
  const body = nudgeData["body"] as string;

  try {
    const sendResult = await sendNotification({
      channel: channel as Channel,
      template: "drift.nudgeBuilder",
      recipients: { type: "builder", ids: [builderId] },
      data: {
        subject: subject ?? "Quick check-in from Buffalo",
        body,
        nudgeId,
        cohortId,
      },
      triggerSource: {
        kind: "driftNudge",
        agentActionId,
        organizerUid: approvedBy,
      },
      respectQuietHours: true,
      bypassPreferences: false,
    });

    if (sendResult.queued > 0) {
      await nudgeRef.update({
        status: "sent",
        sentAt: FieldValue.serverTimestamp(),
        deliveryIds: sendResult.deliveryIds,
      });
    } else {
      await nudgeRef.update({
        status: "skipped",
        skippedAt: FieldValue.serverTimestamp(),
        skipReason: sendResult.skipped[0]?.reason || "all_recipients_skipped",
      });
      logger.warn("Drift nudge not sent - recipient skipped", {
        cohortId,
        nudgeId,
        builderId,
        skipped: sendResult.skipped,
      });
    }
  } catch (err) {
    logger.error("Failed to send drift nudge via notification service", {
      cohortId,
      nudgeId,
      builderId,
      error: err,
    });
    await nudgeRef.update({
      status: "skipped",
      skippedAt: FieldValue.serverTimestamp(),
      skipReason: err instanceof Error ? err.message : String(err),
    });
    throw err;
  }
}

export async function skipDriftNudge(
  cohortId: string,
  nudgeId: string,
  skippedBy: string,
): Promise<void> {
  const nudgeRef = adminDb
    .collection("cohorts")
    .doc(cohortId)
    .collection("driftNudges")
    .doc(nudgeId);

  const nudgeSnap = await nudgeRef.get();
  if (!nudgeSnap.exists) {
    throw new Error("Nudge not found");
  }

  await nudgeRef.update({
    status: "skipped",
    skippedBy,
    skippedAt: FieldValue.serverTimestamp(),
  });

  // Update agent action
  const agentActionId = (nudgeSnap.data() as Record<string, unknown>)[
    "agentActionId"
  ] as string;
  if (agentActionId) {
    await adminDb.collection("agentActions").doc(agentActionId).update({
      approved: false,
      approvedBy: skippedBy,
      approvedAt: FieldValue.serverTimestamp(),
      outcome: "rejected",
    });
  }
}

// Re-export types for consumers
export type {
  CohortContext,
  PodProposalOutput,
  PodProposalConstraints,
  CommKind,
  CommDraftInput,
  CohortComm,
  DriftNudgeOutput,
  FollowupIntent,
  SponsorFollowupOutput,
  DemoDayAgendaOutput,
  EmployerInviteTemplate,
  EmployerInviteOutput,
  ToneCheckResult,
};

export type { ChapterContext, SponsorHistory } from "./operator/types";
export type { BuilderSignal } from "./operator/context";
