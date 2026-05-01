import { NextResponse } from "next/server";

import { verifyAuth } from "@/lib/auth";
import { getBuilder } from "@/services/acceleratorService";
import { getRecentViewAggregations } from "@/services/profileViewService";

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const builder = await getBuilder(decoded.uid);
  if (!builder) {
    return NextResponse.json({ error: "Builder not found" }, { status: 404 });
  }

  // Get last 14 days of view aggregations for trend comparison
  const aggregations = await getRecentViewAggregations(decoded.uid, 14);

  // Calculate this week vs last week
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

  // Calculate trend (percentage change)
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
  });
}
