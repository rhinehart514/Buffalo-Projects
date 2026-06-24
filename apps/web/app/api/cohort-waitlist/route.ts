import { NextResponse } from "next/server";

import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { addCohortWaitlistEntry } from "@/services/cohortWaitlistService";
import { logger } from "@/utils/logger";

// Public, unauthenticated capture for the landing cohort band. Same shape as the
// vouch public route: IP-throttled, server-side admin write, no client SDK.
export async function POST(request: Request) {
  const limited = await enforce(
    "api.cohort-waitlist-public",
    ipIdentifier(request),
  );
  if (limited) {
    return limited;
  }

  try {
    const body = (await request.json()) as {
      email?: string;
      building?: string;
    };

    const email = body.email?.trim();
    if (!email) {
      return NextResponse.json(
        { error: "Enter your email to get on the list." },
        { status: 400 },
      );
    }

    const building = body.building?.trim();
    if (building && building.length > 280) {
      return NextResponse.json(
        { error: "Keep it to a sentence or two (280 characters)." },
        { status: 400 },
      );
    }

    const result = await addCohortWaitlistEntry({
      email,
      ...(building ? { building } : {}),
    });
    if (!result.ok) {
      return NextResponse.json(
        { error: "That email doesn't look right — mind checking it?" },
        { status: 400 },
      );
    }

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (err) {
    logger.error("Error joining cohort waitlist:", err);
    return NextResponse.json(
      { error: "Couldn't save your spot. Try again in a moment." },
      { status: 500 },
    );
  }
}
