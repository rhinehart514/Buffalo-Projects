// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// COACH AGENT
// Builder-facing LLM agent. Drafts milestones, pitches, and summaries.
// All outputs are drafts — builder must approve, edit, or reject.
// Per spec §7: every output validated, logged, never auto-publishes.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { FieldValue } from "firebase-admin/firestore";

import {
  canvasBlockSystemPrompt,
  canvasBlockUserPrompt,
  demoScriptSystemPrompt,
  demoScriptUserPrompt,
  driftSystemPrompt,
  driftUserPrompt,
  hallucinationGuardSystemPrompt,
  hallucinationGuardUserPrompt,
  pitchSystemPrompt,
  pitchUserPrompt,
  titleTagSystemPrompt,
  titleTagUserPrompt,
  weeklySummarySystemPrompt,
  weeklySummaryUserPrompt,
} from "./prompts";
import {
  formatContextForPrompt,
  hasMinimalEvidence,
  readBuilderContext,
  readEvidenceBundle,
  readPodContext,
} from "./tools";
import {
  CanvasBlockOutputSchema,
  DemoScriptOutputSchema,
  DriftOutputSchema,
  HallucinationCheckOutputSchema,
  PitchOutputSchema,
  TitleTagOutputSchema,
  WeeklySummaryOutputSchema,
  type CanvasBlockOutput,
  type DemoScriptOutput,
  type DraftCanvasBlockRequest,
  type DraftDemoScriptRequest,
  type DraftPitchRequest,
  type DraftSummaryRequest,
  type DriftOutput,
  type HallucinationCheckOutput,
  type PitchOutput,
  type TitleTagOutput,
  type WeeklySummaryOutput,
} from "./types";

import {
  createMessage,
  extractJson,
  MODELS,
  type TokenUsage,
} from "@/services/anthropicClient";
import { adminDb } from "@/services/firebaseAdmin";
import { createMilestone } from "@/services/milestoneService";
import type { AgentAction, Builder } from "@/types/accelerator";
import { logger } from "@/utils/logger";

// ── Constants ───────────────────────────────────────────────────────

const MAX_RETRIES = 2;
const MIN_INVOCATION_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

// ── Agent Action persistence ────────────────────────────────────────

async function persistAgentAction(
  action: Omit<AgentAction, "id" | "createdAt">,
): Promise<string> {
  const ref = adminDb.collection("agentActions").doc();
  const data = {
    ...action,
    id: ref.id,
    createdAt: FieldValue.serverTimestamp(),
  };
  await ref.set(data);
  return ref.id;
}

async function updateAgentAction(
  actionId: string,
  updates: Partial<AgentAction>,
): Promise<void> {
  await adminDb.collection("agentActions").doc(actionId).update(updates);
}

// ── Rate limiting ───────────────────────────────────────────────────

async function checkRateLimit(builderId: string): Promise<{
  allowed: boolean;
  waitMs?: number;
}> {
  const builderDoc = await adminDb.collection("builders").doc(builderId).get();
  if (!builderDoc.exists) {
    return { allowed: false };
  }

  const builder = builderDoc.data() as Builder;
  const coachEnabled = builder.coach?.enabled ?? true;

  if (!coachEnabled) {
    return { allowed: false };
  }

  const lastRun = builder.coachLastRunAt as unknown;
  if (lastRun) {
    const lastRunDate =
      typeof (lastRun as { toDate?: () => Date }).toDate === "function"
        ? (lastRun as { toDate: () => Date }).toDate()
        : new Date(0);
    const elapsed = Date.now() - lastRunDate.getTime();
    if (elapsed < MIN_INVOCATION_INTERVAL_MS) {
      return { allowed: false, waitMs: MIN_INVOCATION_INTERVAL_MS - elapsed };
    }
  }

  return { allowed: true };
}

async function updateLastRun(builderId: string): Promise<void> {
  await adminDb.collection("builders").doc(builderId).update({
    coachLastRunAt: FieldValue.serverTimestamp(),
  });
}

// ── Hallucination guard ─────────────────────────────────────────────

async function runHallucinationGuard(
  draft: string,
  evidenceContext: string,
): Promise<HallucinationCheckOutput> {
  const result = await createMessage({
    model: MODELS.HAIKU,
    systemPrompt: hallucinationGuardSystemPrompt(),
    userMessage: hallucinationGuardUserPrompt(draft, evidenceContext),
    maxTokens: 512,
    temperature: 0,
  });

  return HallucinationCheckOutputSchema.parse(extractJson(result.content));
}

// ── Weekly Summary ──────────────────────────────────────────────────

export interface DraftSummaryResult {
  actionId: string;
  milestoneDraftId?: string;
  output: WeeklySummaryOutput;
  hallucinationFlag?: boolean;
}

export async function draftWeeklySummary(
  builderId: string,
  request: DraftSummaryRequest,
  _trigger: "manual" | "scheduled" | "event" = "manual",
): Promise<DraftSummaryResult> {
  const startMs = Date.now();

  // Rate limit check
  const rateCheck = await checkRateLimit(builderId);
  if (!rateCheck.allowed) {
    throw new Error(
      rateCheck.waitMs
        ? `RATE_LIMITED: wait ${Math.ceil(rateCheck.waitMs / 1000)}s`
        : "COACH_DISABLED",
    );
  }

  // Assemble context
  const builderContext = await readBuilderContext(builderId);
  if (!builderContext) {
    throw new Error("BUILDER_NOT_FOUND");
  }

  const evidenceBundle = await readEvidenceBundle(builderId, 14); // 2 weeks window
  if (!hasMinimalEvidence(evidenceBundle)) {
    throw new Error("NO_EVIDENCE: connect an evidence source first");
  }

  const podContext = await readPodContext(builderId);
  const cachedContext = formatContextForPrompt(
    builderContext,
    evidenceBundle,
    podContext,
  );

  // Calculate week dates
  const weekOf = request.weekOf
    ? new Date(request.weekOf)
    : getWeekStart(new Date());
  const weekEnd = new Date(weekOf.getTime() + 6 * 24 * 60 * 60 * 1000);
  const weekStartStr = weekOf.toISOString().slice(0, 10);
  const weekEndStr = weekEnd.toISOString().slice(0, 10);

  let output: WeeklySummaryOutput | null = null;
  let usage: TokenUsage | null = null;
  let hallucinationFlag = false;
  let retries = 0;

  // Retry loop with hallucination guard
  while (retries <= MAX_RETRIES) {
    const result = await createMessage({
      model: MODELS.SONNET,
      systemPrompt: weeklySummarySystemPrompt(builderContext.builder),
      cachedContext,
      userMessage: weeklySummaryUserPrompt(weekStartStr, weekEndStr),
      maxTokens: 1024,
      temperature: 0.7,
    });
    usage = result.usage;

    try {
      output = WeeklySummaryOutputSchema.parse(extractJson(result.content));

      // Run hallucination guard
      const guard = await runHallucinationGuard(
        JSON.stringify(output),
        cachedContext,
      );

      if (!guard.hasUngroundedClaims) {
        break; // Success
      }

      // Retry with explicit fix instruction
      logger.warn("coach.hallucination.retry", {
        builderId,
        attempt: retries + 1,
        issues: guard.issues,
      });
      retries++;

      if (retries > MAX_RETRIES) {
        hallucinationFlag = true;
        break;
      }
    } catch (err) {
      logger.error("coach.parse.error", { builderId, error: err });
      retries++;
      if (retries > MAX_RETRIES) {
        throw new Error("PARSE_FAILED: output validation failed after retries");
      }
    }
  }

  if (!output || !usage) {
    throw new Error("GENERATION_FAILED");
  }

  const latencyMs = Date.now() - startMs;

  // Persist AgentAction
  const actionId = await persistAgentAction({
    agentType: "coach",
    invokedBy: builderId,
    invokedFor: { builderId },
    action: "draftWeeklySummary",
    input: { weekOf: weekStartStr },
    output: output as unknown as Record<string, unknown>,
    approved: null,
    cost: {
      inputTokens: usage.inputTokens,
      outputTokens: usage.outputTokens,
      cachedInputTokens: usage.cachedInputTokens,
      usd: usage.usd,
      model: usage.model,
    },
    latencyMs,
  });

  // Create draft milestone
  const milestone = await createMilestone(builderId, {
    shipped: output.shipped,
    learned: output.learned,
    next: output.next,
    source: "agent-draft",
    sourceRef: actionId,
    agentDrafted: true,
    asDraft: true,
  });

  await updateLastRun(builderId);

  return {
    actionId,
    milestoneDraftId: milestone.id,
    output,
    hallucinationFlag: hallucinationFlag || undefined,
  };
}

// ── Pitch ───────────────────────────────────────────────────────────

export interface DraftPitchResult {
  actionId: string;
  output: PitchOutput;
}

export async function draftPitch(
  builderId: string,
  request: DraftPitchRequest,
): Promise<DraftPitchResult> {
  const startMs = Date.now();

  const builderContext = await readBuilderContext(builderId);
  if (!builderContext) {
    throw new Error("BUILDER_NOT_FOUND");
  }

  const evidenceBundle = await readEvidenceBundle(builderId, 30);
  const podContext = await readPodContext(builderId);
  const cachedContext = formatContextForPrompt(
    builderContext,
    evidenceBundle,
    podContext,
  );

  const target = request.target ?? "generic";

  const result = await createMessage({
    model: MODELS.SONNET,
    systemPrompt: pitchSystemPrompt(
      builderContext.builder,
      request.format,
      target,
    ),
    cachedContext,
    userMessage: pitchUserPrompt(target, request.format),
    maxTokens: 1024,
    temperature: 0.7,
  });

  const output = PitchOutputSchema.parse(extractJson(result.content));
  const latencyMs = Date.now() - startMs;

  const actionId = await persistAgentAction({
    agentType: "coach",
    invokedBy: builderId,
    invokedFor: { builderId },
    action: "draftPitch",
    input: request as unknown as Record<string, unknown>,
    output: output as unknown as Record<string, unknown>,
    approved: null,
    cost: {
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      cachedInputTokens: result.usage.cachedInputTokens,
      usd: result.usage.usd,
      model: result.usage.model,
    },
    latencyMs,
  });

  await updateLastRun(builderId);

  return { actionId, output };
}

// ── Demo Script ─────────────────────────────────────────────────────

export interface DraftDemoScriptResult {
  actionId: string;
  output: DemoScriptOutput;
}

export async function draftDemoScript(
  builderId: string,
  request: DraftDemoScriptRequest,
): Promise<DraftDemoScriptResult> {
  const startMs = Date.now();

  const builderContext = await readBuilderContext(builderId);
  if (!builderContext) {
    throw new Error("BUILDER_NOT_FOUND");
  }

  const evidenceBundle = await readEvidenceBundle(builderId, 60);
  const podContext = await readPodContext(builderId);
  const cachedContext = formatContextForPrompt(
    builderContext,
    evidenceBundle,
    podContext,
  );

  const result = await createMessage({
    model: MODELS.SONNET,
    systemPrompt: demoScriptSystemPrompt(
      builderContext.builder,
      request.minutes,
    ),
    cachedContext,
    userMessage: demoScriptUserPrompt(request.minutes),
    maxTokens: 2048,
    temperature: 0.7,
  });

  const output = DemoScriptOutputSchema.parse(extractJson(result.content));
  const latencyMs = Date.now() - startMs;

  const actionId = await persistAgentAction({
    agentType: "coach",
    invokedBy: builderId,
    invokedFor: { builderId },
    action: "draftDemoScript",
    input: request as unknown as Record<string, unknown>,
    output: output as unknown as Record<string, unknown>,
    approved: null,
    cost: {
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      cachedInputTokens: result.usage.cachedInputTokens,
      usd: result.usage.usd,
      model: result.usage.model,
    },
    latencyMs,
  });

  return { actionId, output };
}

// ── Canvas Block ────────────────────────────────────────────────────

export interface DraftCanvasBlockResult {
  actionId: string;
  output: CanvasBlockOutput;
}

export async function draftCanvasBlock(
  builderId: string,
  request: DraftCanvasBlockRequest,
): Promise<DraftCanvasBlockResult> {
  const startMs = Date.now();

  const builderContext = await readBuilderContext(builderId);
  if (!builderContext) {
    throw new Error("BUILDER_NOT_FOUND");
  }

  const evidenceBundle = await readEvidenceBundle(builderId, 90);
  const podContext = await readPodContext(builderId);
  const cachedContext = formatContextForPrompt(
    builderContext,
    evidenceBundle,
    podContext,
  );

  const result = await createMessage({
    model: MODELS.SONNET,
    systemPrompt: canvasBlockSystemPrompt(
      builderContext.builder,
      request.blockKey,
    ),
    cachedContext,
    userMessage: canvasBlockUserPrompt(request.blockKey),
    maxTokens: 512,
    temperature: 0.7,
  });

  const output = CanvasBlockOutputSchema.parse(extractJson(result.content));
  const latencyMs = Date.now() - startMs;

  const actionId = await persistAgentAction({
    agentType: "coach",
    invokedBy: builderId,
    invokedFor: { builderId },
    action: "draftCanvasBlock",
    input: request as unknown as Record<string, unknown>,
    output: output as unknown as Record<string, unknown>,
    approved: null,
    cost: {
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      cachedInputTokens: result.usage.cachedInputTokens,
      usd: result.usage.usd,
      model: result.usage.model,
    },
    latencyMs,
  });

  return { actionId, output };
}

// ── Drift Detection ─────────────────────────────────────────────────

export interface DriftDetectionResult {
  actionId: string;
  output: DriftOutput;
}

export async function detectDrift(
  builderId: string,
  signals: {
    daysSinceLastWorkEntry: number;
    daysSinceLastPublishedMilestone: number;
    evidenceSourcesConnected: string[];
    cohortWeek?: number;
    podMedianPublishedMilestonesThisWeek?: number;
    builderPublishedMilestonesThisWeek: number;
  },
): Promise<DriftDetectionResult> {
  const startMs = Date.now();

  const result = await createMessage({
    model: MODELS.HAIKU,
    systemPrompt: driftSystemPrompt(),
    userMessage: driftUserPrompt(signals),
    maxTokens: 256,
    temperature: 0,
  });

  const output = DriftOutputSchema.parse(extractJson(result.content));
  const latencyMs = Date.now() - startMs;

  const actionId = await persistAgentAction({
    agentType: "coach",
    invokedFor: { builderId },
    action: "detectDrift",
    input: signals as Record<string, unknown>,
    output: output as unknown as Record<string, unknown>,
    approved: null,
    cost: {
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      cachedInputTokens: result.usage.cachedInputTokens,
      usd: result.usage.usd,
      model: result.usage.model,
    },
    latencyMs,
  });

  return { actionId, output };
}

// ── Title/Tag Assistant ─────────────────────────────────────────────

export interface TitleTagResult {
  actionId: string;
  output: TitleTagOutput;
}

export async function suggestTitleTags(
  builderId: string,
  text: string,
  photoDescriptions: string[],
): Promise<TitleTagResult> {
  const startMs = Date.now();

  const builderContext = await readBuilderContext(builderId);
  const track = builderContext?.builder.evidenceTrack ?? "builder";

  const result = await createMessage({
    model: MODELS.HAIKU,
    systemPrompt: titleTagSystemPrompt(),
    userMessage: titleTagUserPrompt(text, photoDescriptions, track),
    maxTokens: 256,
    temperature: 0.3,
  });

  const output = TitleTagOutputSchema.parse(extractJson(result.content));
  const latencyMs = Date.now() - startMs;

  const actionId = await persistAgentAction({
    agentType: "coach",
    invokedFor: { builderId },
    action: "suggestTitleTags",
    input: { text: text.slice(0, 200), photoCount: photoDescriptions.length },
    output: output as unknown as Record<string, unknown>,
    approved: null,
    cost: {
      inputTokens: result.usage.inputTokens,
      outputTokens: result.usage.outputTokens,
      cachedInputTokens: result.usage.cachedInputTokens,
      usd: result.usage.usd,
      model: result.usage.model,
    },
    latencyMs,
  });

  return { actionId, output };
}

// ── Draft Management ────────────────────────────────────────────────

export interface CoachDraft {
  actionId: string;
  type: string;
  output: Record<string, unknown>;
  milestoneDraftId?: string;
  hallucinationFlag?: boolean;
  status: "pending" | "approved" | "rejected" | "edited";
  createdAt: Date;
}

export async function listPendingDrafts(
  builderId: string,
): Promise<CoachDraft[]> {
  const snap = await adminDb
    .collection("agentActions")
    .where("invokedFor.builderId", "==", builderId)
    .where("agentType", "==", "coach")
    .where("approved", "==", null)
    .orderBy("createdAt", "desc")
    .limit(20)
    .get();

  return snap.docs.map((d) => {
    const data = d.data() as AgentAction;
    const createdAt = data.createdAt as unknown;
    return {
      actionId: d.id,
      type: data.action,
      output: data.output,
      status: "pending" as const,
      createdAt:
        typeof (createdAt as { toDate?: () => Date }).toDate === "function"
          ? (createdAt as { toDate: () => Date }).toDate()
          : new Date(),
    };
  });
}

export async function approveDraft(
  builderId: string,
  actionId: string,
): Promise<void> {
  const actionDoc = await adminDb
    .collection("agentActions")
    .doc(actionId)
    .get();
  if (!actionDoc.exists) {
    throw new Error("ACTION_NOT_FOUND");
  }

  const action = actionDoc.data() as AgentAction;
  if (action.invokedFor.builderId !== builderId) {
    throw new Error("UNAUTHORIZED");
  }

  // If this created a milestone draft, publish it
  if (action.action === "draftWeeklySummary" && action.output) {
    // Find the milestone by sourceRef
    const milestonesSnap = await adminDb
      .collection("builders")
      .doc(builderId)
      .collection("milestones")
      .where("sourceRef", "==", actionId)
      .limit(1)
      .get();

    if (!milestonesSnap.empty) {
      await milestonesSnap.docs[0]!.ref.update({
        publishedAt: FieldValue.serverTimestamp(),
      });
    }
  }

  await updateAgentAction(actionId, {
    approved: true,
    approvedBy: builderId,
    approvedAt: new Date(),
    outcome: "published",
    editDiffPct: 0,
  });
}

export async function editAndApproveDraft(
  builderId: string,
  actionId: string,
  edits: {
    shipped?: string;
    learned?: string;
    next?: string;
    content?: string;
  },
): Promise<void> {
  const actionDoc = await adminDb
    .collection("agentActions")
    .doc(actionId)
    .get();
  if (!actionDoc.exists) {
    throw new Error("ACTION_NOT_FOUND");
  }

  const action = actionDoc.data() as AgentAction;
  if (action.invokedFor.builderId !== builderId) {
    throw new Error("UNAUTHORIZED");
  }

  // Calculate edit diff percentage (simple Levenshtein-based)
  const original = JSON.stringify(action.output);
  const edited = JSON.stringify(edits);
  const editDiffPct = calculateEditDiff(original, edited);

  // Update milestone if exists
  if (action.action === "draftWeeklySummary") {
    const milestonesSnap = await adminDb
      .collection("builders")
      .doc(builderId)
      .collection("milestones")
      .where("sourceRef", "==", actionId)
      .limit(1)
      .get();

    if (!milestonesSnap.empty) {
      const updates: Record<string, unknown> = {
        publishedAt: FieldValue.serverTimestamp(),
        editDiffPct,
      };
      if (edits.shipped) {
        updates["shipped"] = edits.shipped;
      }
      if (edits.learned) {
        updates["learned"] = edits.learned;
      }
      if (edits.next) {
        updates["next"] = edits.next;
      }

      await milestonesSnap.docs[0]!.ref.update(updates);
    }
  }

  await updateAgentAction(actionId, {
    approved: true,
    approvedBy: builderId,
    approvedAt: new Date(),
    outcome: "edited",
    editDiffPct,
  });
}

export async function rejectDraft(
  builderId: string,
  actionId: string,
  _reason?: string,
): Promise<void> {
  const actionDoc = await adminDb
    .collection("agentActions")
    .doc(actionId)
    .get();
  if (!actionDoc.exists) {
    throw new Error("ACTION_NOT_FOUND");
  }

  const action = actionDoc.data() as AgentAction;
  if (action.invokedFor.builderId !== builderId) {
    throw new Error("UNAUTHORIZED");
  }

  // Soft-delete associated milestone draft
  if (action.action === "draftWeeklySummary") {
    const milestonesSnap = await adminDb
      .collection("builders")
      .doc(builderId)
      .collection("milestones")
      .where("sourceRef", "==", actionId)
      .limit(1)
      .get();

    if (!milestonesSnap.empty) {
      await milestonesSnap.docs[0]!.ref.delete();
    }
  }

  await updateAgentAction(actionId, {
    approved: false,
    approvedBy: builderId,
    approvedAt: new Date(),
    outcome: "rejected",
  });
}

// ── Helpers ─────────────────────────────────────────────────────────

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

function calculateEditDiff(original: string, edited: string): number {
  // Simple length-based diff for now; proper Levenshtein would be better
  const maxLen = Math.max(original.length, edited.length);
  if (maxLen === 0) {
    return 0;
  }

  let differences = 0;
  const minLen = Math.min(original.length, edited.length);
  for (let i = 0; i < minLen; i++) {
    if (original[i] !== edited[i]) {
      differences++;
    }
  }
  differences += Math.abs(original.length - edited.length);

  return Math.min(1, differences / maxLen);
}
