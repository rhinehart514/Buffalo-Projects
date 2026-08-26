import { NextResponse } from "next/server";
import { z } from "zod";

import { verifyAuth } from "@/lib/auth";
import { enforce } from "@/lib/rateLimit";
import { getBuilder } from "@/services/domainService";
import { getRecentViewAggregations } from "@/services/profileViewService";
import { logger } from "@/utils/logger";

const ViewAggregation = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  viewCount: z.number().finite().nonnegative(),
});
type ProfileViewsResponse =
  | {
      thisWeekViews: number;
      lastWeekViews: number;
      trend: "up" | "down" | "neutral";
      trendPercent: number;
      thisWeek: number;
      lastWeek: number;
      trendDirection: "up" | "down" | "flat";
    }
  | { error: string };

function privateJson(body: ProfileViewsResponse, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  const rl = await enforce("api.read", decoded.uid);
  if (rl) {
    return rl;
  }

  try {
    const builder = await getBuilder(decoded.uid);
    if (!builder) {
      return privateJson({ error: "Builder not found" }, 404);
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

    for (const rawAggregation of aggregations) {
      const parsedAggregation = ViewAggregation.safeParse(rawAggregation);
      if (!parsedAggregation.success) {
        continue;
      }
      const agg = parsedAggregation.data;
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

    return privateJson({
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
    return privateJson({ error: "Failed to fetch profile views" }, 500);
  }
}
