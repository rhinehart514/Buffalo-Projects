// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// WRITE TRUST BY SOURCE
//
// One source-of-truth policy for how much a write is trusted by *where it came
// from*. High-trust sources (the builder's own connected GitHub, their own
// agent typing into the record) land KEPT. Low-trust / noisy sources (future
// Calendar / RSS / generic inbound webhook nets, built by other agents) land as
// DRAFTS the owner reviews — keep or discard — so the record never fills itself
// with noise the builder didn't sign off on.
//
// WHY A POLICY, NOT INLINE BRANCHES: the noisy nets (webhook / Calendar / RSS)
// are built LATER by other agents. By centralising trust here, those sources
// inherit the correct default automatically — a new source just adds one line
// to `SOURCE_TRUST` and gets the right draft/keep behaviour for free.
//
// HOW "DRAFT" IS EXPRESSED (no schema change): a draft is an entry forced to
// `visibility: "private"` and flagged `agentDrafted: true`. That is the
// existing draft→kept|discarded affordance (structure.md): a private,
// agent-drafted entry surfaces for review; the owner KEEPS it (publishes /
// confirms) or DISCARDS it (deletes). We deliberately do NOT add a new
// `WorkEntrySource` enum value or a new status field — trust rides on fields the
// create path already owns.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { WorkEntrySource } from "@/types/domain";

/**
 * Trust tiers:
 *  - "keep"  → auto-kept; the entry's intended visibility is honoured (kept
 *              visible per the builder's existing privacy default).
 *  - "draft" → arrives as a review draft: forced private + `agentDrafted`, the
 *              owner keeps or discards.
 */
export type WriteTrust = "keep" | "draft";

/**
 * The source → trust table. ANY source not listed here defaults to "draft"
 * (fail-closed: an unknown / future noisy net should never silently auto-keep).
 *
 * Current sources (the only `WorkEntrySource` values that exist today):
 *   github_commit  → keep   (own connected GitHub; self-evidencing)
 *   github_release → keep   (own connected GitHub; self-evidencing)
 *   agent          → keep   (the builder's OWN agent writing their record)
 *   cli            → keep   (the builder's OWN terminal via their token)
 *   mcp            → keep   (the builder's OWN AI co-pilot via their token)
 *   manual         → keep   (the builder typed it themselves — fully trusted)
 *
 * Future noisy nets (NOT built here; other agents add them and they inherit
 * "draft" automatically by being absent, but we name the intended ones so the
 * next agent's wiring is unambiguous):
 *   "calendar"  → draft  (highest noise; agent-classified, owner confirms)
 *   "rss"       → draft  (broad, lower-signal feed)
 *   "webhook"   → draft  (universal inbound aggregator; untrusted by default)
 *
 * NOTE: those future values are NOT yet in `WorkEntrySource`. When a later
 * agent adds them to the shared enum, they must also add the row here — until
 * then the default-draft fallback covers them.
 */
const SOURCE_TRUST: Record<WorkEntrySource, WriteTrust> = {
  github_commit: "keep",
  github_release: "keep",
  github_pr: "keep", // own connected GitHub; self-evidencing
  github_issue: "keep", // own connected GitHub; self-evidencing
  agent: "keep",
  cli: "keep",
  mcp: "keep",
  manual: "keep",
  linear: "keep", // the builder's own connected Linear; clean, high-signal
  rss: "draft", // broad, lower-signal feed — owner confirms
  webhook: "draft", // universal inbound aggregator; untrusted by default
  calendar: "draft", // highest noise; agent-classified, owner confirms
};

/** Sources written BY the builder's own agent/integration (presence + provenance). */
const AGENT_SOURCED: ReadonlySet<WorkEntrySource> = new Set([
  "agent",
  "mcp",
  "cli",
]);

/**
 * Resolve the trust tier for a source. Unknown / future sources fail closed to
 * "draft" so a new noisy net can never auto-keep before it's been considered.
 */
export function trustForSource(source: WorkEntrySource): WriteTrust {
  return SOURCE_TRUST[source] ?? "draft";
}

/** True when the write came from the builder's own agent / co-pilot / terminal. */
export function isAgentSourced(
  source: WorkEntrySource,
  agentDrafted?: boolean,
): boolean {
  return AGENT_SOURCED.has(source) || agentDrafted === true;
}

export interface AppliedTrust {
  /** The visibility the entry should actually be stored with. */
  visibility: "public" | "private";
  /** Whether to flag the entry as an agent-drafted review draft. */
  agentDrafted: boolean;
  trust: WriteTrust;
}

/**
 * Apply the policy to a single write. `requestedVisibility` is what the caller
 * asked for (e.g. the MCP body's `visibility`). A "keep" source honours it; a
 * "draft" source is forced private + flagged for review regardless of request.
 */
export function applyWriteTrust(
  source: WorkEntrySource,
  requestedVisibility: "public" | "private" | undefined,
  requestedAgentDrafted?: boolean,
): AppliedTrust {
  const trust = trustForSource(source);
  if (trust === "draft") {
    return { visibility: "private", agentDrafted: true, trust };
  }
  return {
    visibility: requestedVisibility ?? "private",
    agentDrafted: requestedAgentDrafted ?? false,
    trust,
  };
}
