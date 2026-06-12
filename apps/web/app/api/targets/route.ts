import { NextResponse } from "next/server";

import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import {
  deriveBuilderContext,
  matchForEvent,
  matchTargets,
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
 * Read-only target routing. When authed (session or API key) we derive the
 * match context from the builder's own record; otherwise we accept an `eventId`
 * (match for that room) or explicit `tags`/`stage`/`geography` query params.
 *
 * The current Date is constructed HERE at request time and threaded into the
 * matcher so temporal buckets ('past'/'upcoming'/'rolling') never read a stale
 * module-load clock.
 */
export async function GET(request: Request) {
  const now = new Date();
  const url = new URL(request.url);
  const limit = parseLimit(url.searchParams.get("limit"));

  try {
    const decoded =
      (await verifyAuth(request)) ?? (await verifyApiKey(request));

    if (decoded) {
      const builder = await getBuilder(decoded.uid);
      if (!builder) {
        return NextResponse.json(
          { error: "Builder profile not found" },
          { status: 404 },
        );
      }
      const projects = await getBuilderProjects(decoded.uid);
      const ctx = deriveBuilderContext(builder, projects);
      const matches = matchTargets(ctx, { now, limit });
      return NextResponse.json({ matches });
    }

    // Unauthenticated: match for a named event, or by explicit params.
    const eventId = url.searchParams.get("eventId");
    if (eventId) {
      const matches = matchForEvent(eventId, { now, limit });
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
    const matches = matchTargets(ctx, { now, limit });
    return NextResponse.json({ matches });
  } catch (err) {
    logger.error("Error matching targets:", err);
    return NextResponse.json(
      { error: "Failed to match targets" },
      { status: 500 },
    );
  }
}
