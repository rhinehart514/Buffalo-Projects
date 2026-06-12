import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import {
  deriveBuilderContext,
  eventMatchContext,
  matchTargetsFromSource,
  type Match,
  type MatchContext,
} from "@/lib/targets";
import { getBuilder, getBuilderProjects } from "@/services/domainService";
import { logger } from "@/utils/logger";

const MAX_LIMIT = 50;

function parseLimit(raw: string | null): number | undefined {
  if (!raw) {
    return undefined;
  }
  const n = Number.parseInt(raw, 10);
  if (Number.isNaN(n) || n < 0) {
    return undefined;
  }
  return Math.min(n, MAX_LIMIT);
}

/**
 * Read-only target routing for the hub routing inbox. When authed (session or
 * API key) we derive the match context from the builder's own record;
 * otherwise we accept an `eventId` (match for that room) or explicit
 * `tags`/`stage`/`geography` query params.
 *
 * Response is ALWAYS `{ matches: Match[] }` — best fit first. Each `Match`
 * carries the opportunity plus a "why you" fit breakdown (reasons / met /
 * unmet) the inbox renders per card. Supply comes from the pluggable
 * `OpportunitySource` (curated corpus today, live ingestion later).
 *
 * The current Date is constructed HERE at request time and threaded into the
 * matcher so temporal buckets ('past'/'upcoming'/'rolling') never read a stale
 * module-load clock.
 *
 * Resilience: a sparse builder, a missing Firestore index, or an unavailable
 * supply source must degrade to a partial/empty `matches` array — never a 500.
 */
export async function GET(request: Request) {
  const now = new Date();
  const url = new URL(request.url);
  const limit = parseLimit(url.searchParams.get("limit"));

  try {
    const decoded =
      (await verifyAuth(request)) ?? (await verifyApiKey(request));

    if (decoded) {
      // A missing builder profile is an empty inbox, not an error: the routing
      // surface should render its empty state rather than 404.
      const builder = await getBuilder(decoded.uid).catch(() => null);
      if (!builder) {
        return NextResponse.json({ matches: [] as Match[] });
      }
      // A missing co-ownership index (collectionGroup projects / coOwnerIds)
      // must degrade to "no co-owned projects", not a 500 that takes down the
      // whole routing surface. Same posture as the JSON twin.
      const projects = await getBuilderProjects(decoded.uid).catch(() => []);
      const ctx = deriveBuilderContext(builder, projects);
      const matches = await matchTargetsFromSource(ctx, { now, limit });
      return NextResponse.json({ matches });
    }

    // Unauthenticated: match for a named event, or by explicit params.
    const eventId = url.searchParams.get("eventId");
    if (eventId) {
      const eventCtx = eventMatchContext(eventId);
      const matches = eventCtx
        ? await matchTargetsFromSource(eventCtx, { now, limit })
        : [];
      return NextResponse.json({ matches });
    }

    const tagsParam = url.searchParams.get("tags");
    const ctx: MatchContext = {
      ...(tagsParam
        ? {
            tags: tagsParam
              .split(",")
              .map((t) => t.trim())
              .filter((t) => t.length > 0),
          }
        : {}),
      ...(url.searchParams.get("stage")
        ? { stage: url.searchParams.get("stage")! }
        : {}),
      ...(url.searchParams.get("geography")
        ? { geography: url.searchParams.get("geography")! }
        : {}),
    };
    const matches = await matchTargetsFromSource(ctx, { now, limit });
    return NextResponse.json({ matches });
  } catch (err) {
    logger.error("Error matching targets:", err);
    return NextResponse.json(
      { error: "Failed to match targets" },
      { status: 500 },
    );
  }
}
