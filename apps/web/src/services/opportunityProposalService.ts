// Opportunity proposal queue — the machine-assisted, ALWAYS-human-verified
// supply pipeline (Phase 3). A fabricated opportunity or deadline is FATAL to a
// trust product, so every path here PROPOSES into a pending queue; an LLM never
// flips a status or saves a listing on its own. A human disposes (one-click
// confirm/reject) in the admin queue, and only a confirm mutates the served
// supply (via `opportunitySupplyService`).
//
// Two producers feed the SAME queue:
//   1. change-detect → quote-required flat-JSON extraction → PROPOSE a status
//      flip / field update on an EXISTING listing (mid-term).
//   2. agent discovery → PROPOSE a NEW national-tail listing, behind a hard,
//      non-bypassable mechanical gate (HTTP-200 + verbatim-quoted deadline).
//
// The hyper-local core (`buffalo-opportunities.ts`) is curated by hand and is
// NEVER auto-written here — agents only ever fish the national-open-to-NY tail.

import type { Opportunity } from "@/data/buffalo-opportunities";
import { createMessage, extractJson, MODELS } from "@/services/anthropicClient";
import { adminDb } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

// ── Queue shape ─────────────────────────────────────────────────────────────

/** Firestore collection for the human-confirm review queue. */
export const PROPOSAL_COLLECTION = "opportunityProposals";

export type ProposalStatus = "pending" | "confirmed" | "rejected";

/** What kind of change a proposal asks a human to apply. */
export type ProposalKind =
  /** Flip an existing listing's status (e.g. open → closed) and/or patch fields. */
  | "status-update"
  /** Add a NEW national-tail listing (agent discovery; gated). */
  | "new-listing";

/**
 * A proposed change, awaiting human disposition. NEVER applied automatically.
 * The verbatim `evidenceQuote` is the load-bearing trust artifact: a human
 * confirms the change by reading the quote pulled straight from the source page,
 * not by trusting the model's summary.
 */
export interface OpportunityProposal {
  id: string;
  kind: ProposalKind;
  status: ProposalStatus;
  /** The opportunity id this targets (existing listing or proposed new id). */
  opportunityId: string;
  /** Human-readable name of the affected/proposed opportunity. */
  opportunityName: string;
  /** The source URL the evidence was read from. */
  sourceUrl: string;
  /**
   * Verbatim text quoted from the fetched page — the proof a human reads. For a
   * status flip this is the sentence saying it closed; for a new listing it is
   * the verbatim deadline string. Must appear in the page text or the proposal
   * is never created.
   */
  evidenceQuote: string;
  /** One-line, plain-English description of what confirming will do. */
  summary: string;
  /**
   * For a `status-update`: the proposed new `status` and any field patches to
   * apply on confirm. For a `new-listing`: the full normalized `Opportunity`.
   */
  proposedStatus?: string;
  proposedPatch?: Partial<Opportunity>;
  proposedOpportunity?: Opportunity;
  /** Who/what produced this proposal (for the audit trail). */
  source: "change-detect" | "agent-discovery";
  createdAt: string;
  /** Set when a human disposes of it. */
  decidedAt?: string;
  decidedBy?: string;
}

// ── The mechanical gate (pure, tested, non-bypassable) ──────────────────────

export interface GateInput {
  /** The HTTP status the candidate's `sourceUrl` returned when fetched. */
  httpStatus: number;
  /** The full text of the fetched page. */
  pageText: string;
  /** The verbatim deadline string the candidate claims (must appear in pageText). */
  claimedDeadline: string;
}

export interface GateResult {
  passed: boolean;
  /** Machine-readable reason a candidate was rejected (empty when passed). */
  reason:
    | ""
    | "http-not-200"
    | "empty-deadline"
    | "deadline-not-found-verbatim";
}

/**
 * The hard auto-fill gate. A discovered candidate CANNOT be saved or surfaced
 * unless BOTH hold:
 *   (a) its `sourceUrl` returned HTTP 200, AND
 *   (b) the fetched page text contains the verbatim-quoted deadline string.
 *
 * Pure and total — no network, no clock, no LLM. This is the non-bypassable
 * mechanical guard: it kills dead links and fabricated deadlines before
 * anything reaches even the pending queue. Whitespace is normalized on both
 * sides (a page's runs of spaces/newlines don't defeat an honest match), but
 * the deadline must otherwise appear verbatim — no fuzzy/semantic matching.
 */
export function passesAutoFillGate(input: GateInput): GateResult {
  if (input.httpStatus !== 200) {
    return { passed: false, reason: "http-not-200" };
  }
  const claimed = normalizeForVerbatimMatch(input.claimedDeadline);
  if (claimed.length === 0) {
    return { passed: false, reason: "empty-deadline" };
  }
  const haystack = normalizeForVerbatimMatch(input.pageText);
  if (!haystack.includes(claimed)) {
    return { passed: false, reason: "deadline-not-found-verbatim" };
  }
  return { passed: true, reason: "" };
}

/** Lowercase + collapse all whitespace to single spaces, trimmed. The only
 *  normalization allowed — it never relaxes the verbatim requirement, it only
 *  prevents page formatting (newlines, double spaces) from defeating a true
 *  match. */
export function normalizeForVerbatimMatch(s: string): string {
  return s.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * The same verbatim-quote check used by the change-detect extractor: an LLM's
 * proposed `evidenceQuote` must actually appear in the page text it claims to
 * have read. If it doesn't, the model invented it — drop the proposal. Pure.
 */
export function evidenceQuoteIsGrounded(
  evidenceQuote: string,
  pageText: string,
): boolean {
  const quote = normalizeForVerbatimMatch(evidenceQuote);
  if (quote.length === 0) {
    return false;
  }
  return normalizeForVerbatimMatch(pageText).includes(quote);
}

// ── Change-detect extraction (LLM PROPOSES, never disposes) ─────────────────

const STATUS_EXTRACT_SYSTEM = `You inspect the text of a funding/opportunity web page and report ONLY what the page literally says about whether the opportunity is still OPEN to apply.

Rules:
- Be faithful. NEVER infer, guess, or invent. Report only what the text states.
- You must quote VERBATIM from the page text as evidence. The quote must be an exact substring of the page — do not paraphrase, summarize, or fix typos.
- If the page does not clearly state the opportunity is closed/passed/over, return "closed": false.
- Output FLAT JSON only, no nesting, no prose, no markdown.`;

/** Flat JSON the change-detect extractor must return. */
interface StatusExtraction {
  /** True only if the page text literally states the opportunity is closed/over. */
  closed: boolean;
  /** Verbatim substring of the page that states the closure. "" if not closed. */
  evidenceQuote: string;
}

export interface ChangeDetectInput {
  /** The existing listing whose page changed. */
  opportunity: Opportunity;
  /** The current fetched text of `opportunity.sourceUrl`. */
  pageText: string;
}

/**
 * Run the quote-required, flat-JSON extraction over a changed page and, ONLY if
 * the page literally says the opportunity closed AND the model's quote is a real
 * substring of the page, return a PENDING `status-update` proposal. Returns null
 * when there's nothing trustworthy to propose (no change, ungrounded quote, or
 * the listing already reads closed). Never writes anything; never flips status.
 */
export async function proposeStatusFromChange(
  input: ChangeDetectInput,
  now: Date = new Date(),
): Promise<OpportunityProposal | null> {
  const { opportunity, pageText } = input;

  const result = await createMessage({
    model: MODELS.HAIKU,
    systemPrompt: STATUS_EXTRACT_SYSTEM,
    userMessage: [
      `Opportunity: ${opportunity.name}`,
      `Current stored status: ${opportunity.status}`,
      "",
      "Page text:",
      pageText,
    ].join("\n"),
    maxTokens: 512,
    temperature: 0,
  });

  let parsed: StatusExtraction;
  try {
    parsed = extractJson<StatusExtraction>(result.content);
  } catch (err) {
    logger.warn("proposeStatusFromChange: unparseable extraction", err);
    return null;
  }

  if (!parsed.closed) {
    return null;
  }

  // Non-bypassable: the model's evidence quote MUST be a verbatim substring of
  // the page it claims to have read, or we treat the closure as hallucinated.
  if (!evidenceQuoteIsGrounded(parsed.evidenceQuote, pageText)) {
    logger.warn("proposeStatusFromChange: dropped ungrounded evidence quote", {
      opportunityId: opportunity.id,
    });
    return null;
  }

  return {
    id: `change-${opportunity.id}`,
    kind: "status-update",
    status: "pending",
    opportunityId: opportunity.id,
    opportunityName: opportunity.name,
    sourceUrl: opportunity.sourceUrl,
    evidenceQuote: parsed.evidenceQuote,
    summary: `Source page now reads as closed — propose flipping "${opportunity.name}" out of open.`,
    proposedStatus: "closed-change-detected",
    proposedPatch: {
      status: "closed-change-detected",
      lastVerified: now.toISOString().slice(0, 10),
    },
    source: "change-detect",
    createdAt: now.toISOString(),
  };
}

// ── Agent-discovery auto-fill (gated, tail-only, PROPOSE only) ──────────────

/**
 * A raw candidate an agent (Exa Websets / deep-research on a cron) discovered.
 * Deliberately minimal: just enough to build an honest `Opportunity`. The
 * `claimedDeadline` is the verbatim deadline string the candidate must prove
 * appears on its own source page (the mechanical gate).
 */
export interface DiscoveryCandidate {
  /** Stable slug (without the `discovered-` prefix). */
  slug: string;
  name: string;
  host: string;
  description: string;
  award: string;
  /** Verbatim deadline/cadence text — displayed verbatim, gated verbatim. */
  claimedDeadline: string;
  eligibility: string;
  skillTags: string[];
  sourceUrl: string;
}

export interface DiscoveryProposalResult {
  /** The pending proposal when the gate passed, else null. */
  proposal: OpportunityProposal | null;
  /** The gate outcome (always present — the audit trail of WHY). */
  gate: GateResult;
}

/**
 * Fetch a discovered candidate's `sourceUrl` and run it through the hard
 * mechanical gate. ONLY when the gate passes (HTTP 200 + verbatim-quoted
 * deadline present in the page) do we build a PENDING `new-listing` proposal —
 * and even then a human must confirm before it ever surfaces. The proposed
 * listing is ALWAYS `geography: "national"` (the tail). It NEVER writes the
 * hyper-local core. Resilient: a fetch failure reads as a failed gate, never a
 * throw.
 */
export async function proposeDiscoveredOpportunity(
  candidate: DiscoveryCandidate,
  now: Date = new Date(),
): Promise<DiscoveryProposalResult> {
  let httpStatus = 0;
  let pageText = "";
  try {
    const res = await fetch(candidate.sourceUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(15_000),
    });
    httpStatus = res.status;
    pageText = await res.text();
  } catch (err) {
    logger.warn("proposeDiscoveredOpportunity: fetch failed", {
      sourceUrl: candidate.sourceUrl,
      err: err instanceof Error ? err.message : String(err),
    });
  }

  const gate = passesAutoFillGate({
    httpStatus,
    pageText,
    claimedDeadline: candidate.claimedDeadline,
  });

  if (!gate.passed) {
    logger.warn("proposeDiscoveredOpportunity: gate rejected candidate", {
      slug: candidate.slug,
      reason: gate.reason,
    });
    return { proposal: null, gate };
  }

  const proposedOpportunity = buildTailOpportunity(candidate, now);

  const proposal: OpportunityProposal = {
    id: `discovered-${candidate.slug}`,
    kind: "new-listing",
    status: "pending",
    opportunityId: proposedOpportunity.id,
    opportunityName: candidate.name,
    sourceUrl: candidate.sourceUrl,
    // The verbatim deadline IS the evidence — it's what the gate proved present.
    evidenceQuote: candidate.claimedDeadline,
    summary: `New national-tail listing "${candidate.name}" — deadline verified present on the source page.`,
    proposedOpportunity,
    source: "agent-discovery",
    createdAt: now.toISOString(),
  };

  return { proposal, gate };
}

/** Build the national-tail `Opportunity` for a gated candidate. ALWAYS
 *  national, P3, with the verbatim deadline preserved. Pure. */
export function buildTailOpportunity(
  candidate: DiscoveryCandidate,
  now: Date = new Date(),
): Opportunity {
  return {
    id: `discovered-${candidate.slug}`,
    name: candidate.name,
    type: "grant",
    host: candidate.host,
    description: candidate.description,
    award: candidate.award,
    // Displayed verbatim — and it's the exact string the gate proved present.
    deadlineOrCadence: candidate.claimedDeadline,
    eligibility: candidate.eligibility,
    // The tail is national-open-to-NY, NEVER a local Buffalo/WNY listing.
    geography: "national",
    stage: "any",
    skillTags: candidate.skillTags,
    // Distinct status so a confirmed-discovered listing is traceable.
    status: "open-discovered",
    priority: "P3",
    sourceUrl: candidate.sourceUrl,
    // The day a human will confirm it is set on confirm; on propose we stamp the
    // day we verified the source page was live (HTTP 200 + deadline present).
    lastVerified: now.toISOString().slice(0, 10),
    deadline: null,
    isRolling: false,
  };
}

// ── Queue persistence (PROPOSE only — no apply path here) ───────────────────

/**
 * Idempotently write a PENDING proposal to the review queue. Keyed on the
 * proposal id so a re-run of the same change/discovery doesn't pile up
 * duplicates. NEVER touches the served supply — that only happens on a human
 * confirm in `opportunitySupplyService`.
 */
export async function enqueueProposal(
  proposal: OpportunityProposal,
): Promise<void> {
  await adminDb
    .collection(PROPOSAL_COLLECTION)
    .doc(proposal.id)
    .set({ ...proposal, status: "pending" }, { merge: true });
}

/** List proposals by status (default: pending), newest first. */
export async function listProposals(
  status: ProposalStatus = "pending",
  limit = 100,
): Promise<OpportunityProposal[]> {
  try {
    const snap = await adminDb
      .collection(PROPOSAL_COLLECTION)
      .where("status", "==", status)
      .limit(limit)
      .get();
    const proposals = snap.docs.map((d) => d.data() as OpportunityProposal);
    proposals.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return proposals;
  } catch (err) {
    logger.warn("listProposals failed", err);
    return [];
  }
}

/** Fetch one proposal by id (or null). */
export async function getProposal(
  id: string,
): Promise<OpportunityProposal | null> {
  const snap = await adminDb.collection(PROPOSAL_COLLECTION).doc(id).get();
  if (!snap.exists) {
    return null;
  }
  return snap.data() as OpportunityProposal;
}

/**
 * Record a human's disposition on a proposal: mark it confirmed or rejected and
 * stamp who/when. This is the transition the admin one-click drives; APPLYING a
 * confirmed change to the served supply is done by the caller via
 * `opportunitySupplyService` (kept separate so the queue write and the supply
 * mutation are explicit). Returns the updated proposal, or null if it's missing
 * or already decided.
 */
export async function decideProposal(
  id: string,
  decision: "confirm" | "reject",
  decidedBy: string,
  now: Date = new Date(),
): Promise<OpportunityProposal | null> {
  const existing = await getProposal(id);
  if (!existing) {
    return null;
  }
  if (existing.status !== "pending") {
    // Already disposed — never re-decide (and never double-apply).
    return null;
  }
  const updated: OpportunityProposal = {
    ...existing,
    status: decision === "confirm" ? "confirmed" : "rejected",
    decidedAt: now.toISOString(),
    decidedBy,
  };
  await adminDb.collection(PROPOSAL_COLLECTION).doc(id).set(updated, {
    merge: true,
  });
  return updated;
}
