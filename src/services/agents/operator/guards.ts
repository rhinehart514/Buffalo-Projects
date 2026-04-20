// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// OPERATOR AGENT GUARDS
// Hallucination and tone validation per docs/specs/backend/08-operator-agent.md
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { z } from "zod";

import type {
  PodProposalOutput,
  CommDraftOutput,
  DriftNudgeOutput,
  SponsorFollowupOutput,
  DemoDayAgendaOutput,
  EmployerInviteOutput,
  ToneCheckResult,
  CohortContext,
} from "./types";

// ── Zod Schemas for Output Validation ───────────────────────────────

export const PodProposalSchema = z.object({
  pods: z.array(
    z.object({
      name: z.string().min(1),
      memberUids: z.array(z.string()).min(1),
      leadUid: z.string().nullable(),
      accountabilityPairs: z.array(z.tuple([z.string(), z.string()])),
      reasoning: z.string().max(200),
    }),
  ),
  unplacedBuilders: z.array(z.string()),
  warnings: z.array(z.string()),
});

export const CommDraftSchema = z.object({
  subject: z.string().min(1).max(100),
  body: z.string().min(10).max(2000),
  bodyHtml: z.string().min(10),
  recipients: z.object({
    type: z.enum(["all-cohort", "pod", "individual"]),
    ids: z.array(z.string()),
  }),
  sendAt: z.string().nullable(),
});

export const DriftNudgeSchema = z.object({
  channel: z.enum(["email", "sms"]),
  subject: z.string().nullable(),
  body: z.string().min(20).max(500),
  suggestedSendTime: z.string(),
});

export const SponsorFollowupSchema = z.object({
  subject: z.string().min(1).max(100),
  body: z.string().min(30).max(1000),
  bodyHtml: z.string().min(30),
  suggestedSendTime: z.string(),
});

export const DemoDayAgendaSchema = z.object({
  slots: z.array(
    z.object({
      type: z.enum(["intro", "builder", "break", "qa", "closing"]),
      builderId: z.string().optional(),
      builderName: z.string().optional(),
      durationMinutes: z.number().min(1).max(60),
      notes: z.string().optional(),
    }),
  ),
  builderOrder: z.array(z.string()),
  builderOrderReasoning: z.record(z.string(), z.string()),
  totalDurationMinutes: z.number(),
});

export const EmployerInviteSchema = z.object({
  subject: z.string().min(1).max(100),
  body: z.string().min(30).max(1000),
  bodyHtml: z.string().min(30),
  suggestedSendTime: z.string(),
});

export const ToneCheckSchema = z.object({
  isAppropriate: z.boolean(),
  issues: z.array(z.string()),
});

// ── Schema Validation ───────────────────────────────────────────────

export function validatePodProposal(
  raw: unknown,
):
  | { success: true; data: PodProposalOutput }
  | { success: false; error: string } {
  const result = PodProposalSchema.safeParse(raw);
  if (!result.success) {
    return { success: false, error: result.error.message };
  }
  return { success: true, data: result.data };
}

export function validateCommDraft(
  raw: unknown,
):
  | { success: true; data: CommDraftOutput }
  | { success: false; error: string } {
  const result = CommDraftSchema.safeParse(raw);
  if (!result.success) {
    return { success: false, error: result.error.message };
  }
  return { success: true, data: result.data };
}

export function validateDriftNudge(
  raw: unknown,
):
  | { success: true; data: DriftNudgeOutput }
  | { success: false; error: string } {
  const result = DriftNudgeSchema.safeParse(raw);
  if (!result.success) {
    return { success: false, error: result.error.message };
  }
  return { success: true, data: result.data };
}

export function validateSponsorFollowup(
  raw: unknown,
):
  | { success: true; data: SponsorFollowupOutput }
  | { success: false; error: string } {
  const result = SponsorFollowupSchema.safeParse(raw);
  if (!result.success) {
    return { success: false, error: result.error.message };
  }
  return { success: true, data: result.data };
}

export function validateDemoDayAgenda(
  raw: unknown,
):
  | { success: true; data: DemoDayAgendaOutput }
  | { success: false; error: string } {
  const result = DemoDayAgendaSchema.safeParse(raw);
  if (!result.success) {
    return { success: false, error: result.error.message };
  }
  return { success: true, data: result.data };
}

export function validateEmployerInvite(
  raw: unknown,
):
  | { success: true; data: EmployerInviteOutput }
  | { success: false; error: string } {
  const result = EmployerInviteSchema.safeParse(raw);
  if (!result.success) {
    return { success: false, error: result.error.message };
  }
  return { success: true, data: result.data };
}

export function validateToneCheck(
  raw: unknown,
):
  | { success: true; data: ToneCheckResult }
  | { success: false; error: string } {
  const result = ToneCheckSchema.safeParse(raw);
  if (!result.success) {
    return { success: false, error: result.error.message };
  }
  return { success: true, data: result.data };
}

// ── Reference Check ─────────────────────────────────────────────────

/**
 * Validates that all builder UIDs referenced in a pod proposal exist in the cohort roster.
 */
export function validatePodReferences(
  proposal: PodProposalOutput,
  ctx: CohortContext,
): { valid: boolean; invalidUids: string[] } {
  const rosterUids = new Set(ctx.builders.map((b) => b.uid));
  const invalidUids: string[] = [];

  for (const pod of proposal.pods) {
    for (const uid of pod.memberUids) {
      if (!rosterUids.has(uid)) {
        invalidUids.push(uid);
      }
    }
    if (pod.leadUid && !rosterUids.has(pod.leadUid)) {
      invalidUids.push(pod.leadUid);
    }
    for (const [a, b] of pod.accountabilityPairs) {
      if (!rosterUids.has(a)) {
        invalidUids.push(a);
      }
      if (!rosterUids.has(b)) {
        invalidUids.push(b);
      }
    }
  }

  for (const uid of proposal.unplacedBuilders) {
    if (!rosterUids.has(uid)) {
      invalidUids.push(uid);
    }
  }

  return {
    valid: invalidUids.length === 0,
    invalidUids: [...new Set(invalidUids)],
  };
}

/**
 * Validates that all builders appear in exactly one pod.
 */
export function validatePodCoverage(
  proposal: PodProposalOutput,
  ctx: CohortContext,
): { valid: boolean; missing: string[]; duplicates: string[] } {
  const rosterUids = new Set(ctx.builders.map((b) => b.uid));
  const placedUids = new Set<string>();
  const duplicates: string[] = [];

  for (const pod of proposal.pods) {
    for (const uid of pod.memberUids) {
      if (placedUids.has(uid)) {
        duplicates.push(uid);
      }
      placedUids.add(uid);
    }
  }

  for (const uid of proposal.unplacedBuilders) {
    placedUids.add(uid);
  }

  const missing = [...rosterUids].filter((uid) => !placedUids.has(uid));

  return {
    valid: missing.length === 0 && duplicates.length === 0,
    missing,
    duplicates,
  };
}

/**
 * Validates pod sizes match cohort configuration.
 */
export function validatePodSizes(
  proposal: PodProposalOutput,
  ctx: CohortContext,
): { valid: boolean; issues: string[] } {
  const targetSize = ctx.cohort.podSize;
  const maxSize = targetSize + 1;
  const minSize = Math.max(targetSize - 1, 2);
  const issues: string[] = [];

  for (const pod of proposal.pods) {
    if (pod.memberUids.length > maxSize) {
      issues.push(
        `Pod "${pod.name}" has ${pod.memberUids.length} members (max ${maxSize})`,
      );
    }
    if (pod.memberUids.length < minSize) {
      issues.push(
        `Pod "${pod.name}" has ${pod.memberUids.length} members (min ${minSize})`,
      );
    }
  }

  return {
    valid: issues.length === 0,
    issues,
  };
}

// ── Metric Consistency Check ────────────────────────────────────────

/**
 * Checks if any numeric claims in text are consistent with actual metrics.
 * Returns warnings for claims that deviate more than 5% from computed values.
 */
export function checkMetricConsistency(
  text: string,
  metrics: {
    shipRate?: number;
    builderCount?: number;
    completionRate?: number;
  },
): { consistent: boolean; warnings: string[] } {
  const warnings: string[] = [];

  // Check ship rate claims (e.g., "85% ship rate")
  const shipRateMatch = text.match(
    /(\d+(?:\.\d+)?)\s*%?\s*ship(?:ped)?\s*rate/i,
  );
  if (shipRateMatch && metrics.shipRate !== undefined) {
    const claimed = parseFloat(shipRateMatch[1]!) / 100;
    const actual = metrics.shipRate;
    if (Math.abs(claimed - actual) > 0.05) {
      warnings.push(
        `Ship rate claim (${Math.round(claimed * 100)}%) differs from actual (${Math.round(actual * 100)}%)`,
      );
    }
  }

  // Check builder count claims (e.g., "20 builders")
  const builderCountMatch = text.match(/(\d+)\s*builders?/i);
  if (builderCountMatch && metrics.builderCount !== undefined) {
    const claimed = parseInt(builderCountMatch[1]!, 10);
    const actual = metrics.builderCount;
    const tolerance = Math.max(1, actual * 0.05);
    if (Math.abs(claimed - actual) > tolerance) {
      warnings.push(
        `Builder count claim (${claimed}) differs from actual (${actual})`,
      );
    }
  }

  return {
    consistent: warnings.length === 0,
    warnings,
  };
}

// ── Input Sanitization ──────────────────────────────────────────────

/**
 * Sanitizes builder bios and other user-generated content before including in prompts.
 * Removes potential prompt injection patterns.
 */
export function sanitizeForPrompt(text: string): string {
  return (
    text
      // Remove markdown code blocks that might contain instructions
      .replace(/```[\s\S]*?```/g, "[code removed]")
      // Remove potential system/assistant role markers
      .replace(/<\/?(?:system|assistant|user|human)>/gi, "")
      // Remove JSON-like structures that might confuse output parsing
      .replace(
        /\{[\s\S]*?"(?:pods|subject|body)"[\s\S]*?\}/g,
        "[content removed]",
      )
      // Limit length
      .slice(0, 500)
  );
}

/**
 * Sanitizes a full context object before using in prompts.
 */
export function sanitizeCohortContext(ctx: CohortContext): CohortContext {
  return {
    ...ctx,
    builders: ctx.builders.map((b) => ({
      ...b,
      strengthsHint: b.strengthsHint
        ? sanitizeForPrompt(b.strengthsHint)
        : undefined,
    })),
  };
}
