import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { checkBuilderHandleAvailability } from "@/services/builderIdentityService";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const limited = await enforce(
    "api.handle-check-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }

  const url = new URL(request.url);
  const handle = url.searchParams.get("handle") ?? "";

  if (!handle) {
    return NextResponse.json(
      { available: false, error: "Handle is required" },
      { status: 400 },
    );
  }

  try {
    const result = await checkBuilderHandleAvailability(handle);
    return NextResponse.json({
      available: result.available,
      ...("error" in result && result.error ? { error: result.error } : {}),
    });
  } catch (err) {
    logger.error("Error checking handle:", err);
    return NextResponse.json(
      { available: false, error: "Failed to check handle availability" },
      { status: 500 },
    );
  }
}
