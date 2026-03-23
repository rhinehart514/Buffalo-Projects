import { NextResponse } from "next/server";

import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { listOpportunities } from "@/services/acceleratorService";

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  try {
    const opportunities = await listOpportunities(true);
    return NextResponse.json({ opportunities });
  } catch (err) {
    console.error("Error fetching public opportunities:", err);
    const message =
      process.env.NODE_ENV === "development" && err instanceof Error
        ? err.message
        : "Failed to fetch opportunities";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
