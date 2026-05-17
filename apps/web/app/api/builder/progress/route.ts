import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforceApiRateLimit } from "@/middleware/rateLimit";
import { getBuilder, getMilestones } from "@/services/acceleratorService";
import { WEEK_CURRICULUM } from "@/types/accelerator";
import type { Week } from "@/types/accelerator";
import { logger } from "@/utils/logger";

export async function GET(request: Request) {
  const rateLimit = await enforceApiRateLimit(request);
  if (!rateLimit.allowed && rateLimit.response) {
    return rateLimit.response;
  }

  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json(
        { error: "Builder profile not found" },
        { status: 404 },
      );
    }

    const milestones = await getMilestones(decoded.uid);
    const completedWeeks = milestones.map((m) => m.week);
    const currentWeek: Week = builder.currentWeek ?? 1;
    const track = builder.track === "operator" ? "operator" : "builder";

    const curriculum: Record<
      number,
      (typeof WEEK_CURRICULUM)[Week][typeof track]
    > = {};
    for (let w = 1; w <= 5; w++) {
      curriculum[w] = WEEK_CURRICULUM[w as Week][track];
    }

    return NextResponse.json({
      currentWeek,
      completedWeeks,
      milestones,
      curriculum,
      currentWeekCurriculum: curriculum[currentWeek],
      status: builder.status ?? "active",
    });
  } catch (err) {
    logger.error("Error fetching builder progress:", err);
    return NextResponse.json(
      { error: "Failed to fetch progress" },
      { status: 500 },
    );
  }
}
