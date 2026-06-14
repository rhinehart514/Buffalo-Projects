import { NextResponse } from "next/server";

import { CuratedOpportunitySource } from "@/data/buffalo-opportunities";
import {
  enqueueProposal,
  proposeStatusFromChange,
} from "@/services/opportunityProposalService";
import { readConfirmedTail } from "@/services/opportunitySupplyService";
import { logger } from "@/utils/logger";

/**
 * POST /api/webhook/opportunity-change
 *
 * The change-detect intake. A self-hosted changedetection.io instance watches
 * one URL per opportunity `sourceUrl`; when a watched page changes, it POSTs
 * here. We then run a quote-required, flat-JSON LLM extraction over the current
 * page text that PROPOSES (never applies) an open→closed flip into the human
 * review queue. A human confirms via the admin one-click queue; an LLM NEVER
 * flips a status on its own.
 *
 * Auth: a shared `CHANGEDETECTION_WEBHOOK_SECRET` Bearer token (the watcher is
 * self-hosted, so this is a static secret, not a signed header).
 *
 * Body (what the watcher sends — configure its notification template to POST):
 *   {
 *     "secret": "<shared secret>",        // alternative to Bearer header
 *     "opportunityId"?: string,            // match by id, OR
 *     "sourceUrl"?: string,                // match by watched URL
 *     "pageText": string                   // current text of the watched page
 *   }
 */
export async function POST(request: Request) {
  const expected = process.env["CHANGEDETECTION_WEBHOOK_SECRET"];
  if (!expected) {
    // Fail closed: with no secret configured, the endpoint is inert.
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  let body: {
    secret?: string;
    opportunityId?: string;
    sourceUrl?: string;
    pageText?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const authHeader = request.headers.get("authorization");
  const bearerOk = authHeader === `Bearer ${expected}`;
  const bodyOk = body.secret === expected;
  if (!bearerOk && !bodyOk) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const pageText = typeof body.pageText === "string" ? body.pageText : "";
  if (!pageText.trim()) {
    return NextResponse.json(
      { error: "`pageText` (the current watched-page text) is required." },
      { status: 400 },
    );
  }

  // Resolve which opportunity changed. Match the curated core (the only listings
  // a human watches for closure); a confirmed-tail listing can also be watched.
  const [curated, tail] = await Promise.all([
    CuratedOpportunitySource.getOpportunities(),
    readConfirmedTail(),
  ]);
  const all = [...curated, ...tail];
  const opportunity = all.find(
    (o) =>
      (body.opportunityId && o.id === body.opportunityId) ||
      (body.sourceUrl && o.sourceUrl === body.sourceUrl),
  );
  if (!opportunity) {
    return NextResponse.json(
      { error: "No opportunity matches that id/sourceUrl." },
      { status: 404 },
    );
  }

  try {
    const proposal = await proposeStatusFromChange({ opportunity, pageText });
    if (!proposal) {
      // The page change didn't read as a trustworthy closure — nothing to
      // propose. (Either still open, or the model's quote wasn't grounded.)
      return NextResponse.json({ ok: true, proposed: false });
    }
    await enqueueProposal(proposal);
    return NextResponse.json({
      ok: true,
      proposed: true,
      proposalId: proposal.id,
    });
  } catch (err) {
    logger.error("opportunity-change webhook failed", err);
    return NextResponse.json(
      { error: "Could not process change" },
      { status: 500 },
    );
  }
}
