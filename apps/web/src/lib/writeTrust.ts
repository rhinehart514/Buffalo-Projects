// Imported or unrecognized sources require owner review: force private visibility
// and mark them agent-drafted. Trusted sources still default to private.

import type { WorkEntrySource } from "@buffalo/schema";

/**
 * Trust tiers:
 *  - "keep"  → auto-kept; the entry's intended visibility is honoured (kept
 *              visible per the builder's existing privacy default).
 *  - "draft" → arrives as a review draft: forced private + `agentDrafted`, the
 *              owner keeps or discards.
 */
export type WriteTrust = "keep" | "draft";

/** Explicitly reviewed source trust; unrecognized sources default to draft. */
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
  rss: "draft", // legacy imported feed record — owner confirms
  webhook: "draft", // universal inbound aggregator; untrusted by default
  calendar: "draft", // legacy imported record — owner confirms
};

/**
 * Resolve the trust tier for a source. Unknown / future sources fail closed to
 * "draft" so a new noisy net can never auto-keep before it's been considered.
 */
export function trustForSource(source: WorkEntrySource): WriteTrust {
  return SOURCE_TRUST[source] ?? "draft";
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
