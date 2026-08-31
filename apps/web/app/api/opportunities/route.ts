import { NextResponse } from "next/server";

import { CuratedOpportunitySource } from "@/data/buffalo-opportunities";
import { verifyApiKey } from "@/lib/apiKeyAuth";
import { verifyAuth } from "@/lib/auth";
import {
  buildAgentMatchPacket,
  deriveAgentRecordSignal,
  deriveBuilderContext,
  eventMatchContext,
  matchTargetsFromSource,
  validateAgentAssessments,
  type AgentMatchAssessment,
  type AgentRecordWork,
  type Match,
  type MatchContext,
} from "@/lib/targets";
import { getBuilder, getBuilderProjects } from "@/services/domainService";
import { getWorkEntries } from "@/services/workEntryService";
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
 * Contained Opportunity compatibility query for published adapters and bounded
 * source-specific matching experiments.
 * (Canonical path: `/api/opportunities`. The old `/api/targets` is a thin alias
 * that re-exports these handlers for one release.)
 *
 * Two views, selected by `?view=`:
 *   - DEFAULT (`view` absent/anything else) → the deterministic matcher. The
 *     deterministic keyword matcher derives a context from the builder's record
 *     (or `eventId` / explicit `tags`/`stage`/`geography`) and returns
 *     `{ matches: Match[] }` — best fit first, each with a "why you" breakdown.
 *     This is what renders before a builder connects their own agent.
 *   - `view=agent` (authed only) → the rich reasoning PACKET for the builder's
 *     own external agent to reason over: their record signal (tags, stage,
 *     recent shipped work) + the currently actionable curated corpus with
 *     freshness + why-axes. The agent — not our scorer — is the primary
 *     matcher; this hands it the signal.
 *
 * Supply is the committed, source-attributed curated corpus. There is no live
 * ingestion pipeline. The current Date is constructed HERE at request time so
 * temporal buckets never read a stale module-load clock.
 *
 * Resilience: a sparse builder or a missing Firestore index must degrade to a
 * partial/empty result — never a 500.
 */
export async function GET(request: Request) {
  const now = new Date();
  const url = new URL(request.url);
  const limit = parseLimit(url.searchParams.get("limit"));
  const view = url.searchParams.get("view");

  try {
    const decoded =
      (await verifyAuth(request)) ?? (await verifyApiKey(request));

    if (decoded) {
      // A missing builder profile is an empty result, not an error.
      const builder = await getBuilder(decoded.uid).catch(() => null);
      if (!builder) {
        return view === "agent"
          ? NextResponse.json(
              await buildAgentMatchPacket(
                {
                  tags: [],
                  stage: "any",
                  geography: "wny-local",
                  projectCount: 0,
                  recentWork: [],
                },
                { now, limit, source: CuratedOpportunitySource },
              ),
            )
          : NextResponse.json({ matches: [] as Match[] });
      }
      // A missing co-ownership index (collectionGroup projects / coOwnerIds)
      // must degrade to "no co-owned projects", not a 500 that takes down the
      // whole routing surface. Same posture as the JSON twin.
      const projects = await getBuilderProjects(decoded.uid).catch(() => []);

      // view=agent: hand the builder's own agent the rich reasoning packet so
      // IT can be the primary matcher ($0 — it reasons on the user's inference).
      if (view === "agent") {
        const workEntries = await getWorkEntries(decoded.uid, {
          limit: 15,
        }).catch(() => []);
        const recentWork: AgentRecordWork[] = workEntries.map((entry) => {
          const sourceUrl =
            entry.githubData?.repoUrl ?? entry.evidenceLinks?.[0];
          return {
            title: entry.title,
            ...(entry.annotation ? { note: entry.annotation } : {}),
            ...(sourceUrl ? { sourceUrl } : {}),
          };
        });
        const record = deriveAgentRecordSignal(builder, projects, recentWork);
        const packet = await buildAgentMatchPacket(record, {
          now,
          limit,
          source: CuratedOpportunitySource,
        });
        return NextResponse.json(packet);
      }

      const ctx = deriveBuilderContext(builder, projects);
      const matches = await matchTargetsFromSource(ctx, {
        now,
        limit,
        source: CuratedOpportunitySource,
      });
      return NextResponse.json({ matches });
    }

    // Unauthenticated: match for a named event, or by explicit params.
    const eventId = url.searchParams.get("eventId");
    if (eventId) {
      const eventCtx = eventMatchContext(eventId);
      const matches = eventCtx
        ? await matchTargetsFromSource(eventCtx, {
            now,
            limit,
            source: CuratedOpportunitySource,
          })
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
    const matches = await matchTargetsFromSource(ctx, {
      now,
      limit,
      source: CuratedOpportunitySource,
    });
    return NextResponse.json({ matches });
  } catch (err) {
    logger.error("Error matching targets:", err);
    return NextResponse.json(
      { error: "Failed to match targets" },
      { status: 500 },
    );
  }
}

interface AgentAssessmentBody {
  assessments?: unknown;
}

function parseAssessments(raw: unknown): AgentMatchAssessment[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  return raw
    .map((item): AgentMatchAssessment | null => {
      if (!item || typeof item !== "object") {
        return null;
      }
      const obj = item as Record<string, unknown>;
      const opportunityId =
        typeof obj["opportunityId"] === "string" ? obj["opportunityId"] : "";
      if (!opportunityId.trim()) {
        return null;
      }
      const why = Array.isArray(obj["why"])
        ? obj["why"].filter((v): v is string => typeof v === "string")
        : [];
      const fit =
        obj["fit"] === "strong" ||
        obj["fit"] === "partial" ||
        obj["fit"] === "stretch"
          ? obj["fit"]
          : undefined;
      return {
        opportunityId,
        why,
        ...(fit ? { fit } : {}),
        ...(typeof obj["caveat"] === "string" ? { caveat: obj["caveat"] } : {}),
      };
    })
    .filter((a): a is AgentMatchAssessment => a !== null);
}

/**
 * Agent-as-matcher WRITE-BACK (stateless, idempotent, $0). The builder's own
 * external agent reasons over the rich packet (`GET ?view=agent`) and POSTs its
 * reasoned matches here as `{ assessments: AgentMatchAssessment[] }`.
 *
 * We do NOT persist anything (no new stored shape): we VALIDATE each assessment
 * against the verified-open corpus — a fabricated or closed `opportunityId` is
 * rejected, never surfaced — and normalize the survivors into agent-sourced
 * `Match` records returned directly to that caller. Same input + same corpus →
 * same output. Auth is required so an anonymous caller cannot validate
 * assessments against someone else's record.
 */
export async function POST(request: Request) {
  const now = new Date();

  try {
    const decoded =
      (await verifyAuth(request)) ?? (await verifyApiKey(request));
    if (!decoded) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: AgentAssessmentBody | null;
    try {
      body = (await request.json()) as AgentAssessmentBody;
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }
    const assessments = parseAssessments(body?.assessments);
    if (assessments.length === 0) {
      return NextResponse.json({ matches: [], rejected: [] });
    }

    const result = await validateAgentAssessments(assessments, {
      now,
      source: CuratedOpportunitySource,
    });
    return NextResponse.json(result);
  } catch (err) {
    logger.error("Error validating agent assessments:", err);
    return NextResponse.json(
      { error: "Failed to validate agent matches" },
      { status: 500 },
    );
  }
}
