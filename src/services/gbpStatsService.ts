import type { GBPReview, GBPStats } from "@/types/accelerator";

// ── Token refresh ────────────────────────────────────────────────────

async function refreshAccessToken(refreshToken: string): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
      client_id: process.env["GBP_CLIENT_ID"]!,
      client_secret: process.env["GBP_CLIENT_SECRET"]!,
    }),
  });
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("Failed to refresh GBP access token");
  }
  return data.access_token;
}

// ── Authenticated fetch with auto-refresh ────────────────────────────

interface AuthState {
  token: string;
  refreshed: boolean;
}

async function gbpFetch(
  url: string,
  auth: AuthState,
  refreshToken: string,
  init?: RequestInit,
): Promise<{ data: unknown; auth: AuthState }> {
  const doFetch = (token: string) =>
    fetch(url, {
      ...init,
      headers: {
        ...((init?.headers as Record<string, string>) ?? {}),
        Authorization: `Bearer ${token}`,
      },
    });

  let res = await doFetch(auth.token);

  // If 401 and we haven't refreshed yet, try once with a new token
  if (res.status === 401 && !auth.refreshed) {
    const newToken = await refreshAccessToken(refreshToken);
    auth = { token: newToken, refreshed: true };
    res = await doFetch(auth.token);
  }

  if (!res.ok) {
    throw new Error(
      `GBP API error: ${res.status} ${res.statusText} for ${url}`,
    );
  }

  const data: unknown = await res.json();
  return { data, auth };
}

// ── Date helpers ─────────────────────────────────────────────────────

interface GoogleDate {
  year: number;
  month: number;
  day: number;
}

function toGoogleDate(d: Date): GoogleDate {
  return {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate(),
  };
}

function daysAgo(n: number): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d;
}

// ── GBP API response types ──────────────────────────────────────────

interface GBPLocationResponse {
  title?: string;
  categories?: { primaryCategory?: { displayName?: string } };
  storefrontAddress?: {
    addressLines?: string[];
    locality?: string;
    administrativeArea?: string;
  };
  phoneNumbers?: { primaryPhone?: string };
  websiteUri?: string;
}

interface GBPReviewResponse {
  name?: string;
  reviewer?: { displayName?: string };
  starRating?: string;
  comment?: string;
  createTime?: string;
  reviewReply?: { comment?: string };
}

interface GBPReviewsListResponse {
  reviews?: GBPReviewResponse[];
  averageRating?: number;
  totalReviewCount?: number;
}

interface DailyMetricValue {
  date?: GoogleDate;
  value?: string;
}

interface DailyMetricTimeSeries {
  dailyMetric?: string;
  timeSeries?: {
    datedValues?: DailyMetricValue[];
  };
}

interface PerformanceResponse {
  multiDailyMetricTimeSeries?: DailyMetricTimeSeries[];
}

// ── Star rating mapping ─────────────────────────────────────────────

const STAR_RATING_MAP: Record<string, number> = {
  ONE: 1,
  TWO: 2,
  THREE: 3,
  FOUR: 4,
  FIVE: 5,
};

// ── Main stats fetcher ──────────────────────────────────────────────

/**
 * Fetches comprehensive GBP stats for a location.
 * Handles token refresh transparently.
 */
export async function fetchGBPStats(
  accessToken: string,
  refreshToken: string,
  locationId: string,
): Promise<{ stats: GBPStats; newAccessToken?: string }> {
  let auth: AuthState = { token: accessToken, refreshed: false };

  // 1. Fetch business info
  let businessName = "";
  let businessCategory = "";
  let address: string | undefined;
  let phone: string | undefined;
  let websiteUrl: string | undefined;

  try {
    const result = await gbpFetch(
      `https://mybusinessbusinessinformation.googleapis.com/v1/${locationId}?readMask=name,title,storefrontAddress,phoneNumbers,websiteUri,categories`,
      auth,
      refreshToken,
    );
    auth = result.auth;
    const loc = result.data as GBPLocationResponse;

    businessName = loc.title ?? "";
    businessCategory = loc.categories?.primaryCategory?.displayName ?? "";
    if (loc.storefrontAddress) {
      const addr = loc.storefrontAddress;
      const parts = [
        ...(addr.addressLines ?? []),
        addr.locality,
        addr.administrativeArea,
      ].filter(Boolean);
      address = parts.join(", ");
    }
    phone = loc.phoneNumbers?.primaryPhone;
    websiteUrl = loc.websiteUri;
  } catch (err) {
    console.error("GBP: Failed to fetch business info:", err);
  }

  // 2. Fetch reviews
  let averageRating = 0;
  let totalReviews = 0;
  const recentReviews: GBPReview[] = [];

  try {
    const result = await gbpFetch(
      `https://mybusiness.googleapis.com/v4/${locationId}/reviews?pageSize=10&orderBy=updateTime desc`,
      auth,
      refreshToken,
    );
    auth = result.auth;
    const reviewsData = result.data as GBPReviewsListResponse;

    averageRating = reviewsData.averageRating ?? 0;
    totalReviews = reviewsData.totalReviewCount ?? 0;

    if (reviewsData.reviews) {
      for (const r of reviewsData.reviews) {
        recentReviews.push({
          reviewId: r.name?.split("/").pop() ?? "",
          reviewerName: r.reviewer?.displayName ?? "Anonymous",
          starRating: STAR_RATING_MAP[r.starRating ?? ""] ?? 0,
          comment: r.comment ?? "",
          createTime: r.createTime ?? "",
          hasReply: Boolean(r.reviewReply?.comment),
        });
      }
    }
  } catch (err) {
    console.error("GBP: Failed to fetch reviews:", err);
  }

  // 3. Fetch performance metrics (graceful — may not be available for all accounts)
  let websiteClicks = 0;
  let directionRequests = 0;
  let callClicks = 0;
  let searchImpressions = 0;
  let mapsImpressions = 0;
  let bookings = 0;
  let foodOrders = 0;
  const weeklyTotals: Record<string, number> = {};

  try {
    const startDate = toGoogleDate(daysAgo(90)); // 12+ weeks for weeklyEngagement
    const endDate = toGoogleDate(new Date());

    const result = await gbpFetch(
      `https://businessprofileperformance.googleapis.com/v1/${locationId}:fetchMultiDailyMetricsTimeSeries`,
      auth,
      refreshToken,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dailyMetrics: [
            "WEBSITE_CLICKS",
            "BUSINESS_DIRECTION_REQUESTS",
            "CALL_CLICKS",
            "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH",
            "BUSINESS_IMPRESSIONS_MOBILE_SEARCH",
            "BUSINESS_IMPRESSIONS_DESKTOP_MAPS",
            "BUSINESS_IMPRESSIONS_MOBILE_MAPS",
            "BUSINESS_BOOKINGS",
            "BUSINESS_FOOD_ORDERS",
          ],
          dailyRange: { startDate, endDate },
        }),
      },
    );
    auth = result.auth;
    const perfData = result.data as PerformanceResponse;

    if (perfData.multiDailyMetricTimeSeries) {
      for (const series of perfData.multiDailyMetricTimeSeries) {
        const metric = series.dailyMetric ?? "";
        const values = series.timeSeries?.datedValues ?? [];

        for (const dv of values) {
          const val = parseInt(dv.value ?? "0", 10) || 0;
          const isLast30 = isWithinDays(dv.date, 30);

          // Aggregate last 30 days for performance summary
          if (isLast30) {
            switch (metric) {
              case "WEBSITE_CLICKS":
                websiteClicks += val;
                break;
              case "BUSINESS_DIRECTION_REQUESTS":
                directionRequests += val;
                break;
              case "CALL_CLICKS":
                callClicks += val;
                break;
              case "BUSINESS_IMPRESSIONS_DESKTOP_SEARCH":
              case "BUSINESS_IMPRESSIONS_MOBILE_SEARCH":
                searchImpressions += val;
                break;
              case "BUSINESS_IMPRESSIONS_DESKTOP_MAPS":
              case "BUSINESS_IMPRESSIONS_MOBILE_MAPS":
                mapsImpressions += val;
                break;
              case "BUSINESS_BOOKINGS":
                bookings += val;
                break;
              case "BUSINESS_FOOD_ORDERS":
                foodOrders += val;
                break;
            }
          }

          // Accumulate weekly engagement (clicks + directions + calls)
          if (
            dv.date &&
            (metric === "WEBSITE_CLICKS" ||
              metric === "BUSINESS_DIRECTION_REQUESTS" ||
              metric === "CALL_CLICKS")
          ) {
            const weekKey = getWeekKey(dv.date);
            weeklyTotals[weekKey] = (weeklyTotals[weekKey] ?? 0) + val;
          }
        }
      }
    }
  } catch (err) {
    console.error("GBP: Failed to fetch performance metrics:", err);
  }

  // Build 12-week engagement array (most recent last, matching GitHub commitActivity pattern)
  const weeklyEngagement = buildWeeklyEngagement(weeklyTotals, 12);

  const stats: GBPStats = {
    businessName,
    businessCategory,
    address,
    phone,
    websiteUrl,
    averageRating,
    totalReviews,
    recentReviews,
    performance: {
      websiteClicks,
      directionRequests,
      callClicks,
      searchImpressions,
      mapsImpressions,
      bookings,
      foodOrders,
      period: "last_30_days",
    },
    weeklyEngagement,
    syncedAt: new Date().toISOString(),
  };

  return {
    stats,
    newAccessToken: auth.refreshed ? auth.token : undefined,
  };
}

// ── Helpers ──────────────────────────────────────────────────────────

function isWithinDays(date: GoogleDate | undefined, days: number): boolean {
  if (!date) {
    return false;
  }
  const d = new Date(date.year, date.month - 1, date.day);
  const cutoff = daysAgo(days);
  return d >= cutoff;
}

/**
 * Returns a week key like "2026-W12" for grouping daily values into weeks.
 */
function getWeekKey(date: GoogleDate): string {
  const d = new Date(date.year, date.month - 1, date.day);
  const startOfYear = new Date(d.getFullYear(), 0, 1);
  const daysSinceStart = Math.floor(
    (d.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000),
  );
  const weekNum = Math.floor(daysSinceStart / 7) + 1;
  return `${d.getFullYear()}-W${String(weekNum).padStart(2, "0")}`;
}

/**
 * Converts a map of weekKey -> total into a fixed-length array, most recent last.
 */
function buildWeeklyEngagement(
  weeklyTotals: Record<string, number>,
  weeks: number,
): number[] {
  const result: number[] = [];
  const now = new Date();

  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i * 7);
    const key = getWeekKey(toGoogleDate(d));
    result.push(weeklyTotals[key] ?? 0);
  }

  return result;
}
