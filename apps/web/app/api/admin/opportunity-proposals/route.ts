import { NextResponse } from "next/server";

import { verifyAdmin } from "@/lib/adminAuth";
import {
  decideProposal,
  getProposal,
  listProposals,
  type ProposalStatus,
} from "@/services/opportunityProposalService";
import {
  appendConfirmedTail,
  applyConfirmedOverride,
} from "@/services/opportunitySupplyService";
import { logger } from "@/utils/logger";

/**
 * GET /api/admin/opportunity-proposals?status=pending
 *
 * List proposals in the human-confirm review queue (default: pending). Each
 * carries the verbatim `evidenceQuote` a human reads before confirming.
 * Returns: { ok, data: { proposals: [...] } }
 */
export async function GET(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  const { searchParams } = new URL(request.url);
  const statusParam = searchParams.get("status");
  const status: ProposalStatus =
    statusParam === "confirmed" || statusParam === "rejected"
      ? statusParam
      : "pending";

  const proposals = await listProposals(status);
  return NextResponse.json({ ok: true, data: { proposals } });
}

/**
 * POST /api/admin/opportunity-proposals
 *
 * The human one-click. Body: { id: string, decision: "confirm" | "reject" }.
 *
 * - reject → the proposal is dropped (marked rejected); the supply is untouched.
 * - confirm → the proposal is marked confirmed AND its change is applied to the
 *   served supply: a `status-update` writes a confirmed override on the existing
 *   listing; a `new-listing` appends the gated national-tail opportunity.
 *
 * This is the ONLY path that mutates the served supply. No cron, no webhook, no
 * LLM ever applies a change — a human does, here, by clicking.
 */
export async function POST(request: Request) {
  const admin = await verifyAdmin(request);
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized" },
      { status: 403 },
    );
  }

  let body: { id?: string; decision?: "confirm" | "reject" };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON body" },
      { status: 400 },
    );
  }

  if (!body.id || (body.decision !== "confirm" && body.decision !== "reject")) {
    return NextResponse.json(
      {
        ok: false,
        error: "Body must include { id, decision: 'confirm' | 'reject' }",
      },
      { status: 400 },
    );
  }

  try {
    const proposal = await getProposal(body.id);
    if (!proposal) {
      return NextResponse.json(
        { ok: false, error: "Proposal not found" },
        { status: 404 },
      );
    }
    if (proposal.status !== "pending") {
      return NextResponse.json(
        { ok: false, error: "Proposal already decided" },
        { status: 409 },
      );
    }

    // Record the human's disposition FIRST. Only a real pending→decided
    // transition proceeds to apply (decideProposal returns null on a race).
    const decided = await decideProposal(body.id, body.decision, admin.uid);
    if (!decided) {
      return NextResponse.json(
        { ok: false, error: "Proposal already decided" },
        { status: 409 },
      );
    }

    if (body.decision === "confirm") {
      if (proposal.kind === "status-update" && proposal.proposedPatch) {
        await applyConfirmedOverride(
          proposal.opportunityId,
          proposal.proposedPatch,
        );
      } else if (
        proposal.kind === "new-listing" &&
        proposal.proposedOpportunity
      ) {
        await appendConfirmedTail({
          ...proposal.proposedOpportunity,
          // Stamp the verification day to the human-confirm day.
          lastVerified: new Date().toISOString().slice(0, 10),
        });
      }
    }

    return NextResponse.json({
      ok: true,
      data: { id: decided.id, status: decided.status },
    });
  } catch (err) {
    logger.error("Error deciding opportunity proposal:", err);
    return NextResponse.json(
      { ok: false, error: "Failed to decide proposal" },
      { status: 500 },
    );
  }
}
