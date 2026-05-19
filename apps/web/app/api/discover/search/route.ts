import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { recordDiscoveryEvent } from "@/services/discoveryAnalyticsService";
import { sendDiscoverySearchImpressionEmail } from "@/services/discoveryNotificationService";
import {
  incrementDiscoveryOrgUsage,
  verifyDiscoveryOrgRequest,
} from "@/services/discoveryOrgService";
import {
  searchBuildersForDiscovery,
  type DiscoveryProjectStage,
} from "@/services/discoverySearchService";
import { adminDb } from "@/services/firebaseAdmin";
import type { DiscoveryOrgType } from "@/types/accelerator";
import { logger } from "@/utils/logger";

const ORG_TYPES = [
  "recruiter",
  "accelerator",
  "investor",
  "grant",
  "mentor",
] as const satisfies readonly DiscoveryOrgType[];

const PROJECT_STAGES = [
  "idea",
  "building",
  "launched",
  "scaling",
] as const satisfies readonly DiscoveryProjectStage[];

export async function POST(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const body = (await request.json()) as {
      query?: unknown;
      orgType?: unknown;
      skills?: unknown;
      graduationYear?: unknown;
      location?: unknown;
      school?: unknown;
      projectStage?: unknown;
      evidenceTypes?: unknown;
      minVouches?: unknown;
      minProjects?: unknown;
      limit?: unknown;
      offset?: unknown;
    };
    const orgType =
      typeof body.orgType === "string" &&
      ORG_TYPES.includes(body.orgType as DiscoveryOrgType)
        ? (body.orgType as DiscoveryOrgType)
        : "recruiter";

    const identity = await verifyDiscoveryOrgRequest(request);
    const results = await searchBuildersForDiscovery({
      query: typeof body.query === "string" ? body.query : undefined,
      orgType:
        identity?.org.type === "other"
          ? orgType
          : (identity?.org.type ?? orgType),
      skills: Array.isArray(body.skills)
        ? body.skills.filter(
            (value): value is string => typeof value === "string",
          )
        : undefined,
      graduationYear:
        typeof body.graduationYear === "number"
          ? body.graduationYear
          : undefined,
      location: typeof body.location === "string" ? body.location : undefined,
      school: typeof body.school === "string" ? body.school : undefined,
      projectStage: Array.isArray(body.projectStage)
        ? body.projectStage.filter(
            (value): value is DiscoveryProjectStage =>
              typeof value === "string" &&
              PROJECT_STAGES.includes(value as DiscoveryProjectStage),
          )
        : undefined,
      evidenceTypes: Array.isArray(body.evidenceTypes)
        ? body.evidenceTypes.filter(
            (value): value is string => typeof value === "string",
          )
        : undefined,
      minVouches:
        typeof body.minVouches === "number" ? body.minVouches : undefined,
      minProjects:
        typeof body.minProjects === "number" ? body.minProjects : undefined,
      limit: typeof body.limit === "number" ? body.limit : undefined,
      offset: typeof body.offset === "number" ? body.offset : undefined,
    });

    if (identity) {
      await recordDiscoverySearch({
        orgId: identity.orgId,
        orgName: identity.org.name,
        orgType: identity.org.type,
        query: typeof body.query === "string" ? body.query : "",
        parsedFilters: { ...results.parsedFilters },
        resultCount: results.total,
        builderIds: results.builders.map((builder) => builder.id),
      });
    }

    return NextResponse.json(results);
  } catch (err) {
    logger.error("Error searching discovery index:", err);
    return NextResponse.json(
      { error: "Failed to search builders" },
      { status: 500 },
    );
  }
}

async function recordDiscoverySearch({
  orgId,
  orgName,
  orgType,
  query,
  parsedFilters,
  resultCount,
  builderIds,
}: {
  orgId: string;
  orgName: string;
  orgType: string;
  query: string;
  parsedFilters: Record<string, unknown>;
  resultCount: number;
  builderIds: string[];
}) {
  const searchRef = adminDb.collection("searchQueries").doc();
  const batch = adminDb.batch();
  batch.set(searchRef, {
    orgId,
    query,
    parsedFilters,
    resultCount,
    saved: false,
    createdAt: FieldValue.serverTimestamp(),
  });

  builderIds.slice(0, 50).forEach((builderId) => {
    const impressionRef = adminDb.collection("searchImpressions").doc();
    batch.set(impressionRef, {
      builderId,
      orgId,
      orgName,
      orgType,
      queryId: searchRef.id,
      query,
      profileViewed: false,
      contactRequested: false,
      createdAt: FieldValue.serverTimestamp(),
    });
  });

  await batch.commit();
  await incrementDiscoveryOrgUsage(orgId);
  await recordDiscoveryEvent("discovery_search", {
    orgId,
    orgName,
    orgType,
    resultCount,
    impressionCount: builderIds.length,
  });
  await Promise.allSettled(
    builderIds.slice(0, 5).map((builderId) =>
      sendDiscoverySearchImpressionEmail({
        builderId,
        orgName,
        orgType,
        query,
      }),
    ),
  );
}
