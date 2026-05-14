// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// GBP (Google Business Profile) NORMALIZER
// Fetches reviews and performance metrics from the Business Profile API.
// Creates WorkEntry records (source='gbp_review') and updates builder.gbpStats.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { adminDb } from "@/services/firebaseAdmin";
import { createWorkEntriesFromReviews } from "@/services/workEntryService";
import type { GBPReview, GBPStats } from "@/types/accelerator";

export interface GBPApiReview {
  name: string; // "accounts/.../locations/.../reviews/..."
  reviewId: string;
  reviewer: {
    displayName: string;
    profilePhotoUrl?: string;
  };
  starRating: "ONE" | "TWO" | "THREE" | "FOUR" | "FIVE";
  comment?: string;
  createTime: string;
  updateTime: string;
  reviewReply?: {
    comment: string;
    updateTime: string;
  };
}

export interface GBPLocationInfo {
  name: string;
  title: string;
  primaryCategory?: { displayName: string };
  storefrontAddress?: {
    addressLines?: string[];
    locality?: string;
    administrativeArea?: string;
    postalCode?: string;
  };
  phoneNumbers?: { primaryPhone?: string };
  websiteUri?: string;
}

export interface GBPPerformanceMetrics {
  websiteClicks?: number;
  directionRequests?: number;
  callClicks?: number;
  searchImpressions?: number;
  mapsImpressions?: number;
  bookings?: number;
  foodOrders?: number;
}

function starRatingToNumber(
  rating: "ONE" | "TWO" | "THREE" | "FOUR" | "FIVE",
): number {
  const map = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
  return map[rating] ?? 0;
}

/**
 * Fetch reviews from Google Business Profile API.
 */
export async function fetchGBPReviews(
  accessToken: string,
  locationId: string,
): Promise<GBPApiReview[]> {
  const reviews: GBPApiReview[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(
      `https://mybusiness.googleapis.com/v4/${locationId}/reviews`,
    );
    url.searchParams.set("pageSize", "50");
    if (pageToken) {
      url.searchParams.set("pageToken", pageToken);
    }

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      if (res.status === 401 || res.status === 403) {
        throw new Error("GBP_TOKEN_INVALID");
      }
      throw new Error(`GBP API error: ${res.status}`);
    }

    const data = (await res.json()) as {
      reviews?: GBPApiReview[];
      nextPageToken?: string;
    };

    if (data.reviews) {
      reviews.push(...data.reviews);
    }
    pageToken = data.nextPageToken;
  } while (pageToken && reviews.length < 100); // Cap at 100 for initial sync

  return reviews;
}

/**
 * Fetch location info from Google Business Profile API.
 */
export async function fetchGBPLocation(
  accessToken: string,
  locationId: string,
): Promise<GBPLocationInfo | null> {
  const res = await fetch(
    `https://mybusinessbusinessinformation.googleapis.com/v1/${locationId}?readMask=name,title,primaryCategory,storefrontAddress,phoneNumbers,websiteUri`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );

  if (!res.ok) {
    return null;
  }

  return (await res.json()) as GBPLocationInfo;
}

/**
 * Fetch performance metrics from Google Business Profile API.
 * Note: This uses the Business Profile Performance API.
 */
export async function fetchGBPPerformance(
  accessToken: string,
  locationId: string,
): Promise<GBPPerformanceMetrics> {
  // Default empty metrics
  const metrics: GBPPerformanceMetrics = {
    websiteClicks: 0,
    directionRequests: 0,
    callClicks: 0,
    searchImpressions: 0,
    mapsImpressions: 0,
    bookings: 0,
    foodOrders: 0,
  };

  try {
    // Calculate date range (last 30 days)
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);

    const formatDate = (d: Date) => ({
      year: d.getFullYear(),
      month: d.getMonth() + 1,
      day: d.getDate(),
    });

    const res = await fetch(
      `https://businessprofileperformance.googleapis.com/v1/${locationId}:fetchMultiDailyMetricsTimeSeries`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          dailyMetrics: [
            "WEBSITE_CLICKS",
            "CALL_CLICKS",
            "BUSINESS_DIRECTION_REQUESTS",
            "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH",
            "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
            "BUSINESS_IMPRESSIONS_DESKTOP_MAPS",
            "BUSINESS_IMPRESSIONS_MOBILE_MAPS",
            "BUSINESS_BOOKINGS",
            "BUSINESS_FOOD_ORDERS",
          ],
          dailyRange: {
            startDate: formatDate(startDate),
            endDate: formatDate(endDate),
          },
        }),
      },
    );

    if (res.ok) {
      const data = (await res.json()) as {
        multiDailyMetricTimeSeries?: Array<{
          dailyMetricTimeSeries?: {
            dailyMetric?: string;
            timeSeries?: {
              datedValues?: Array<{ value?: number }>;
            };
          };
        }>;
      };

      // Sum up the values for each metric
      for (const series of data.multiDailyMetricTimeSeries ?? []) {
        const metric = series.dailyMetricTimeSeries?.dailyMetric;
        const values = series.dailyMetricTimeSeries?.timeSeries?.datedValues;
        if (!metric || !values) {
          continue;
        }

        const total = values.reduce((sum, v) => sum + (v.value ?? 0), 0);

        switch (metric) {
          case "WEBSITE_CLICKS":
            metrics.websiteClicks = total;
            break;
          case "CALL_CLICKS":
            metrics.callClicks = total;
            break;
          case "BUSINESS_DIRECTION_REQUESTS":
            metrics.directionRequests = total;
            break;
          case "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH":
          case "BUSINESS_IMPRESSIONS_MOBILE_SEARCH":
            metrics.searchImpressions =
              (metrics.searchImpressions ?? 0) + total;
            break;
          case "BUSINESS_IMPRESSIONS_DESKTOP_MAPS":
          case "BUSINESS_IMPRESSIONS_MOBILE_MAPS":
            metrics.mapsImpressions = (metrics.mapsImpressions ?? 0) + total;
            break;
          case "BUSINESS_BOOKINGS":
            metrics.bookings = total;
            break;
          case "BUSINESS_FOOD_ORDERS":
            metrics.foodOrders = total;
            break;
        }
      }
    }
  } catch {
    // Performance API may not be available for all accounts
  }

  return metrics;
}

/**
 * Normalize GBP data: fetch reviews/metrics, create work entries, update stats.
 */
export async function normalizeGBP(
  builderId: string,
  accessToken: string,
  locationId: string,
): Promise<{
  reviewsCreated: number;
  statsUpdated: boolean;
}> {
  // Fetch location info
  const location = await fetchGBPLocation(accessToken, locationId);

  // Fetch reviews
  const apiReviews = await fetchGBPReviews(accessToken, locationId);

  // Convert to our format
  const reviews: GBPReview[] = apiReviews.map((r) => ({
    reviewId: r.reviewId,
    reviewerName: r.reviewer.displayName,
    starRating: starRatingToNumber(r.starRating),
    comment: r.comment ?? "",
    createTime: r.createTime,
    hasReply: Boolean(r.reviewReply),
  }));

  // Create work entries for new reviews
  const reviewsCreated = await createWorkEntriesFromReviews(
    builderId,
    reviews.map((r) => ({
      reviewId: r.reviewId,
      reviewerName: r.reviewerName,
      starRating: r.starRating,
      comment: r.comment,
      createTime: r.createTime,
    })),
  );

  // Calculate average rating
  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.starRating, 0) / reviews.length
      : 0;

  // Fetch performance metrics
  const performance = await fetchGBPPerformance(accessToken, locationId);

  // Build address string
  const addr = location?.storefrontAddress;
  const address = addr
    ? [
        ...(addr.addressLines ?? []),
        addr.locality,
        addr.administrativeArea,
        addr.postalCode,
      ]
        .filter(Boolean)
        .join(", ")
    : undefined;

  // Build GBPStats
  const stats: GBPStats = {
    businessName: location?.title ?? "Business",
    businessCategory: location?.primaryCategory?.displayName ?? "Business",
    address,
    phone: location?.phoneNumbers?.primaryPhone,
    websiteUrl: location?.websiteUri,
    averageRating: Math.round(avgRating * 10) / 10,
    totalReviews: reviews.length,
    recentReviews: reviews.slice(0, 10),
    performance: {
      websiteClicks: performance.websiteClicks ?? 0,
      directionRequests: performance.directionRequests ?? 0,
      callClicks: performance.callClicks ?? 0,
      searchImpressions: performance.searchImpressions ?? 0,
      mapsImpressions: performance.mapsImpressions ?? 0,
      bookings: performance.bookings ?? 0,
      foodOrders: performance.foodOrders ?? 0,
      period: "last_30_days",
    },
    weeklyEngagement: [], // Would need historical data to populate
    syncedAt: new Date().toISOString(),
  };

  // Update builder doc with stats
  await adminDb.collection("builders").doc(builderId).update({
    gbpStats: stats,
  });

  return { reviewsCreated, statsUpdated: true };
}
