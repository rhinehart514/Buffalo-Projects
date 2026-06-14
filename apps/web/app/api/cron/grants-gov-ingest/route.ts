import { NextResponse } from "next/server";

import { isAuthorizedCron } from "@/lib/cronAuth";
import { fetchGrantsGovOpportunities } from "@/services/grantsGovService";
import { writeCachedGrantsGov } from "@/services/opportunitySupplyService";
import { logger } from "@/utils/logger";

/**
 * POST /api/cron/grants-gov-ingest — daily.
 *
 * Pulls the federal/SBIR tail from the free, no-auth Grants.gov `search2` API,
 * normalizes each hit into the `Opportunity` shape (geography "national", status
 * derived from oppStatus, deadline from closeDate, lastVerified = today), and
 * caches the result to Firestore. The composed supply source merges this cache
 * with the hand-seeded curated corpus at read time.
 *
 * Resilient: a fetch failure yields [] and we DON'T overwrite the existing
 * cache with nothing — a transient outage never empties the federal tail.
 */
export async function POST(request: Request) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = new Date();
  const opportunities = await fetchGrantsGovOpportunities({}, now);

  if (opportunities.length === 0) {
    // Nothing usable came back (outage, empty, or all-dropped). Leave the
    // existing cache intact rather than blanking the tail.
    logger.warn(
      "grants-gov-ingest: no opportunities returned; cache untouched",
    );
    return NextResponse.json({ ok: true, ingested: 0, cacheUpdated: false });
  }

  await writeCachedGrantsGov(opportunities);

  return NextResponse.json({
    ok: true,
    ingested: opportunities.length,
    cacheUpdated: true,
    asOf: now.toISOString().slice(0, 10),
  });
}

export const GET = POST;
