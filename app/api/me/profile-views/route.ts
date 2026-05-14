import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { getBuilder } from "@/services/acceleratorService";
import { getRecentViewAggregations } from "@/services/profileViewService";
import { logger } from "@/utils/logger";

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
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return NextResponse.json({ error: "Builder not found" }, { status: 404 });
    }

    const aggregations = await getRecentViewAggregations(decoded.uid, 14);
    const now = new Date();
    const oneWeekAgo = new Date(now);
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
    const twoWeeksAgo = new Date(now);
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

    const oneWeekAgoStr = oneWeekAgo.toISOString().split("T")[0]!;
    const twoWeeksAgoStr = twoWeeksAgo.toISOString().split("T")[0]!;

    let thisWeekViews = 0;
    let lastWeekViews = 0;

    for (const agg of aggregations) {
      if (agg.date >= oneWeekAgoStr) {
        thisWeekViews += agg.viewCount;
      } else if (agg.date >= twoWeeksAgoStr) {
        lastWeekViews += agg.viewCount;
      }
    }

    let trend: "up" | "down" | "neutral" = "neutral";
    let trendPercent = 0;

    if (lastWeekViews > 0) {
      trendPercent = Math.round(
        ((thisWeekViews - lastWeekViews) / lastWeekViews) * 100,
      );
      trend = trendPercent > 0 ? "up" : trendPercent < 0 ? "down" : "neutral";
    } else if (thisWeekViews > 0) {
      trend = "up";
      trendPercent = 100;
    }

    return NextResponse.json({
      thisWeekViews,
      lastWeekViews,
      trend,
      trendPercent: Math.abs(trendPercent),
      thisWeek: thisWeekViews,
      lastWeek: lastWeekViews,
      trendDirection:
        trend === "up" ? "up" : trend === "down" ? "down" : "flat",
    });
  } catch (err) {
    logger.error("Error fetching profile views:", err);
    return NextResponse.json(
      { error: "Failed to fetch profile views" },
      { status: 500 },
    );
  }
}
