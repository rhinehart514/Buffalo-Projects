import { FieldValue } from "firebase-admin/firestore";
import { NextResponse } from "next/server";

import { verifiedViewer, viewRequestSchema } from "./input";

import { verifyAuth } from "@/lib/auth";
import { enforce, ipIdentifier } from "@/lib/rateLimit";
import { adminDb } from "@/services/firebaseAdmin";
import { createViewNotification } from "@/services/profileViewService";
import { logger } from "@/utils/logger";

// ── POST /api/analytics/views — public, no auth ────────────────────
// Records a view on a builder's project page.

const EMPTY_VIEW_STATS = {
  totalViews: 0,
  viewsByDay: {},
  topReferrers: {},
};

function privateJson<T>(body: T, status?: number): NextResponse {
  const headers = { "Cache-Control": "private, no-store" };
  if (status === undefined) {
    return NextResponse.json(body, { headers });
  }
  return NextResponse.json(body, { status, headers });
}

function isMissingFirestoreIndex(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "";
  return (
    message.includes("FAILED_PRECONDITION") &&
    message.toLowerCase().includes("index")
  );
}

export async function POST(request: Request) {
  try {
    const ip = ipIdentifier(request);
    const burst = await enforce("api.analytics-public-min", ip);
    if (burst) {
      return burst;
    }
    const daily = await enforce("api.analytics-public-day", ip);
    if (daily) {
      return daily;
    }

    // Verify once and derive all viewer identity from the signed token. Do not
    // trust viewer fields supplied by an anonymous or authenticated caller.
    const viewer = verifiedViewer(await verifyAuth(request));

    let submitted: unknown;
    try {
      submitted = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    const parsed = viewRequestSchema.safeParse(submitted);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid view payload" },
        { status: 400 },
      );
    }
    const body = parsed.data;
    const handle = body.handle;

    // Extract referrer domain (strip to just hostname)
    let referrerDomain: string | null = null;
    if (body.referrer) {
      try {
        const url = new URL(body.referrer);
        referrerDomain = url.hostname.replace(/^www\./, "");
      } catch (_err) {
        // Invalid URL — ignore
      }
    }

    const now = new Date();
    const date = now.toISOString().split("T")[0]; // "YYYY-MM-DD"

    // Build page view record with optional, server-derived viewer info.
    const viewData = {
      handle,
      projectId: body.projectId ?? null,
      referrerDomain,
      viewedAt: FieldValue.serverTimestamp(),
      date,
      campaignId: body.campaignId ?? null,
      channel: body.channel ?? null,
      viewerId: viewer?.viewerId ?? null,
      viewerName: viewer?.viewerName ?? null,
      viewerRole: viewer?.viewerRole ?? null,
      viewerAvatarUrl: viewer?.viewerAvatarUrl ?? null,
    };

    await adminDb.collection("page_views").add(viewData);

    // Increment profileViews on the builder doc (fire-and-forget best effort)
    const builderSnap = await adminDb
      .collection("builders")
      .where("handle", "==", handle)
      .limit(1)
      .get();

    if (!builderSnap.empty) {
      const builderDoc = builderSnap.docs[0]!;
      const builderId = builderDoc.id;

      await builderDoc.ref.update({
        profileViews: FieldValue.increment(1),
      });

      // Don't notify builders of their own views
      if (viewer?.viewerId !== builderId) {
        // Fire-and-forget: create aggregated view notification
        void createViewNotification({
          builderId,
          handle,
          viewerId: viewer?.viewerId ?? null,
          viewerName: viewer?.viewerName ?? null,
          viewerRole: viewer?.viewerRole ?? null,
          viewerAvatarUrl: viewer?.viewerAvatarUrl ?? null,
        });
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    logger.error("Error recording page view:", err);
    return NextResponse.json(
      { error: "Failed to record view" },
      { status: 500 },
    );
  }
}

// ── GET /api/analytics/views?handle=xxx — authenticated ────────────
// Returns view stats for the last 7 days. Builder can only see their own.

export async function GET(request: Request) {
  const decoded = await verifyAuth(request);
  if (!decoded) {
    return privateJson({ error: "Unauthorized" }, 401);
  }

  try {
    const url = new URL(request.url);
    const handle = url.searchParams.get("handle");

    if (!handle) {
      return privateJson({ error: "handle query parameter is required" }, 400);
    }

    const requestedHandle = handle.trim().toLowerCase();
    const builderDoc = await adminDb
      .collection("builders")
      .doc(decoded.uid)
      .get();

    if (!builderDoc.exists) {
      return privateJson(EMPTY_VIEW_STATS);
    }

    const builderHandle = String(builderDoc.data()?.["handle"] ?? "")
      .trim()
      .toLowerCase();
    if (!builderHandle || builderHandle !== requestedHandle) {
      logger.warn("Returning empty view stats for non-owned handle request", {
        uid: decoded.uid,
        requestedHandle,
      });
      return privateJson(EMPTY_VIEW_STATS);
    }

    // Query views from the last 7 days
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const startDate = sevenDaysAgo.toISOString().split("T")[0]!;

    const viewsSnap = await adminDb
      .collection("page_views")
      .where("handle", "==", requestedHandle)
      .where("date", ">=", startDate)
      .orderBy("date", "desc")
      .get();

    let totalViews = 0;
    const viewsByDay: Record<string, number> = {};
    const referrerCounts: Record<string, number> = {};

    for (const doc of viewsSnap.docs) {
      const data = doc.data() as {
        date: string;
        referrerDomain: string | null;
      };
      totalViews++;
      viewsByDay[data.date] = (viewsByDay[data.date] ?? 0) + 1;

      if (data.referrerDomain) {
        referrerCounts[data.referrerDomain] =
          (referrerCounts[data.referrerDomain] ?? 0) + 1;
      }
    }

    // Top 5 referrers
    const topReferrers: Record<string, number> = {};
    const sorted = Object.entries(referrerCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5);
    for (const [domain, count] of sorted) {
      topReferrers[domain] = count;
    }

    return privateJson({
      totalViews,
      viewsByDay,
      topReferrers,
    });
  } catch (err) {
    if (isMissingFirestoreIndex(err)) {
      logger.warn(
        "Returning empty view stats while Firestore index is missing",
        err,
      );
      return privateJson(EMPTY_VIEW_STATS);
    }

    logger.error("Error fetching view stats:", err);
    return privateJson({ error: "Failed to fetch view stats" }, 500);
  }
}
