import { NextResponse } from "next/server";

import {
  regenerateDiscoveryOrgApiKey,
  verifyDiscoveryOrgRequest,
} from "@/services/discoveryOrgService";
import { logger } from "@/utils/logger";

export async function POST(request: Request) {
  const identity = await verifyDiscoveryOrgRequest(request);
  if (!identity) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await regenerateDiscoveryOrgApiKey(identity.orgId);
    return NextResponse.json(result);
  } catch (err) {
    logger.error("Error regenerating discovery org API key:", err);
    return NextResponse.json(
      { error: "Failed to regenerate API key" },
      { status: 500 },
    );
  }
}
