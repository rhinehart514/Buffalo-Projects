import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getDiscoveryBuilderProfileByHandle } from "@/services/discoverySearchService";
import type { DiscoveryOrgType } from "@/types/accelerator";
import { logger } from "@/utils/logger";

const ORG_TYPES = [
  "recruiter",
  "accelerator",
  "investor",
  "grant",
  "mentor",
] as const satisfies readonly DiscoveryOrgType[];

interface Params {
  params: Promise<{ handle: string }>;
}

export async function GET(request: Request, { params }: Params) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const { handle } = await params;
    const url = new URL(request.url);
    const rawOrgType = url.searchParams.get("orgType");
    const orgType =
      rawOrgType && ORG_TYPES.includes(rawOrgType as DiscoveryOrgType)
        ? (rawOrgType as DiscoveryOrgType)
        : "recruiter";

    const builder = await getDiscoveryBuilderProfileByHandle(handle, orgType);
    if (!builder) {
      return NextResponse.json({ error: "Builder not found" }, { status: 404 });
    }

    return NextResponse.json({ builder });
  } catch (err) {
    logger.error("Error fetching discovery builder profile:", err);
    return NextResponse.json(
      { error: "Failed to fetch builder" },
      { status: 500 },
    );
  }
}
