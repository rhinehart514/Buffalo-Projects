import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { getRecentViewAggregations } from "@/services/profileViewService";
import { logger } from "@/utils/logger";

/**
 * GET /api/me/profile-views
 * Get profile view stats for the current user (weekly view counts + trend).
 */
export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    // Get last 14 days of view aggregations
    const aggregations = await getRecentViewAggregations(decoded.uid, 14);

    // Calculate this week (last 7 days) vs last week (7-14 days ago)
    const today = new Date();
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const fourteenDaysAgo = new Date(today);
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

    let thisWeekViews = 0;
    let lastWeekViews = 0;

    for (const agg of aggregations) {
      const aggDate = new Date(agg.date);
      if (aggDate >= sevenDaysAgo) {
        thisWeekViews += agg.viewCount;
      } else if (aggDate >= fourteenDaysAgo) {
        lastWeekViews += agg.viewCount;
      }
    }

    // Calculate trend percentage
    let trendPercent = 0;
    if (lastWeekViews > 0) {
      trendPercent = Math.round(
        ((thisWeekViews - lastWeekViews) / lastWeekViews) * 100
      );
    } else if (thisWeekViews > 0) {
      trendPercent = 100; // All new views this week
    }

    return NextResponse.json({
      thisWeek: thisWeekViews,
      lastWeek: lastWeekViews,
      trendPercent,
      trendDirection:
        trendPercent > 0 ? "up" : trendPercent < 0 ? "down" : "flat",
    });
  } catch (err) {
    logger.error("Error fetching profile views:", err);
    return NextResponse.json(
      { error: "Failed to fetch profile views" },
      { status: 500 }
    );
  }
}
