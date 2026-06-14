import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import {
  enqueueProposal,
  proposeDiscoveredOpportunity,
  type DiscoveryCandidate,
} from "@/services/opportunityProposalService";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/opportunity-discovery — the very-future auto-fill intake.
 *
 * Agent discovery (Exa Websets / deep-research on a cron, run off-platform)
 * hands a batch of WNY-relevant candidate opportunities here. Each candidate is
 * pushed through the HARD mechanical gate before it can become even a PENDING
 * proposal: its `sourceUrl` must return HTTP 200 AND the page text must contain
 * the verbatim-quoted deadline. A candidate that fails the gate is dropped and
 * logged — it never reaches the queue, never surfaces. A candidate that passes
 * becomes a PENDING proposal a human must still confirm. Agent proposes, human
 * disposes.
 *
 * Tail-only by construction: `proposeDiscoveredOpportunity` builds every listing
 * as `geography: "national"`. The hyper-local Buffalo core is NEVER grown here.
 *
 * Body: { candidates: DiscoveryCandidate[] }
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { candidates?: DiscoveryCandidate[] };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const candidates = Array.isArray(body.candidates) ? body.candidates : [];
  if (candidates.length === 0) {
    return NextResponse.json({ ok: true, proposed: 0, gated: 0 });
  }

  const now = new Date();
  let proposed = 0;
  const gatedReasons: Record<string, number> = {};

  for (const candidate of candidates) {
    try {
      const { proposal, gate } = await proposeDiscoveredOpportunity(
        candidate,
        now,
      );
      if (proposal) {
        await enqueueProposal(proposal);
        proposed++;
      } else {
        const key = gate.reason || "unknown";
        gatedReasons[key] = (gatedReasons[key] ?? 0) + 1;
      }
    } catch (err) {
      logger.warn("opportunity-discovery: candidate failed", {
        slug: candidate.slug,
        err: err instanceof Error ? err.message : String(err),
      });
      gatedReasons["error"] = (gatedReasons["error"] ?? 0) + 1;
    }
  }

  const gated = candidates.length - proposed;
  if (gated > 0) {
    // Log any silently-capped/rejected candidates (Hard Rule: log silent caps).
    logger.warn("opportunity-discovery: candidates gated out", {
      gated,
      reasons: gatedReasons,
    });
  }

  return NextResponse.json({
    ok: true,
    proposed,
    gated,
    reasons: gatedReasons,
  });
}
