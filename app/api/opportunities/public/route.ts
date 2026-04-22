import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import {
  getOrganization,
  listOpportunities,
} from "@/services/acceleratorService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const opportunities = await listOpportunities(true);

    // Batch-fetch linked orgs to enrich with logo/website
    const orgIds = [
      ...new Set(
        opportunities.map((o) => o.orgId).filter((id): id is string => !!id),
      ),
    ];
    const orgMap = new Map<
      string,
      { logoUrl?: string; slug?: string; websiteUrl?: string }
    >();
    await Promise.all(
      orgIds.map(async (id) => {
        const org = await getOrganization(id);
        if (org) {
          orgMap.set(id, {
            logoUrl: org.logoUrl,
            slug: org.slug,
            websiteUrl: org.websiteUrl,
          });
        }
      }),
    );

    const enriched = opportunities.map((opp) => {
      const org = opp.orgId ? orgMap.get(opp.orgId) : undefined;
      return {
        ...opp,
        ...(org?.logoUrl ? { orgLogoUrl: org.logoUrl } : {}),
        ...(org?.slug ? { orgSlug: org.slug } : {}),
        ...(org?.websiteUrl ? { orgWebsiteUrl: org.websiteUrl } : {}),
      };
    });

    return NextResponse.json({ opportunities: enriched });
  } catch (err) {
    logger.error("Error fetching public opportunities:", err);
    const message =
      process.env.NODE_ENV === "development" && err instanceof Error
        ? err.message
        : "Failed to fetch opportunities";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
